import SwiftUI

/// One reading: the cat on its verdict's colour, then a sheet that says what was seen.
struct ResultView: View {
    @EnvironmentObject var model: AppModel
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    let analysis: Analysis
    /// The app's one big moment: the score counts up, then the drawn face takes on the cat's expression.
    @State private var shown = 0
    @State private var face = Grimace()

    private var a: Analysis { analysis }
    private var verdict: Verdict { Verdict(painScore: a.painScore, threshold: a.alertThreshold, signs: a.quick.signs, check: a.check) }
    private var coat: Coat { Coat(appearance: a.matchedCat?.appearance ?? a.quick.appearance) }

    var body: some View {
        SheetPage(color: verdict.pastel) { hero } sheet: {
            VStack(alignment: .leading, spacing: 8) {
                HStack(alignment: .firstTextBaseline) {
                    Text(a.matchedCat?.name ?? "Unknown cat").font(.page).foregroundStyle(Theme.ink)
                        .accessibilityAddTraits(.isHeader)
                    Spacer(minLength: 8)
                    HStack(alignment: .firstTextBaseline, spacing: 4) {
                        Text("\(shown)").font(.system(size: 48, weight: .bold))
                            .contentTransition(.numericText(value: Double(shown))).monospacedDigit()
                        Text("/10").font(.title3.weight(.semibold)).foregroundStyle(Theme.ink3)
                    }
                    .foregroundStyle(Theme.ink)
                    .accessibilityElement()
                    .accessibilityLabel("Pain score \(a.painScore) out of 10")
                }
                Label(verdict.title, systemImage: verdict.icon).font(.headline).foregroundStyle(verdict.color)
            }
            if let t = model.triage { TriageCard(triage: t) }
            if let one = a.firstScore {
                FactBox(title: a.check == .agree ? "Two photos agree" : "Two photos disagree") {
                    Fact(icon: "1.circle", text: "First photo \(one)/10")
                    Fact(icon: "2.circle", text: "Second photo \(a.painScore)/10")
                }
            }
            FactBox(title: "In this photo") {
                Fact(icon: MoodLook.icon(a.quick.mood), text: "\(a.quick.mood.sentenceCased) mood")
                Fact(icon: "stethoscope", text: "Vets check again at \(a.alertThreshold)")
                ForEach(a.quick.signs, id: \.self) { Fact(icon: "eye", text: $0.sentenceCased, color: Theme.sign) }
            }
            Text(a.careNote).font(.title3).foregroundStyle(Theme.ink).fixedSize(horizontal: false, vertical: true)
            if a.matchedCat == nil {
                Button("Add this cat") { model.addCat(from: a) }.buttonStyle(QuietButtonStyle())
            }
            if let d = a.deep { DeepCard(deep: d) }
            if model.deepMissed {
                Label("The Deep Check was not available. If you're worried, call your vet.", systemImage: "cloud.slash")
                    .font(.subheadline).foregroundStyle(Theme.sign)
                    .padding(16).frame(maxWidth: .infinity, alignment: .leading)
                    .background(Theme.signTint, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
            }
            grimace
            TraceCard(trace: a.trace)
            Disclaimer()
        }
        .safeAreaInset(edge: .bottom) {
            FootButton(title: "Done") { model.closeScan() }
        }
        .onAppear(perform: reveal)
        .sensoryFeedback(verdict == .pain ? .warning : .success, trigger: shown) { old, new in old == 0 && new > 0 }
    }

    @ViewBuilder private var hero: some View {
        ZStack(alignment: .bottom) {
            Sparkles(on: verdict == .calm).padding(.top, 72)
            if let cutout = model.photoCutout {
                CutoutImage(image: cutout).padding(.top, 104)
            } else if let photo = model.photo {
                Color.clear.overlay(alignment: .top) { Image(uiImage: photo).resizable().scaledToFill() }.clipped()
            }
        }
        .padding(.bottom, model.photoCutout != nil ? Theme.sheetRadius : 0)
        .accessibilityHidden(true)
    }

    private func reveal() {
        guard !reduceMotion else { shown = a.painScore; return }
        Task {
            try? await Task.sleep(for: .seconds(0.2))
            for n in stride(from: 1, through: a.painScore, by: 1) {
                withAnimation(Theme.quick) { shown = n }
                try? await Task.sleep(for: .seconds(0.9 / Double(max(a.painScore, 1))))
            }
        }
    }

    private var grimace: some View {
        VStack(alignment: .leading, spacing: 12) {
            SectionTitle(title: "The face")
            VStack(spacing: 16) {
                // The photo can't move, so the drawing takes on the expression that was read in it, once it is seen.
                CatFace(face, coat: coat).frame(height: 176)
                    .onScrollVisibilityChange(threshold: 0.6) { seen in
                        guard seen else { return }
                        withAnimation(reduceMotion ? nil : .timingCurve(0.2, 0, 0, 1, duration: 0.9)) { face = a.grimace }
                    }
                ForEach(GrimaceUnit.allCases, id: \.self) { u in
                    UnitRow(unit: u, score: u.score(a.grimace))
                }
                Divider()
                Text(ScoreSum.text(face: a.grimace.total, usual: a.usualTaken, margin: a.painOffset, score: a.painScore))
                    .font(.footnote).foregroundStyle(Theme.ink2)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .fixedSize(horizontal: false, vertical: true)
            }
            .padding(16)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
        }
    }
}

/// The five things the Feline Grimace Scale looks at.
/// How the pain score was reached, in one line: "Face 5 − 2 usual face = 3".
enum ScoreSum {
    static func text(face: Int, usual: Int, margin: Int, score: Int) -> String {
        var s = "Face \(face)"
        if usual > 0 { s += " − \(usual) usual face" }
        if margin > 0 { s += " + \(margin) safety margin" }
        if usual == 0 && margin == 0 { return s + "/10." }
        s += " = \(score)."
        if margin > 0 { s += " AI tends to score cat pain too low." }
        return s
    }
}

enum GrimaceUnit: String, CaseIterable {
    case ears, eyes, muzzle, whiskers, head
    var name: String { rawValue.sentenceCased }
    func score(_ g: Grimace) -> Int {
        let v = switch self {
        case .ears: g.ears
        case .eyes: g.eyes
        case .muzzle: g.muzzle
        case .whiskers: g.whiskers
        case .head: g.head
        }
        return min(max(v, 0), 2)
    }
    /// What 0, 1 and 2 look like, from the Feline Grimace Scale.
    var words: [String] {
        switch self {
        case .ears: ["Facing forward", "Slightly apart", "Flat, turned out"]
        case .eyes: ["Open", "Partly closed", "Squeezed"]
        case .muzzle: ["Round, relaxed", "A little tense", "Tense, flat"]
        case .whiskers: ["Loose, curved", "Straighter", "Straight, forward"]
        case .head: ["Above the shoulders", "Level with the shoulders", "Below, or tilted"]
        }
    }
    /// The same, short enough for three side by side.
    var short: [String] {
        switch self {
        case .ears: ["Forward", "Apart", "Flat"]
        case .eyes: ["Open", "Partly", "Squeezed"]
        case .muzzle: ["Relaxed", "A little", "Tense"]
        case .whiskers: ["Curved", "Straighter", "Straight"]
        case .head: ["Up", "Level", "Low"]
        }
    }
    func grimace(_ v: Int) -> Grimace {
        switch self {
        case .ears: Sample.grimace(v, 0, 0, 0, 0)
        case .eyes: Sample.grimace(0, v, 0, 0, 0)
        case .muzzle: Sample.grimace(0, 0, v, 0, 0)
        case .whiskers: Sample.grimace(0, 0, 0, v, 0)
        case .head: Sample.grimace(0, 0, 0, 0, v)
        }
    }
}

struct UnitRow: View {
    let unit: GrimaceUnit
    let score: Int
    var body: some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text(unit.name).font(.subheadline.weight(.semibold)).foregroundStyle(Theme.ink)
                Text(unit.words[score]).font(.footnote).foregroundStyle(Theme.ink3)
            }
            Spacer(minLength: 8)
            HStack(spacing: 4) {
                ForEach(0..<2, id: \.self) { i in
                    Capsule()
                        .fill(i < score ? (score == 2 ? Theme.pain : Theme.accent) : Theme.skeleton)
                        .frame(width: 40, height: 12)
                }
            }
            Text("\(score)").font(.headline).monospacedDigit().foregroundStyle(Theme.ink)
                .frame(minWidth: 16, alignment: .trailing)
        }
        .accessibilityElement()
        .accessibilityLabel("\(unit.name): \(unit.words[score]), \(score) of 2")
    }
}

