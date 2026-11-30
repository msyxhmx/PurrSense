import Foundation

/// The small on-device model writes letters, invents illnesses and once took a cat called Latte for a
/// coffee. A note is shown only if it passes these checks; otherwise one is put together from the facts.
enum NoteCheck {
    private static let letter = ["dear ", "hi ", "hello", "hey ", "best,", "best regards", "regards", "sincerely", "take care!",
                                 "warmly", "thank you", "i hope", "i wanted", "i'm ", "i am ", "i've ", "i noticed", "i recommend", "subject:"]
    private static let wrong = ["coffee", "drink", "beans", "recipe", "café", "cafe", "barista", "delivery", "service", "dog", "puppy",
                                "infection", "conjunctivitis", "disease", "arthritis", "fever", "virus", "flu", "allerg", "injur", "diagnos",
                                "is an animal", "is a cat", "here is", "unwell", "distress", "not feeling", "symptom", "suffer", "vet", "discharge", "health", "curio", "focus", "alertness", "attentive",
                                "antibiotic", "medicat", "painkiller", "drops", "dose", "grimace", "/10", "json"]
    private static let sexed = [" he ", " she ", " his ", " her ", " him ", " hers ", " its ", " it ", " he's ", " she's "]

    static func ok(_ note: String, name: String) -> Bool {
        let t = " " + note.lowercased().replacingOccurrences(of: "\n", with: " ") + " "
        guard (20...200).contains(note.count), !note.contains("\n"), !note.contains("["), !note.contains("{"), !note.contains("*") else { return false }
        if name != "your cat", !t.contains(name.lowercased()) { return false }
        // A cat may be called Coffee, or Virus: its own name never counts against it.
        let rest = name == "your cat" ? t : t.replacingOccurrences(of: name.lowercased(), with: "the cat")
        return !letter.contains { rest.contains(" " + $0) } && !wrong.contains { rest.contains($0) } && !sexed.contains { rest.contains($0) }
    }

    /// What to do is never left to the model.
    static func closing(high: Bool, signs: [String]) -> String {
        let seen = signs.map { $0.lowercased() }.joined(separator: ", ")
        if seen.isEmpty { return high ? " Call your vet if it stays that way." : "" }
        return " The photo also shows \(seen). Call your vet if it stays."
    }

    static func plain(name: String, high: Bool, signs: [String]) -> String {
        let who = name == "your cat" ? "Your cat" : name
        let face = high ? "\(who)'s face looks tense in this photo." : "\(who)'s face shows no strong pain signs in this photo."
        return face + closing(high: high, signs: signs)
    }

    /// From the lines given to the model: "Thu 26 Nov: mood neutral, pain 3/10".
    static func trend(name: String, lines: [String]) -> String {
        let scores = lines.compactMap { l -> Int? in
            guard let r = l.range(of: #"pain (\d+)/10"#, options: .regularExpression) else { return nil }
            return Int(l[r].dropFirst(5).dropLast(3))
        }
        guard let last = scores.first, let low = scores.min(), let high = scores.max() else { return "No scores yet." }
        if low == high { return "\(name)'s last \(scores.count == 1 ? "score was" : "\(scores.count) scores were all") \(last) out of 10." }
        return "\(name)'s last \(scores.count) scores were between \(low) and \(high) out of 10. The newest is \(last)."
    }

    /// The note to show for a saved reading: only the ones written since these checks are kept as they are.
    static func show(_ r: Reading, name: String, threshold: Int) -> String {
        let high = r.painScore >= threshold
        let end = closing(high: high, signs: r.signs)
        if r.careNote.hasSuffix(end), ok(String(r.careNote.dropLast(end.count)), name: name) { return r.careNote }
        return plain(name: name, high: high, signs: r.signs)
    }
}
