import Foundation

/// Where a pipeline step actually ran. Shown as a badge in the "TwoBrain trace".
enum Brain: String, Codable {
    case onDevice = "ON_DEVICE", cloud = "CLOUD", rules = "RULES"
}

struct TraceStep: Identifiable {
    let id = UUID()
    let step: String
    let brain: Brain
    let millis: Int
}

/// `embedding` is an image embedding of the enrolment photo, used to recognise the cat. It is empty
/// for cats registered before photo matching existed, which fall back to matching `appearance` text.
struct Cat: Identifiable, Hashable {
    var id: String
    var name: String
    var appearance: String
    var embedding: [Float] = []
    var createdAt: Double = Date().timeIntervalSince1970 * 1000
}

/// Feline Grimace Scale (Evangelista et al., 2019): five action units scored 0-2, total /10.
/// Total >= 4 is the published threshold suggesting pain / re-assessment.
struct Grimace: Decodable {
    var ears = 0, eyes = 0, muzzle = 0, whiskers = 0, head = 0
    var total: Int { [ears, eyes, muzzle, whiskers, head].map { min(max($0, 0), 2) }.reduce(0, +) }
    var asMap: [String: Int] { ["ears": ears, "eyes": eyes, "muzzle": muzzle, "whiskers": whiskers, "head": head] }

    /// Pain score used for the alert: the raw total plus a correction for Gemini under-scoring.
    /// A Sci Rep 2025 study found chatbots score FGS pain too low (Gemini 1.5 Pro about 2.4/10 low),
    /// so a cat truly at 5 would often miss the >= 4 alert. The offset comes from Remote Config
    /// (`gemini_pain_offset`) and is an interim fix until a landmark-based scorer replaces Gemini
    /// (see docs/RESEARCH_HANDOFF.md).
    func painScore(offset: Int) -> Int { min(max(total + offset, 0), 10) }

    init() {}
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        // Lenient: a score written as 1.0 or "1" must not silently become 0 and hide pain.
        ears = try c.lenientScore(.ears)
        eyes = try c.lenientScore(.eyes)
        muzzle = try c.lenientScore(.muzzle)
        whiskers = try c.lenientScore(.whiskers)
        head = try c.lenientScore(.head)
    }
    enum CodingKeys: String, CodingKey { case ears, eyes, muzzle, whiskers, head }
}

/// Mood is positive / neutral / negative: the research found no scientific basis for finer cat
/// mood labels. Pain is read from the grimace score, not from mood. `normalize` also maps the
/// older 8 labels, so earlier readings and off-format model answers still display sensibly.
enum Mood {
    static let positiveWords: Set<String> = ["positive", "relaxed", "playful", "content", "happy", "comfortable", "affectionate"]
    static let neutralWords: Set<String> = ["neutral", "alert", "sleepy", "calm", "curious", "resting", "neutral-ish"]
    static let negativeWords: Set<String> = [
        "negative", "anxious", "fearful", "irritated", "uncomfortable", "stressed",
        "scared", "afraid", "angry", "aggressive", "agitated", "tense", "pain", "painful", "distressed",
    ]

    /// Maps a model's mood word onto the 3 classes. Tolerates case, punctuation and short phrases
    /// such as "Relaxed." or "mostly calm". Any negative word wins, so a worrying answer is never
    /// shown as fine.
    static func normalize(_ raw: String) -> String {
        let words = Set(raw.lowercased()
            .split(whereSeparator: { !(($0.isASCII && $0.isLetter) || $0 == "-") })
            .map(String.init))
        if !words.isDisjoint(with: negativeWords) { return "negative" }
        if !words.isDisjoint(with: positiveWords) { return "positive" }
        if !words.isDisjoint(with: neutralWords) { return "neutral" }
        return "unknown"
    }
}

/// Rule-based escalation: no model involved, fully explainable. A Deep Check runs when a cat is
/// seen and either the corrected pain score (raw grimace total + offset) reaches the threshold or
/// the model reported visible health signs.
enum Escalation {
    static func needsDeepCheck(_ read: QuickRead, threshold: Int, painOffset: Int) -> Bool {
        read.cat && (read.fgs.painScore(offset: painOffset) >= threshold || !read.signs.isEmpty)
    }
}

/// Output of the "See" step. Decoded leniently: missing fields fall back to defaults.
struct QuickRead: Decodable {
    var cat = false
    var faceVisible = false
    var appearance = ""
    var mood = "unknown"
    var moodConfidence = 0.0
    var fgs = Grimace()
    var signs: [String] = []
    /// "awake", "asleep", "grooming" or "eating".
    var state = "awake"
    /// Something in front of the face, or too blurred to score.
    var covered = false
    var blurred = false
    /// On-device embedding of the cat crop; not part of the model's JSON.
    var embedding: [Float] = []