struct DeepCard: View {
    let deep: DeepCheck
    private var urgent: Bool { deep.urgency.hasPrefix("vet") }
    private var urgency: String { Self.words(deep.urgency) }
    static func words(_ urgency: String) -> String {
        switch urgency {
        case "vet_urgent": "See a vet now"
        case "vet_soon": "See a vet soon"
        case "monitor": "Keep watching"
        default: "No concern"
        }
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack {
                Text("Deep Check").font(.subheadline).foregroundStyle(Theme.ink2)
                Spacer()
                Image(systemName: "cloud").foregroundStyle(Theme.ink3).accessibilityLabel("Read in the cloud")
            }
            Label(urgency, systemImage: urgent ? "cross.case.fill" : "eye")
                .font(.section).foregroundStyle(urgent ? Theme.pain : Theme.sign)
            Text(deep.summary).foregroundStyle(Theme.ink)
                .fixedSize(horizontal: false, vertical: true)
            ForEach(deep.findings, id: \.self) { f in
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    Image(systemName: "circle.fill").font(.system(size: 4)).foregroundStyle(Theme.ink3)
                    Text(f).font(.subheadline).foregroundStyle(Theme.ink2)
                }
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(urgent ? Theme.painTint : Theme.signTint, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
    }
}

/// Which brain ran each step, and how long it took.
struct TraceCard: View {
    let trace: [TraceStep]
    @State private var open = false

