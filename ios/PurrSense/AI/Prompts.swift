import Foundation

/// Keep in sync with /shared/prompts.md and android/.../ai/Prompts.kt.
/// Short on purpose: on-device requests are limited to ~4096 tokens.
enum Prompts {

    static let quickRead = """
    You are a feline behaviour assistant. Look at the cat photo.
    Reply with ONLY one JSON object, no markdown:
    {"cat":bool,"face_visible":bool,"state":"awake|asleep|grooming|eating","covered":bool,"blurred":bool,"appearance":"coat colours, hair length, pattern, marks on face and body (max 15 words). No eye colour, age, sex or breed",
    "mood":"positive|neutral|negative",
    "mood_confidence":0.0-1.0,
    "fgs":{"ears":0-2,"eyes":0-2,"muzzle":0-2,"whiskers":0-2,"head":0-2},
    "signs":["visible issues e.g. eye discharge, squinting, nasal discharge, unkempt coat"]}
    Feline Grimace Scale: 0=absent, 1=moderate, 2=marked.
    ears: 0 facing forward, 2 flattened and rotated outwards.
    eyes: 0 open, 2 squinted/closed tight.
    muzzle: 0 relaxed round, 2 tense elliptical.
    whiskers: 0 loose curved, 2 straight and pulled forward.
    head: 0 above shoulder line, 2 below shoulders or tilted down.
    face_visible: false unless both eyes and the nose face the camera.
    state: asleep only if relaxed or curled with closed eyes. covered: true only if bars, wire, a cup or a hand is between the camera and the face. Wire behind the cat does not count.
    blurred: motion blur or focus makes the eyes or muzzle unreliable.
    Mood: positive = relaxed, content or playful; neutral = calm, alert or sleepy, no clear sign;
    negative = fearful, anxious, irritated or uncomfortable.
    If no cat face is visible set cat/face_visible false and scores 0. Use [] if no signs.
    """

    static func identify(observed: String, cats: [Cat]) -> String {
        var s = "Match the observed cat to one registered cat by appearance.\nRegistered cats:\n"
        for c in cats { s += "- id=\(c.id) name=\(c.name): \(c.appearance)\n" }
        s += "Observed: \(observed)\n"
        s += #"Reply with ONLY JSON: {"cat_id":"<id or unknown>","confidence":0.0-1.0}. "#
        s += "Use unknown if no cat clearly matches."
        return s
    }

    /// Facts in words, so the small on-device model has no scores to misread. The result is checked by
    /// `NoteCheck` before anyone sees it.
    static func careNote(name: String, read: QuickRead, threshold: Int, painOffset: Int) -> String {
        let g = read.fgs
        let who = name == "your cat" ? "a pet cat" : "a pet cat whose name is \"\(name)\""
        let call = name == "your cat" ? "your cat" : name
        var seen: [String] = []
        if g.ears > 0 { seen.append(g.ears > 1 ? "ears flat and turned out" : "ears slightly apart") }
        if g.eyes > 0 { seen.append(g.eyes > 1 ? "eyes squeezed" : "eyes partly closed") }
        if g.muzzle > 0 { seen.append(g.muzzle > 1 ? "a tense muzzle" : "a slightly tense muzzle") }
        if g.whiskers > 0 { seen.append("straight whiskers") }
        if g.head > 0 { seen.append("head held low") }
        var s = "Describe one photo of \(who). \(call) is an animal.\n"
        s += "Face: \(seen.isEmpty ? "relaxed, nothing unusual" : seen.joined(separator: ", ")).\n"
        s += "Write one short plain sentence about \(call)'s face, using only these facts. "
        s += "Start with \(name == "your cat" ? "Your cat" : name). No he, she or it. No advice, cause or illness."
        return s
    }

    static let deepCheck = """
    You are assisting a cat owner (not a vet) with a careful visual wellbeing screen.
    Score the Feline Grimace Scale action units (0-2 each: ears, eyes, muzzle, whiskers, head) and look for
    visible signs: eye discharge or redness, third eyelid showing, nasal discharge, drooling, unkempt or greasy
    coat, hair loss, swelling, weight change, lethargic posture.
    Reply with ONLY JSON:
    {"urgency":"none|monitor|vet_soon|vet_urgent","fgs":{"ears":0,"eyes":0,"muzzle":0,"whiskers":0,"head":0},
    "findings":["short observations"],"summary":"2-3 sentences for the owner, no diagnosis"}
    Be conservative: photo-based screening cannot rule anything out.
    """

    static func trend(name: String, lines: [String], threshold: Int) -> String {
        var s = "These are photo checks of a pet cat whose name is \"\(name)\", newest first. \(name) is an animal.\n"
        for l in lines { s += "- \(l)\n" }
        s += "Write one short plain sentence about how \(name)'s pain score changed. 0 is none, 10 is most. "
        s += "Start with \(name). No he, she or it. No advice, cause or illness."
        return s
    }
}
