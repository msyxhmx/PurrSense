package dev.twobrain.purrsense.data

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.Transient

/** Where a step of the pipeline actually ran. Shown to the user as a badge. */
enum class Brain { ON_DEVICE, CLOUD, RULES }

/** One pipeline step result, for the "TwoBrain trace" shown under every reading. */
data class TraceStep(val step: String, val brain: Brain, val millis: Long)

/**
 * A registered cat. [embedding] is an image embedding of the enrolment photo, used to recognise
 * the cat; it is empty for cats registered before photo matching existed, which fall back to
 * matching the text [appearance].
 */
data class Cat(
    val id: String = "",
    val name: String = "",
    val appearance: String = "",
    val embedding: List<Float> = emptyList(),
    val createdAt: Long = System.currentTimeMillis(),
)

/**
 * Feline Grimace Scale (Evangelista et al., 2019): five action units scored 0-2.
 * Total >= 4/10 is the published threshold suggesting pain / re-assessment.
 */
@Serializable
data class Grimace(
    val ears: Int = 0,
    val eyes: Int = 0,
    val muzzle: Int = 0,
    val whiskers: Int = 0,
    val head: Int = 0,
) {
    val total: Int get() = listOf(ears, eyes, muzzle, whiskers, head).sumOf { it.coerceIn(0, 2) }

    /**
     * Pain score used for the alert: the raw total plus a correction for Gemini under-scoring.
     * The offset comes from Remote Config (`gemini_pain_offset`). It was 2 (Sci Rep 2025: Gemini
     * under-scores FGS pain); 0 since 30 Nov 2026, when +2 made healthy cats read as possible
     * pain on 7-67% of photos.
     */
    fun painScore(offset: Int): Int = (total + offset).coerceIn(0, 10)

    /** The five scores for Firestore: whole numbers 0-2, as firestore.rules requires. */
    fun asMap(): Map<String, Int> = mapOf(
        "ears" to ears.coerceIn(0, 2), "eyes" to eyes.coerceIn(0, 2), "muzzle" to muzzle.coerceIn(0, 2),
        "whiskers" to whiskers.coerceIn(0, 2), "head" to head.coerceIn(0, 2),
    )

    /** Each score less the cat's usual one, never below 0. See [UsualFace]. */
    fun beyond(usual: Grimace?): Grimace = usual?.let { u ->
        Grimace(
            ears = (ears - u.ears).coerceAtLeast(0), eyes = (eyes - u.eyes).coerceAtLeast(0),
            muzzle = (muzzle - u.muzzle).coerceAtLeast(0), whiskers = (whiskers - u.whiskers).coerceAtLeast(0),
            head = (head - u.head).coerceAtLeast(0),
        )
    } ?: this

    companion object {
        fun fromMap(m: Map<*, *>?): Grimace? {
            if (m.isNullOrEmpty()) return null
            fun s(k: String) = (m[k] as? Number)?.toInt() ?: 0
            return Grimace(s("ears"), s("eyes"), s("muzzle"), s("whiskers"), s("head"))
        }
    }
}

/**
 * Mood is positive / neutral / negative: the research found no scientific basis for finer cat
 * mood labels. Pain is read from the grimace score, not from mood. [normalize] also maps the
 * older 8 labels, so earlier readings and off-format model answers still display sensibly.
 */
object Mood {
    const val POSITIVE = "positive"
    const val NEUTRAL = "neutral"
    const val NEGATIVE = "negative"

    private val POSITIVE_WORDS = setOf(POSITIVE, "relaxed", "playful", "content", "happy", "comfortable", "affectionate")
    private val NEUTRAL_WORDS = setOf(NEUTRAL, "alert", "sleepy", "calm", "curious", "resting", "neutral-ish")
    private val NEGATIVE_WORDS = setOf(
        NEGATIVE, "anxious", "fearful", "irritated", "uncomfortable", "stressed",
        "scared", "afraid", "angry", "aggressive", "agitated", "tense", "pain", "painful", "distressed",
    )

    /**
     * Maps a model's mood word onto the 3 classes. Tolerates case, punctuation and short phrases
     * such as "Relaxed." or "mostly calm". A phrase with both a negative and another word counts
     * as negative, so a worrying answer is never shown as fine.
     */
    fun normalize(raw: String): String {
        val words = raw.lowercase().split(Regex("[^a-z-]+")).filter { it.isNotEmpty() }.toSet()
        return when {
            words.any { it in NEGATIVE_WORDS } -> NEGATIVE
            words.any { it in POSITIVE_WORDS } -> POSITIVE
            words.any { it in NEUTRAL_WORDS } -> NEUTRAL
            else -> "unknown"
        }
    }
}

/**
 * Rule-based escalation: no model involved, fully explainable. A Deep Check runs when a cat is
 * seen and either the corrected pain score (raw grimace total + [painOffset]) reaches
 * [threshold] or the model reported visible health signs.
 */
fun needsDeepCheck(read: QuickRead, threshold: Int, painOffset: Int): Boolean =
    read.cat && (read.fgs.painScore(painOffset) >= threshold || read.signs.isNotEmpty())

