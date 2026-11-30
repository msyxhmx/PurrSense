import SwiftUI

enum AppTab: Hashable, CaseIterable { case home, scan, history, learn }

enum Place: Hashable { case cat(String) }

/// Where a scan is. Shown as one full page over the tabs.
enum ScanPhase {
    case reading
    /// The score is high: a second photo has to agree. `note`: why the last try did not count.
    case needSecond(Analysis, note: String?)
    /// The photo looks like a sick cat: ask its owner.
    case asking([OwnerQuestion], name: String)
    case done(Analysis)
    /// No pain score, why, and any signs that were seen all the same.
    case notScored(NotScored, signs: [String])
    case failed(String)
}

/// The steps a reader sees while a scan runs, in order.
enum ScanStep: Int, CaseIterable {
    case face, who, note, deep
    var label: String {
        switch self {
        case .face: "Reading the face"
        case .who: "Finding out who it is"
        case .note: "Writing a note"
        case .deep: "Taking a closer look"
        }
    }
}

/// A photo on its way to becoming a cat, on the "add a cat" page.
struct CatDraft: Identifiable {
    let id = UUID()
    /// Starts as the whole photo, then becomes the part with the cat in it.
    var photo: UIImage
    var appearance = ""
    var embedding: [Float] = []
    var looking = true
    var problem: String?
}

@MainActor
final class AppModel: ObservableObject {
    @Published var tab: AppTab = .home
    @Published var homePath: [Place] = []
    @Published var ready = false
    @Published var startProblem: String?
    @Published var onDeviceStatus = "checking…"
    @Published var cats: [Cat] = []
    /// Newest first, by cat id; "unknown" holds scans that matched no cat.
    @Published var readings: [String: [Reading]] = [:]
    @Published var readingsLoaded = false
    @Published var historyProblem = false
    @Published var trends: [String: (String, Brain)] = [:]
    @Published var trendFailed: Set<String> = []

    @Published var scanning = false
    @Published var phase: ScanPhase = .reading
    @Published var step: ScanStep = .face
    @Published var photo: UIImage?
    /// The scan's photo with its background lifted off, when that worked.
    @Published var photoCutout: UIImage?
    /// The whole photo as picked; `photo` is the part that is shown.
    private var original: UIImage?
    /// This scan called for a Deep Check that did not arrive.
    @Published var deepMissed = false
    /// What the owner's answers came to, for this scan.
    @Published var triage: Triage?
    private var first: (analysis: Analysis, photo: UIImage, print: UInt64?)?
    private var afterAsking: (phase: ScanPhase, readingIds: [String], pain: Bool)?
    @Published var draft: CatDraft?

    @Published private(set) var isSample = AppMode.isSample
    private var store: DataStore
    private var brain: BrainService?
    private(set) var config = AppConfig()
    private var uid = ""
    private var scanTask: Task<Void, Never>?
    private var draftTask: Task<Void, Never>?

    init() {
        store = AppMode.isSample ? SampleStore() : Repository()
    }

    var threshold: Int { config.grimaceThreshold }
    var onDeviceReady: Bool { onDeviceStatus == "AVAILABLE" }

    // MARK: - Start

    func start() async {
        startProblem = nil
        do {
            if !isSample { config = await RemoteConfigService.load() }
            let brain: BrainService = isSample ? SampleBrain(config: config) : CatBrain(config: config)
            self.brain = brain
            onDeviceStatus = brain.onDeviceStatus
            uid = try await store.ensureSignedIn()
            cats = try await store.listCats(uid: uid)
            withAnimation(Theme.quick) { ready = true }
            await loadReadings()
            #if DEBUG && targetEnvironment(simulator)
            // `-openCat <name>` opens a cat's page, for screenshots.
            if let name = UserDefaults.standard.string(forKey: "openCat"), let cat = cats.first(where: { $0.name == name }) {
                homePath = [.cat(cat.id)]
            }
            DebugTools.printFiles()
            await DebugTools.catFiles()
            await DebugTools.noteTest(brain)
            if UserDefaults.standard.string(forKey: "faceFiles") != nil { await DebugTools.faceFiles() }
            if UserDefaults.standard.string(forKey: "readFiles") != nil { await DebugTools.readFiles(brain) }
            // `-scanFile <path>` scans a photo on this Mac, so tests need no photo picker.
            if let path = UserDefaults.standard.string(forKey: "scanFile"), let image = UIImage(contentsOfFile: path) {
                scan(image.normalized())
                // `-scanSecond <path>`: hand over the second photo when it is asked for.
                if let other = UserDefaults.standard.string(forKey: "scanSecond"), let second = UIImage(contentsOfFile: other) {
                    for _ in 0..<120 {
                        try? await Task.sleep(for: .seconds(1))
                        if case .needSecond(_, let note) = phase, note == nil { secondPhoto(second.normalized()); break }
                    }
                }
            }
            #endif
            // `-sampleScan 0...3` as a launch argument opens one result, for screenshots and the demo video.
            if isSample, UserDefaults.standard.object(forKey: "sampleScan") != nil {
                sampleScan(UserDefaults.standard.integer(forKey: "sampleScan"))
            }
        } catch {
            print("Start failed:", error) // the screen says it plainly; the console keeps the cause
            startProblem = "PurrSense could not connect. The first start needs the internet."
        }
    }

