package dev.twobrain.purrsense.ai

import dev.twobrain.purrsense.data.Cat
import dev.twobrain.purrsense.data.NoteCheck
import dev.twobrain.purrsense.data.QuickRead

/**
 * Keep in sync with ios/PurrSense/AI/Prompts.swift and /shared/prompts.md.
 * Short on purpose: on-device requests are limited to ~4000 tokens.
 */
object Prompts {

    const val QUICK_READ = """You are a feline behaviour assistant. Look at the cat photo.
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
If no cat face is visible set cat/face_visible false and scores 0. Use [] if no signs."""

    fun identify(observed: String, cats: List<Cat>): String = buildString {
        appendLine("Match the observed cat to one registered cat by appearance.")
        appendLine("Registered cats:")
        cats.forEach { appendLine("- id=${it.id} name=${it.name}: ${it.appearance}") }
        appendLine("Observed: $observed")
        append("""Reply with ONLY JSON: {"cat_id":"<id or unknown>","confidence":0.0-1.0}. """)
        append("Use unknown if no cat clearly matches.")
    }

    /**
     * Facts in words, so the small on-device model has no scores to misread. The result is checked
     * by [NoteCheck] before anyone sees it.
     */
    fun careNote(name: String, read: QuickRead): String {
        val g = read.fgs
        val anyCat = name == NoteCheck.ANY_CAT
        val who = if (anyCat) "a pet cat" else "a pet cat whose name is \"$name\""
        val call = if (anyCat) "your cat" else name
        val seen = buildList {
            if (g.ears > 0) add(if (g.ears > 1) "ears flat and turned out" else "ears slightly apart")
            if (g.eyes > 0) add(if (g.eyes > 1) "eyes squeezed" else "eyes partly closed")
            if (g.muzzle > 0) add(if (g.muzzle > 1) "a tense muzzle" else "a slightly tense muzzle")
            if (g.whiskers > 0) add("straight whiskers")
            if (g.head > 0) add("head held low")
        }
        return buildString {
            append("Describe one photo of $who. $call is an animal.\n")
            append("Face: ${if (seen.isEmpty()) "relaxed, nothing unusual" else seen.joinToString(", ")}.\n")
            append("Write one short plain sentence about $call's face, using only these facts. ")
            append("Start with ${if (anyCat) "Your cat" else name}. No he, she or it. No advice, cause or illness.")
        }
    }

    const val DEEP_CHECK = """You are assisting a cat owner (not a vet) with a careful visual wellbeing screen.
Score the Feline Grimace Scale action units (0-2 each: ears, eyes, muzzle, whiskers, head) and look for
visible signs: eye discharge or redness, third eyelid showing, nasal discharge, drooling, unkempt or greasy
coat, hair loss, swelling, weight change, lethargic posture.
Reply with ONLY JSON:
{"urgency":"none|monitor|vet_soon|vet_urgent","fgs":{"ears":0,"eyes":0,"muzzle":0,"whiskers":0,"head":0},
"findings":["short observations"],"summary":"2-3 sentences for the owner, no diagnosis"}
Be conservative: photo-based screening cannot rule anything out."""

    fun trend(name: String, lines: List<String>): String = buildString {
        append("These are photo checks of a pet cat whose name is \"$name\", newest first. $name is an animal.\n")
        lines.forEach { append("- $it\n") }
        append("Write one short plain sentence about how $name's pain score changed. 0 is none, 10 is most. ")
        append("Start with $name. No he, she or it. No advice, cause or illness.")
    }
}
