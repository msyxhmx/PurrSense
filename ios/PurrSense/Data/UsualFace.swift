import Foundation

/// How a cat's face looks when it is well, as its owner describes it. Some cats always look sleepy or
/// keep their ears a little apart. The Feline Grimace Scale is about change from a cat's own normal,
/// so a scan counts only what goes beyond this. Kept on this phone, like the photos.
enum UsualFace {
    private static func key(_ catId: String) -> String { "usualFace." + catId }

    static func of(_ catId: String?) -> Grimace? {
        guard let catId, let m = UserDefaults.standard.dictionary(forKey: key(catId)) as? [String: Int] else { return nil }
        var g = Grimace()
        g.ears = m["ears"] ?? 0; g.eyes = m["eyes"] ?? 0; g.muzzle = m["muzzle"] ?? 0
        g.whiskers = m["whiskers"] ?? 0; g.head = m["head"] ?? 0
        return g.total > 0 ? g : nil
    }

    static func save(_ g: Grimace?, for catId: String) {
        if let g, g.total > 0 { UserDefaults.standard.set(g.asMap, forKey: key(catId)) }
        else { UserDefaults.standard.removeObject(forKey: key(catId)) }
    }

    /// Saved with the reading as one of its steps, so the score can be explained later with no new
    /// field in the database.
    private static let stepPrefix = "Usual face -"
    static func step(taken: Int) -> String? { taken > 0 ? "\(stepPrefix)\(taken)" : nil }
    static func taken(steps: [String]) -> Int {
        steps.lazy.compactMap { $0.hasPrefix(stepPrefix) ? Int($0.dropFirst(stepPrefix.count)) : nil }.first ?? 0
    }
}

extension Grimace {
    /// Each score less the cat's usual one, never below 0.
    func beyond(_ usual: Grimace?) -> Grimace {
        guard let u = usual else { return self }
        var g = self
        g.ears = max(ears - u.ears, 0); g.eyes = max(eyes - u.eyes, 0); g.muzzle = max(muzzle - u.muzzle, 0)
        g.whiskers = max(whiskers - u.whiskers, 0); g.head = max(head - u.head, 0)
        return g
    }
}