    /// Settings' "Try sample data": the made-up cats, for anyone who can't scan a real one (no cat,
    /// no Firebase access). Nothing real is touched, and opening the app again goes back to it.
    func useSampleData() {
        guard !isSample else { return }
        scanTask?.cancel()
        draftTask?.cancel()
        scanning = false
        draft = nil
        first = nil
        afterAsking = nil
        triage = nil
        AppMode.isSample = true
        isSample = true
        store = SampleStore()
        config = AppConfig()
        ready = false
        readingsLoaded = false
        cats = []
        readings = [:]
        trends = [:]
        trendFailed = []
        homePath = []
        tab = .home
        Task { await start() }
    }

    func loadReadings() async {
        var all: [String: [Reading]] = [:]
        var failed = false
        for id in cats.map(\.id) + [Limits.unknownCat] {
            do {
                all[id] = try await store.recentReadings(uid: uid, catId: id, limit: 60).map {
                    var r = $0
                    r.notScored = NotScoredStore.reason(r.id)
                    return r
                }
            }
            catch { failed = true; all[id] = readings[id] ?? [] }
        }
        historyProblem = failed
        withAnimation(Theme.quick) { readings = all; readingsLoaded = true }
    }

    // MARK: - Looking things up

    /// A cat's pastel, from its place in the list.
    func color(of cat: Cat) -> Color {
        Theme.pastels[(cats.firstIndex { $0.id == cat.id } ?? 0) % Theme.pastels.count]
    }
    func cat(_ id: String) -> Cat? { cats.first { $0.id == id } }
    /// The readings that count: the others stay in the gallery, without a number.
    func scored(_ catId: String) -> [Reading] { (readings[catId] ?? []).filter { $0.notScored == nil } }
    func latest(_ cat: Cat) -> Reading? { scored(cat.id).first }
    var everyReading: [Reading] { readings.values.flatMap { $0 }.sorted { $0.createdAt > $1.createdAt } }

    func worried(_ cat: Cat) -> Bool { latest(cat)?.verdict(threshold: threshold) == .pain }
    /// Cats whose newest reading says possible pain, worst first.
    var worries: [(cat: Cat, reading: Reading)] {
        cats.compactMap { c in latest(c).map { (c, $0) } }
            .filter { $0.1.verdict(threshold: threshold) == .pain }
            .sorted { $0.1.painScore > $1.1.painScore }
    }

    /// The cat on Home's big card: the one read last, else the first.
    var homeCat: Cat? {
        cats.filter { latest($0) != nil }.max { (latest($0)?.createdAt ?? 0) < (latest($1)?.createdAt ?? 0) }
            ?? cats.first
    }

    // MARK: - Scan

    func scan(_ image: UIImage) {
        first = nil
        triage = nil
        afterAsking = nil
        begin(image)
    }

    /// The photo that has to agree with the first one.
    func secondPhoto(_ image: UIImage) {
        guard let f = first else { return scan(image) }
        if !isSample, PhotoPrint.same(f.print, PhotoPrint.of(image)) {
            return askAgain(f.analysis, f.photo, "That's the same photo. Take a new one.")
        }
        begin(image)
    }

