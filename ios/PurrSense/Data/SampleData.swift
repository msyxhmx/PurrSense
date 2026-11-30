import SwiftUI
import UIKit

/// Made-up cats and readings, so the screens can be built and shown without Firebase.
/// Nothing here is a real reading, and the app says "Sample data" wherever it is used.
enum Sample {
    static let cats = [
        Cat(id: "oyen", name: "Oyen", appearance: "Orange, long hair, white chest, green eyes", createdAt: 1),
        Cat(id: "kopi", name: "Kopi", appearance: "Grey and white, amber eyes", createdAt: 2),
        Cat(id: "mochi", name: "Mochi", appearance: "Siamese, dark points, blue eyes", createdAt: 3),
    ]

    /// Pain scores as shown (grimace total + 2 safety margin), newest first, one a day.
    private static let scores: [String: [(Int, Int)]] = [ // (days ago, score)
        "oyen": [(0, 2), (1, 2), (3, 3), (4, 2), (6, 2), (8, 3), (10, 2), (12, 2)],
        "kopi": [(1, 6), (2, 5), (3, 4), (5, 3), (6, 2), (8, 2), (11, 2)],
        "mochi": [(2, 2), (5, 2), (9, 3)],
    ]

    static func readings(_ catId: String) -> [Reading] {
        if catId == Limits.unknownCat {
            return [reading(catId, daysAgo: 4, score: 3, signs: [], mood: "neutral",
                            note: "This cat looks settled. We could not match it to one of your cats.")]
        }
        return (scores[catId] ?? []).map { day, score in
            let name = cats.first { $0.id == catId }?.name ?? "Your cat"
            let signs = catId == "mochi" && day == 2 ? ["eye discharge"] : []
            return reading(catId, daysAgo: day, score: score, signs: signs,
                           mood: score >= 4 ? "negative" : score == 3 ? "neutral" : "positive",
                           note: score >= 4
                               ? "\(name)'s ears and eyes look tense in this photo. A vet visit is a good idea if this continues."
                               : "\(name) looks comfortable, with forward ears and open eyes.")
        }
    }

    private static func reading(_ catId: String, daysAgo: Int, score: Int, signs: [String], mood: String, note: String) -> Reading {
        let day = Calendar.current.startOfDay(for: .now).addingTimeInterval(-Double(daysAgo) * 86400)
        // Today's reading was 40 minutes ago, but never before midnight.
        let time = daysAgo == 0 ? max(Date.now.addingTimeInterval(-2400), Calendar.current.startOfDay(for: .now))
            : day.addingTimeInterval(8.5 * 3600)
        return Reading(id: "\(catId)-\(daysAgo)", catId: catId, mood: mood, moodConfidence: 0.82,
                       grimaceTotal: max(score - 2, 0), painScore: score, signs: signs, careNote: note,
                       deepUrgency: score >= 5 ? "vet_soon" : nil,
                       deepSummary: score >= 5 ? "Ears turned outwards and partly closed eyes. Worth a vet visit this week." : nil,
                       createdAt: time.timeIntervalSince1970 * 1000, check: score >= 4 ? .agree : .single)
    }

    /// Free-to-reuse photos of other people's cats (SamplePhotos/CREDITS.md), standing in for these three.
    static func photo(_ name: String) -> UIImage? { UIImage(named: "sample-\(name).jpg") }
    static func cutout(_ name: String) -> UIImage? { UIImage(named: "sample-\(name)-cutout.heic") }

    /// The photo of a sample scan; a drawn cat if it is missing.
    @MainActor static func photo(of cat: Cat?, grimace: Grimace) -> UIImage {
        if let photo = photo(cat?.id ?? "calico") { return photo }
        let view = CatFace(grimace, coat: Coat(appearance: cat?.appearance ?? "calico"))
            .padding([.horizontal, .top], 32).frame(width: 560, height: 400).background(Theme.stone)
        let renderer = ImageRenderer(content: view)
        renderer.scale = 2
        return renderer.uiImage ?? UIImage()
    }

    struct Scan {
        let cat: Cat?
        let grimace: Grimace
        let mood: String
        let signs: [String]
        let note: String
    }

    static func grimace(_ ears: Int, _ eyes: Int, _ muzzle: Int, _ whiskers: Int, _ head: Int) -> Grimace {
        var g = Grimace()
        g.ears = ears; g.eyes = eyes; g.muzzle = muzzle; g.whiskers = whiskers; g.head = head
        return g
    }

    /// The four results a scan can show.
    static let scans = [
        Scan(cat: cats[0], grimace: grimace(0, 0, 0, 0, 0), mood: "positive", signs: [],
             note: "Oyen looks relaxed: ears forward, eyes open and a soft muzzle. Nothing to do today."),
        Scan(cat: cats[1], grimace: grimace(2, 1, 1, 1, 1), mood: "negative", signs: ["squinting"],
             note: "Kopi's ears are turned out and the face looks tense. Keep Kopi somewhere quiet and contact your vet."),
        Scan(cat: cats[2], grimace: grimace(0, 0, 0, 1, 0), mood: "neutral", signs: ["eye discharge"],
             note: "Mochi's face looks calm, but there is some discharge by one eye. Check it again tomorrow."),
        Scan(cat: nil, grimace: grimace(0, 0, 0, 0, 0), mood: "neutral", signs: [],
             note: "This cat looks settled. We could not match it to one of your cats."),
    ]
}