    private var onPhone: Int { trace.filter { $0.brain != .cloud }.count }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            SectionTitle(title: "TwoBrain trace")
            VStack(alignment: .leading, spacing: 12) {
                HStack(spacing: 4) {
                    ForEach(trace) { s in
                        Capsule()
                            .fill(s.brain == .cloud ? Theme.peach : Theme.calm)
                            .frame(height: 12)
                    }
                }
                .accessibilityHidden(true)
                Button { withAnimation(Theme.quick) { open.toggle() } } label: {
                    HStack {
                        Text("\(onPhone) of \(trace.count) steps on this iPhone").font(.headline).foregroundStyle(Theme.ink)
                        Spacer()
                        Image(systemName: "chevron.down").font(.footnote.weight(.semibold)).foregroundStyle(Theme.ink3)
                            .rotationEffect(.degrees(open ? 180 : 0))
                    }
                    .frame(minHeight: 44)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityValue(open ? "Open" : "Closed")
                if open {
                    ForEach(trace) { TraceRow(step: $0.step, brain: $0.brain, millis: $0.millis) }
                }
            }
            .padding(.horizontal, 16).padding(.top, 16).padding(.bottom, open ? 16 : 8)
            .frame(maxWidth: .infinity, alignment: .leading)
            .background(Theme.surface, in: RoundedRectangle(cornerRadius: Theme.cardRadius))
        }
    }
}

struct TraceRow: View {
    let step: String
    let brain: Brain
    let millis: Int

    var body: some View {
        HStack(spacing: 12) {
            Image(systemName: brain == .onDevice ? "iphone" : brain == .cloud ? "cloud" : "equal.square")
                .foregroundStyle(brain == .cloud ? Theme.accent : Theme.calm)
                .frame(width: 24)
            VStack(alignment: .leading, spacing: 4) {
                Text(step).font(.subheadline).foregroundStyle(Theme.ink)
                Text(label).font(.caption).foregroundStyle(Theme.ink3)
            }
            Spacer(minLength: 8)
            if millis > 0 {
                Text("\(millis) ms").font(.footnote).monospacedDigit().foregroundStyle(Theme.ink3)
            }
        }
        .accessibilityElement(children: .combine)
    }
    private var label: String { brain == .onDevice ? "On this iPhone" : brain == .cloud ? "Cloud" : "A fixed rule" }
}

struct Disclaimer: View {
    var body: some View {
        Text("A screening aid, not a diagnosis. If you're worried, call your vet.")
            .font(.footnote).foregroundStyle(Theme.ink3)
            .frame(maxWidth: .infinity)
            .multilineTextAlignment(.center)
    }
}