/** Output of the "See" step (quick read). Parsed from model JSON. */
@Serializable
data class QuickRead(
    val cat: Boolean = false,
    @SerialName("face_visible") val faceVisible: Boolean = false,
    val appearance: String = "",
    val mood: String = "unknown",
    @SerialName("mood_confidence") val moodConfidence: Double = 0.0,
    val fgs: Grimace = Grimace(),
    val signs: List<String> = emptyList(),
    /** "awake", "asleep", "grooming" or "eating". */
    val state: String = "awake",
    /** Something in front of the face. */
    val covered: Boolean = false,
    /** Too blurred to score. */
    val blurred: Boolean = false,
    /** On-device embedding of the photo; not part of the model's JSON. */
    @Transient val embedding: List<Float> = emptyList(),
)

/** Output of the "Who" step. */
@Serializable
data class IdMatch(
    @SerialName("cat_id") val catId: String = "unknown",
    val confidence: Double = 0.0,
)

/** Output of the cloud "Deep Check". */
@Serializable
data class DeepCheck(
    val urgency: String = "monitor", // none | monitor | vet_soon | vet_urgent
    val fgs: Grimace = Grimace(),
    val findings: List<String> = emptyList(),
    val summary: String = "",
)

/** A saved reading. The photo itself is never uploaded or stored in the cloud. */
data class Reading(
    val id: String = "",
    val catId: String = Limits.UNKNOWN_CAT,
    val mood: String = "unknown",
    val moodConfidence: Double = 0.0,
    val grimaceTotal: Int = 0,        // raw model total
    val painScore: Int = 0,           // what goes beyond the usual face + pain offset, used for the alert
    val grimace: Grimace? = null,
    val signs: List<String> = emptyList(),
    val careNote: String = "",
    val deepUrgency: String? = null,
    val deepSummary: String? = null,
    val brains: Map<String, String> = emptyMap(), // step -> ON_DEVICE / CLOUD / RULES
    val createdAt: Long = System.currentTimeMillis(),
    /** Set on this phone when the photo should not have been scored. */
    val notScored: NotScored? = null,
) {
    val check: PhotoCheck get() = PhotoCheck.fromSteps(brains.keys)
    /** Points taken off for the cat's usual face. */
    val usualTaken: Int get() = UsualFace.taken(brains.keys)
    fun verdict(threshold: Int) = Verdict.of(painScore, threshold, signs, check)
}

/** Full in-memory result for the result screen. */
data class Analysis(
    val quick: QuickRead,
    val matchedCat: Cat?,
    val careNote: String,
    val deep: DeepCheck?,
    val trace: List<TraceStep>,
    val alertThreshold: Int,
    val painOffset: Int,
    /** Whether a second photo backs this one, and what the first scored. */
    val check: PhotoCheck = PhotoCheck.SINGLE,
    val firstScore: Int? = null,
    /** The cat's usual face, set by its owner; only what goes beyond it counts. */
    val usual: Grimace? = null,
) {
    /** The Deep Check's scores win when it ran. */
    val grimace: Grimace get() = deep?.fgs ?: quick.fgs
    val counted: Grimace get() = grimace.beyond(usual)
    val usualTaken: Int get() = grimace.total - counted.total
    val painScore: Int get() = counted.painScore(painOffset)
    val verdict: Verdict get() = Verdict.of(painScore, alertThreshold, quick.signs, check)
}

/** What a reading says. Visible signs alone are not a pain score, and one high photo is not yet pain. */
enum class Verdict(val title: String, val short: String) {
    CALM("No strong pain signs", "Looks fine"),
    SIGNS("Something to check", "Check signs"),
    UNSURE("Not confirmed", "Not confirmed"),
    PAIN("Possible pain", "Possible pain");

    companion object {
        fun of(painScore: Int, threshold: Int, signs: List<String>, check: PhotoCheck): Verdict = when {
            painScore >= threshold -> if (check == PhotoCheck.AGREE) PAIN else UNSURE
            check == PhotoCheck.DISAGREE -> UNSURE
            signs.isEmpty() -> CALM
            else -> SIGNS
        }
    }
}

/** The limits in firebase/firestore.rules. A longer value would be refused by the server. */
object Limits {
    const val NAME = 50
    const val APPEARANCE = 500
    const val EMBEDDING = 2048
    const val MOOD = 20
    const val SIGNS = 20
    const val NOTE = 2000
    const val URGENCY = 20
    const val BRAINS = 10
    /** The catId that readings of unmatched cats are saved under. */
    const val UNKNOWN_CAT = "unknown"
}

/** Values tunable from Firebase Remote Config without shipping a new build. */
data class AppConfig(
    val cloudQuickModel: String = "gemini-3.5-flash-lite",
    val cloudDeepModel: String = "gemini-3.5-flash-lite",
    val grimaceThreshold: Int = 4,
    /** Points added to Gemini's grimace total before the alert check. 0 since 30 Nov 2026. */
    val painOffset: Int = 0,
    /** Minimum cosine similarity for a photo match; below it the cat counts as unknown. */
    val catIdMinSimilarity: Double = 0.6,
)
