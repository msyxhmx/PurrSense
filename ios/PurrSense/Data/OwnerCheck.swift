import Foundation

/// Questions for the owner when a photo looks like a sick cat, and what the answers mean. Plain rules,
/// no model: the same answers always give the same advice. They sort how soon to see a vet, and never
/// name an illness. Urgent signs (trouble breathing, collapse, straining to pee) and same-day eye signs
/// follow general veterinary advice; a vet has not reviewed this list.
enum OwnerQuestion: String, CaseIterable, Codable {
    case now, breathing, weak, pee, eating, eye, nose, vomiting, quiet

    /// The ones worth asking for these signs, most urgent first.
    static func asked(for signs: [String]) -> [OwnerQuestion] {
        let text = signs.joined(separator: " ").lowercased()
        var list: [OwnerQuestion] = [.now, .breathing, .weak, .pee, .eating]
        if ["eye", "squint", "tear"].contains(where: text.contains) { list.append(.eye) }
        if ["nasal", "nose", "sneez"].contains(where: text.contains) { list.append(.nose) }
        return list + [.vomiting, .quiet]
    }

    func text(_ name: String) -> String {
        switch self {
        case .now: "Is \(name) like this now?"
        case .breathing: "Trouble breathing?"
        case .weak: "Collapsed, or hard to wake?"
        case .pee: "Straining to pee, or no pee today?"
        case .eating: "Eating as usual?"
        case .eye: "Eye held shut, cloudy or hurt?"
        case .nose: "Sneezing or a blocked nose?"
        case .vomiting: "Vomiting or diarrhoea today?"
        case .quiet: "Hiding, limping or quieter than usual?"
        }
    }
    var hint: String? {
        switch self {
        case .breathing: "Open mouth, fast or noisy"
        case .now: "No means it's an older photo"
        default: nil
        }
    }
    var icon: String {
        switch self {
        case .now: "clock"
        case .breathing: "lungs"
        case .weak: "bed.double"
        case .pee: "drop"
        case .eating: "fork.knife"
        case .eye: "eye"
        case .nose: "nose"
        case .vomiting: "cross.case"
        case .quiet: "moon"
        }
    }
    /// The answer that means trouble. For `eating` it is "no".
    var bad: OwnerAnswer { self == .eating ? .no : .yes }
    /// Trouble here cannot wait.
    var urgent: Bool { [.breathing, .weak, .pee].contains(self) }
}

enum OwnerAnswer: String, Codable, CaseIterable {
    case yes, no, unsure
    var label: String { self == .unsure ? "Not sure" : rawValue.prefix(1).uppercased() + rawValue.dropFirst() }
}

struct Triage: Codable, Equatable {
    enum Level: String, Codable { case now, today, watch, older }
    let level: Level
    /// What the owner said that led here.
    let reasons: [OwnerQuestion]

    /// - confirmedPain: two photos agreed.
    init(answers: [OwnerQuestion: OwnerAnswer], confirmedPain: Bool) {
        let bad = OwnerQuestion.allCases.filter { $0 != .now && answers[$0] == $0.bad }
        // Trouble the owner reports always counts, whatever they said about the photo's age.
        if bad.contains(where: \.urgent) {
            level = .now; reasons = bad
        } else if answers[.now] == .no, bad.isEmpty, !OwnerQuestion.allCases.contains(where: { $0.urgent && answers[$0] == .unsure }) {
            level = .older; reasons = []
        } else {
            // Not being sure about an urgent sign is worth a call.
            let unsure = OwnerQuestion.allCases.filter { $0.urgent && answers[$0] == .unsure }
            reasons = bad + unsure
            level = confirmedPain || !reasons.isEmpty ? .today : .watch
        }
    }

    var title: String {
        switch level {
        case .now: "Go to a vet now"
        case .today: "Call your vet today"
        case .watch: "Keep watching"
        case .older: "Older photo"
        }
    }
    var advice: String {
        switch level {
        case .now: "This can't wait. Call on the way if you can."
        case .today: "Tell them what you saw and show them the photo."
        case .watch: "Scan again tomorrow. If it's still there, or a kitten stops eating, call your vet."
        case .older: "Scan again now if you want to know how your cat is today."
        }
    }
    var icon: String {
        switch level {
        case .now: "cross.case.fill"
        case .today: "phone.fill"
        case .watch: "eye"
        case .older: "clock.arrow.circlepath"
        }
    }
}

/// The owner's answers, kept on this phone only: the database has no place for them.
enum TriageStore {
    private static func key(_ id: String) -> String { "triage-\(id)" }
    static func triage(_ readingId: String) -> Triage? {
        UserDefaults.standard.data(forKey: key(readingId)).flatMap { try? JSONDecoder().decode(Triage.self, from: $0) }
    }
    static func save(_ t: Triage, for readingId: String) {
        UserDefaults.standard.set(try? JSONEncoder().encode(t), forKey: key(readingId))
    }
}