    private func begin(_ image: UIImage) {
        scanTask?.cancel()
        photo = image
        photoCutout = nil
        original = image
        if isSample {
            photoCutout = (brain as? SampleBrain).flatMap { Sample.cutout($0.upcoming.cat?.id ?? "calico") }
        } else {
            Task {
                let framed = await Cutout.frame(image)
                guard original === image else { return }
                withAnimation(Theme.quick) { photo = framed }
                let lifted = await Cutout.lift(framed)
                if original === image { photoCutout = lifted }
            }
        }
        deepMissed = false
        step = .face
        phase = .reading
        scanning = true
        scanTask = Task { await analyze(image) }
    }

    /// A sample scan needs no photo: it uses a drawn one.
    func sampleScan(_ index: Int? = nil) {
        guard let sample = brain as? SampleBrain else { return }
        if let index { sample.next = index }
        scan(Sample.photo(of: sample.upcoming.cat, grimace: sample.upcoming.grimace))
    }

    func scanAgain() {
        if let original { first == nil ? scan(original) : begin(original) }
    }

    /// The sample's second photo is the same scan again.
    func sampleSecond() {
        guard let sample = brain as? SampleBrain else { return }
        sample.next = max(sample.next - 1, 0)
        secondPhoto(Sample.photo(of: sample.upcoming.cat, grimace: sample.upcoming.grimace))
    }

    /// No second photo: the first is kept, as not confirmed.
    func skipSecond() {
        guard let f = first else { return closeScan() }
        first = nil
        photo = f.photo
        finish(f.analysis, photos: [(f.analysis, f.photo)])
    }

    func closeScan() {
        scanTask?.cancel()
        if let f = first { // a high score is not lost because the page was closed
            first = nil
            _ = save(f.analysis, f.photo)
            Task { await loadReadings() }
        }
        scanning = false
    }

    // MARK: - Asking the owner

    func answered(_ answers: [OwnerQuestion: OwnerAnswer]) {
        guard let next = afterAsking else { return }
        afterAsking = nil
        let t = Triage(answers: answers, confirmedPain: next.pain)
        next.readingIds.forEach { TriageStore.save(t, for: $0) }
        withAnimation(Theme.quick) { triage = t; phase = next.phase }
    }

    /// Shows a result, after a few questions when the cat looks sick.
    private func present(_ next: ScanPhase, name: String, signs: [String], high: Bool, pain: Bool, ids: [String]) {
        guard high || !signs.isEmpty else { return show(next) }
        afterAsking = (next, ids, pain)
        show(.asking(OwnerQuestion.asked(for: signs), name: name))
    }

    private func save(_ a: Analysis, _ image: UIImage) -> String {
        let id = store.saveReading(uid: uid, catId: a.matchedCat?.id ?? Limits.unknownCat, analysis: a)
        PhotoStore.save(image, forReading: id)
        if let cat = a.matchedCat { trends[cat.id] = nil }
        return id
    }

    /// Saves the photos of a scan (one, or two that were compared) and shows the last.
    private func finish(_ a: Analysis, photos: [(analysis: Analysis, photo: UIImage)]) {
        let ids = photos.map { save($0.analysis, $0.photo) }
        let high = photos.contains { $0.analysis.painScore >= config.grimaceThreshold }
        let signs = Array(Set(photos.flatMap { $0.analysis.quick.catSigns })).sorted()
        present(.done(a), name: a.matchedCat?.name ?? "your cat", signs: signs, high: high, pain: a.check == .agree, ids: ids)
        Task { await loadReadings() }
    }