    init() {}
    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        cat = c.lenientFlag(.cat)
        faceVisible = c.lenientFlag(.faceVisible)
        appearance = (try? c.decode(String.self, forKey: .appearance)) ?? ""
        mood = Mood.normalize((try? c.decode(String.self, forKey: .mood)) ?? "")
        moodConfidence = c.lenientDouble(.moodConfidence)
        // An unreadable score must fail the whole answer (so it is retried), not become all zeros.
        // With no cat the scores mean nothing, so they are skipped.
        if cat, c.contains(.fgs) { fgs = try c.decode(Grimace.self, forKey: .fgs) }
        signs = c.lenientList(.signs)
        state = ((try? c.decode(String.self, forKey: .state)) ?? "awake").lowercased()
        covered = c.contains(.covered) && c.lenientFlag(.covered)
        blurred = c.contains(.blurred) && c.lenientFlag(.blurred)
    }
    enum CodingKeys: String, CodingKey {
        case cat, appearance, mood, fgs, signs, state, covered, blurred
        case faceVisible = "face_visible", moodConfidence = "mood_confidence"
    }
}

struct IdMatch: Decodable {
    var catId = "unknown"
    var confidence = 0.0

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        catId = (try? c.decode(String.self, forKey: .catId)) ?? "unknown"
        confidence = c.lenientDouble(.confidence)
    }
    enum CodingKeys: String, CodingKey { case catId = "cat_id", confidence }
}

struct DeepCheck: Decodable {
    var urgency = "monitor" // none | monitor | vet_soon | vet_urgent
    var fgs = Grimace()
    var findings: [String] = []
    var summary = ""

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        urgency = (try? c.decode(String.self, forKey: .urgency)) ?? "monitor"
        if c.contains(.fgs) { fgs = try c.decode(Grimace.self, forKey: .fgs) }
        findings = c.lenientList(.findings)
        summary = (try? c.decode(String.self, forKey: .summary)) ?? ""
    }
    enum CodingKeys: String, CodingKey { case urgency, fgs, findings, summary }
}

/// Stored in Firestore. The photo itself is never uploaded or stored.
struct Reading: Identifiable {
    var id: String
    var catId: String
    var mood: String
    var moodConfidence: Double
    var grimaceTotal: Int // raw model total
    var painScore: Int    // grimaceTotal + pain offset, used for the alert
    var signs: [String]
    var careNote: String
    var deepUrgency: String?
    var deepSummary: String?
    var createdAt: Double
    /// The five scores behind the total.
    var grimace: Grimace? = nil
    /// Set on this phone when the photo should not have been scored.
    var notScored: NotScored? = nil
    var check: PhotoCheck = .single
    /// Points taken off for the cat's usual face (see `UsualFace`).
    var usualTaken = 0
}

struct Analysis {
    let quick: QuickRead
    let matchedCat: Cat?
    let careNote: String
    let deep: DeepCheck?
    var trace: [TraceStep]
    let alertThreshold: Int
    let painOffset: Int
    /// Whether a second photo backs this one, and what the first scored.
    var check: PhotoCheck = .single
    var firstScore: Int? = nil
    /// The cat's usual face, set by its owner; only what goes beyond it counts.
    var usual: Grimace? = nil
    /// The Deep Check's scores win when it ran.
    var grimace: Grimace { deep?.fgs ?? quick.fgs }
    var counted: Grimace { grimace.beyond(usual) }
    var usualTaken: Int { grimace.total - counted.total }
    var painScore: Int { counted.painScore(offset: painOffset) }
}

struct AppConfig {
    var cloudQuickModel = "gemini-3.5-flash-lite"
    var cloudDeepModel = "gemini-3.5-flash-lite"
    var grimaceThreshold = 4
    /// Points added to Gemini's grimace total before the alert check. Was 2 (Sci Rep 2025: Gemini
    /// under-scores pain); 0 since 30 Nov 2026, when +2 made healthy cats read as possible pain
    /// on 7-67% of photos. Remote Config `gemini_pain_offset` still decides.
    var painOffset = 0
    /// Minimum cosine similarity for a photo match; below it the cat counts as unknown.
    /// Placeholder: calibrate on real photos of look-alike cats.
    var catIdMinSimilarity = 0.6
}