/// Plays back the sample scans in order, with short waits so the loading screen can be seen.
final class SampleBrain: BrainService {
    private let config: AppConfig
    /// The scan to play back next.
    var next = 0
    private var current = Sample.scans[0]

    init(config: AppConfig) { self.config = config }

    var upcoming: Sample.Scan { Sample.scans[next % Sample.scans.count] }
    var onDeviceStatus: String { "AVAILABLE" }

    func quickRead(_ photo: UIImage, trace: inout [TraceStep]) async throws -> QuickRead? {
        current = upcoming
        next += 1
        try await Task.sleep(for: .seconds(0.7))
        trace.append(TraceStep(step: "Cat check + crop (Apple Vision)", brain: .onDevice, millis: 84))
        try await Task.sleep(for: .seconds(1.1))
        trace.append(TraceStep(step: "See (mood + grimace)", brain: .cloud, millis: 1420))
        trace.append(TraceStep(step: "Photo embedding (Apple Vision)", brain: .onDevice, millis: 61))
        var q = QuickRead()
        q.cat = true; q.faceVisible = true
        q.appearance = current.cat?.appearance ?? "Calico, white chest, amber eyes"
        q.mood = current.mood; q.moodConfidence = 0.82
        q.fgs = current.grimace; q.signs = current.signs
        return q
    }

    func identify(embedding: [Float], observed: String, cats: [Cat], trace: inout [TraceStep]) async throws -> Cat? {
        try await Task.sleep(for: .seconds(0.5))
        trace.append(TraceStep(step: "Who (photo match)", brain: .onDevice, millis: 12))
        return cats.first { $0.id == current.cat?.id }
    }

    func careNote(name: String, read: QuickRead, trace: inout [TraceStep]) async throws -> String {
        try await Task.sleep(for: .seconds(0.7))
        trace.append(TraceStep(step: "Care note", brain: .onDevice, millis: 640))
        return current.note
    }

    func needsDeepCheck(_ read: QuickRead) -> Bool {
        Escalation.needsDeepCheck(read, threshold: config.grimaceThreshold, painOffset: config.painOffset)
    }

    func deepCheck(_ photo: UIImage, trace: inout [TraceStep]) async throws -> DeepCheck? {
        try await Task.sleep(for: .seconds(0.8))
        trace.append(TraceStep(step: "Deep Check", brain: .cloud, millis: 2960))
        let g = current.grimace
        let urgent = g.painScore(offset: config.painOffset) >= config.grimaceThreshold
        return ModelJSON.decode(DeepCheck.self, from: """
        {"urgency":"\(urgent ? "vet_soon" : "monitor")",
         "fgs":{"ears":\(g.ears),"eyes":\(g.eyes),"muzzle":\(g.muzzle),"whiskers":\(g.whiskers),"head":\(g.head)},
         "findings":\(urgent ? "[\"Ears turned outwards\",\"Eyes partly closed\",\"Muzzle looks tense\"]" : "[\"Discharge by one eye\",\"Face otherwise relaxed\"]"),
         "summary":"\(urgent ? "Several signs of discomfort together. Worth a vet visit this week." : "Not urgent. Look again tomorrow, and see a vet if it stays.")"}
        """)
    }

    func trend(name: String, lines: [String]) async throws -> (String, Brain) {
        try await Task.sleep(for: .seconds(0.6))
        switch name {
        case "Kopi": return ("Kopi's pain score has climbed from 2 to 6 over the last week. Please contact your vet.", .onDevice)
        case "Mochi": return ("Mochi's scores are steady. One photo showed eye discharge, so keep watching it.", .onDevice)
        default: return ("\(name) has been steady, with low pain scores and a good mood.", .onDevice)
        }
    }
}

final class SampleStore: DataStore {
    private var cats = Sample.cats
    private var added: [Reading] = []

    func ensureSignedIn() async throws -> String {
        try await Task.sleep(for: .seconds(0.5))
        return "sample"
    }
    func listCats(uid: String) async throws -> [Cat] { cats }
    func addCat(uid: String, name: String, appearance: String, embedding: [Float]) -> Cat {
        let cat = Cat(id: UUID().uuidString, name: name, appearance: appearance, embedding: embedding)
        cats.append(cat)
        return cat
    }
    @discardableResult
    func saveReading(uid: String, catId: String, analysis a: Analysis) -> String {
        let id = UUID().uuidString
        added.append(Reading(id: id, catId: catId, mood: a.quick.mood, moodConfidence: a.quick.moodConfidence,
                             grimaceTotal: a.grimace.total, painScore: a.painScore, signs: a.quick.signs, careNote: a.careNote,
                             deepUrgency: a.deep?.urgency, deepSummary: a.deep?.summary,
                             createdAt: Date().timeIntervalSince1970 * 1000, grimace: a.grimace, check: a.check))
        return id
    }
    func recentReadings(uid: String, catId: String, limit: Int) async throws -> [Reading] {
        Array((added.filter { $0.catId == catId } + Sample.readings(catId))
            .sorted { $0.createdAt > $1.createdAt }.prefix(limit))
    }
}