    /// Full pipeline: Vision -> See -> Who -> second photo if high -> Care -> (rules) -> Deep Check -> save.
    private func analyze(_ image: UIImage) async {
        guard let brain else { return }
        var trace: [TraceStep] = []
        do {
            // On this phone first: a photo with no usable face is not sent anywhere.
            if !isSample, let why = await FaceCheck.run(image) {
                print("Not scored:", why.rawValue, "(on device)")
                unfit(why, signs: [])
                return
            }
            guard let quick = try await brain.quickRead(image, trace: &trace), quick.cat else {
                print("Scan failed: no cat face found")
                failed("No cat face found. Try a clear photo from the front.")
                return
            }
            if let why = quick.notScored {
                print("Not scored:", why.rawValue)
                unfit(why, signs: quick.catSigns)
                return
            }
            try Task.checkCancellation()
            let framed = isSample ? image : await Cutout.frame(image)
            var cat = first?.analysis.matchedCat
            if first == nil {
                move(to: .who)
                cat = try await brain.identify(embedding: quick.embedding, observed: quick.appearance, cats: cats, trace: &trace)
            }

            try Task.checkCancellation()
            // Only what goes beyond the cat's usual face counts, for the note and the Deep Check too.
            let usual = UsualFace.of(cat?.id)
            var seen = quick
            seen.fgs = quick.fgs.beyond(usual)
            let score = seen.fgs.painScore(offset: config.painOffset)
            let high = score >= config.grimaceThreshold
            func analysis(_ note: String, _ deep: DeepCheck?, _ check: PhotoCheck) -> Analysis {
                var a = Analysis(quick: quick, matchedCat: cat, careNote: note, deep: deep, trace: trace,
                                 alertThreshold: config.grimaceThreshold, painOffset: config.painOffset,
                                 check: check, firstScore: first?.analysis.painScore, usual: usual)
                if let s = UsualFace.step(taken: a.usualTaken) { a.trace.append(TraceStep(step: s, brain: .rules, millis: 0)) }
                if let s = check.step { a.trace.append(TraceStep(step: s, brain: .rules, millis: 0)) }
                return a
            }

            // A first high score waits for a second photo. Nothing is called pain yet.
            if high, first == nil {
                move(to: .note)
                let note = try await brain.careNote(name: cat?.name ?? "your cat", read: seen, trace: &trace)
                try Task.checkCancellation()
                let a = analysis(note, nil, .single)
                first = (a, framed, PhotoPrint.of(image))
                print("Second photo needed:", a.painScore)
                show(.needSecond(a, note: nil))
                return
            }

            move(to: .note)
            let note = try await brain.careNote(name: cat?.name ?? "your cat", read: seen, trace: &trace)
            var check: PhotoCheck = .single
            if let f = first { check = .compare(first: f.analysis.painScore, second: score, threshold: config.grimaceThreshold) }

            var deep: DeepCheck?
            if check != .disagree, brain.needsDeepCheck(seen) {
                try Task.checkCancellation()
                trace.append(TraceStep(step: "Escalate? pain \(score) ≥ \(config.grimaceThreshold) or signs",
                                       brain: .rules, millis: 0))
                move(to: .deep)
                do { deep = try await deepCheck(brain, image, &trace) }
                catch is CancellationError where Task.isCancelled { return }
                catch {
                    print("Deep Check failed:", error) // offline or busy: the first reading still stands
                    deepMissed = true
                }
            }
            try Task.checkCancellation() // closed early: nothing is saved

            let a = analysis(note, deep, check)
            var photos = [(analysis: a, photo: framed)]
            if let f = first {
                // The first photo is saved with the same outcome as the second.
                var fa = f.analysis
                fa.check = check
                if let s = check.step { fa.trace.append(TraceStep(step: s, brain: .rules, millis: 0)) }
                photos.insert((fa, f.photo), at: 0)
                first = nil
                print("Two photos:", check.rawValue)
            }
            finish(a, photos: photos)
        } catch is CancellationError {
        } catch {
            guard !Task.isCancelled else { return }
            print("Scan failed:", error)
            let busy = ["429", "500", "503", "quota", "high demand"].contains { String(describing: error).contains($0) }
            failed(busy ? "The AI is busy. Wait a minute and try again."
                        : "That photo could not be read. Check your connection and try again.")
        }
    }

    /// Back to the first photo, whose score is on the page.
    private func askAgain(_ a: Analysis, _ image: UIImage, _ note: String) {
        original = nil
        photo = image
        photoCutout = nil
        withAnimation(Theme.quick) { phase = .needSecond(a, note: note) }
    }

    /// A photo that can't be scored. As a second photo it just doesn't count.
    private func unfit(_ why: NotScored, signs: [String]) {
        if let f = first { return askAgain(f.analysis, f.photo, "\(why.title). \(why.advice)") }
        present(.notScored(why, signs: signs), name: "your cat", signs: signs, high: false, pain: false, ids: [])
    }
    private func failed(_ why: String) {
        if let f = first { return askAgain(f.analysis, f.photo, why) }
        show(.failed(why))
    }

    /// The Deep Check, given 30 seconds: a busy server must not hold back the reading there already is.
    private func deepCheck(_ brain: BrainService, _ image: UIImage, _ trace: inout [TraceStep]) async throws -> DeepCheck? {
        let (deep, steps) = try await withThrowingTaskGroup(of: (DeepCheck?, [TraceStep]).self) { group in
            group.addTask {
                var steps: [TraceStep] = []
                let deep = try await brain.deepCheck(image, trace: &steps)
                return (deep, steps)
            }
            group.addTask {
                try await Task.sleep(for: .seconds(30))
                throw URLError(.timedOut)
            }
            defer { group.cancelAll() }
            return try await group.next() ?? (nil, [])
        }
        trace += steps
        return deep
    }

    private func move(to s: ScanStep) { withAnimation(Theme.quick) { step = s } }
    private func show(_ p: ScanPhase) {
        guard !Task.isCancelled else { return }
        withAnimation(Theme.quick) { phase = p }
    }

    // MARK: - Add a cat

    func startAddCat(_ image: UIImage) {
        guard let brain else { return }
        let new = CatDraft(photo: image)
        draft = new
        draftTask?.cancel()
        draftTask = Task {
            let framed = await Cutout.frame(image)
            guard draft?.id == new.id else { return }
            withAnimation(Theme.quick) { draft?.photo = framed }
            if isSample { // nothing is read, so nothing is filled in
                try? await Task.sleep(for: .seconds(0.8))
                withAnimation(Theme.quick) { draft?.looking = false }
                return
            }
            var trace: [TraceStep] = []
            do {
                let quick = try await brain.quickRead(image, trace: &trace)
                guard draft?.id == new.id else { return }
                if let quick, quick.cat {
                    draft?.appearance = String(quick.appearance.prefix(Limits.appearance))
                    draft?.embedding = quick.embedding
                } else {
                    draft?.problem = "No cat found in that photo. Try another one."
                }
            } catch {
                guard draft?.id == new.id else { return }
                draft?.problem = "That photo could not be read. Check your connection and try again."
            }
            withAnimation(Theme.quick) { draft?.looking = false }
        }
    }

    /// From a result that matched no cat: everything needed is already known.
    func addCat(from analysis: Analysis) {
        guard let photo else { return }
        closeScan()
        let new = CatDraft(photo: photo, appearance: String(analysis.quick.appearance.prefix(Limits.appearance)),
                           embedding: analysis.quick.embedding, looking: false)
        // Let the scan page close first: only one page can be shown over the tabs at a time.
        Task {
            try? await Task.sleep(for: .seconds(0.6))
            draft = new
        }
    }

    func saveCat(_ draft: CatDraft, name: String, appearance: String) {
        let cat = store.addCat(uid: uid,
                               name: String(name.trimmingCharacters(in: .whitespacesAndNewlines).prefix(Limits.name)),
                               appearance: String(appearance.trimmingCharacters(in: .whitespacesAndNewlines).prefix(Limits.appearance)),
                               embedding: draft.embedding)
        PhotoStore.save(draft.photo, for: cat.id)
        Task {
            guard let cutout = await Cutout.lift(draft.photo) else { return }
            PhotoStore.saveCutout(cutout, for: cat.id)
            objectWillChange.send()
        }
        withAnimation(Theme.quick) { cats.append(cat); readings[cat.id] = [] }
        self.draft = nil
    }

    // MARK: - Trend

    func loadTrend(for cat: Cat) async {
        let list = scored(cat.id)
        guard trends[cat.id] == nil, let brain, !list.isEmpty else { return }
        let fmt = DateFormatter()
        fmt.dateFormat = "EEE d MMM"
        let lines = list.prefix(10).map { r in
            "\(fmt.string(from: r.date)): mood \(r.mood), pain \(r.painScore)/10"
                + (r.signs.isEmpty ? "" : ", signs: \(r.signs.joined(separator: ", "))")
        }
        trendFailed.remove(cat.id)
        do {
            let t = try await brain.trend(name: cat.name, lines: lines)
            withAnimation(Theme.quick) { trends[cat.id] = t }
        } catch is CancellationError {
        } catch {
            withAnimation(Theme.quick) { _ = trendFailed.insert(cat.id) }
        }
    }
}
