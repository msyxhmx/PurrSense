package dev.twobrain.purrsense.data

import android.content.SharedPreferences

/**
 * How a cat's face looks when it is well, as its owner describes it. Some cats always look sleepy
 * or keep their ears a little apart. The Feline Grimace Scale is about change from a cat's own
 * normal, so a scan counts only what goes beyond this. Kept on this phone, like the photos.
 * Port of ios/PurrSense/Data/UsualFace.swift.
 */
object UsualFace {
    /** Saved with the reading as one of its steps, so the score can be explained later with no new field. */
    private const val STEP_PREFIX = "Usual face -"

    fun step(taken: Int): String? = if (taken > 0) "$STEP_PREFIX$taken" else null

    fun taken(steps: Collection<String>): Int =
        steps.firstNotNullOfOrNull { if (it.startsWith(STEP_PREFIX)) it.removePrefix(STEP_PREFIX).toIntOrNull() else null } ?: 0
}

/** Everything kept on this phone only: usual faces, unscored readings and the owner's answers. */
class PhoneStore(private val prefs: SharedPreferences) {

    fun usualFace(catId: String?): Grimace? {
        if (catId == null) return null
        val raw = prefs.getString("usualFace.$catId", null) ?: return null
        val v = raw.split(",").mapNotNull { it.toIntOrNull() }
        if (v.size != 5) return null
        return Grimace(v[0], v[1], v[2], v[3], v[4]).takeIf { it.total > 0 }
    }

    fun saveUsualFace(g: Grimace?, catId: String) {
        prefs.edit().apply {
            if (g != null && g.total > 0) putString("usualFace.$catId", listOf(g.ears, g.eyes, g.muzzle, g.whiskers, g.head).joinToString(","))
            else remove("usualFace.$catId")
        }.apply()
    }

    /** Readings on this phone that should not count, with the reason. Saved readings are never edited. */
    fun notScored(readingId: String): NotScored? =
        prefs.getString("notScored.$readingId", null)?.let { n -> NotScored.entries.firstOrNull { it.name == n } }

    fun setNotScored(reason: NotScored, readingId: String) =
        prefs.edit().putString("notScored.$readingId", reason.name).apply()

    /** The owner's answers come to a triage, kept on this phone only: the database has no place for it. */
    fun triage(readingId: String): Triage? = prefs.getString("triage.$readingId", null)?.let { Triage.decode(it) }

    fun saveTriage(t: Triage, readingId: String) = prefs.edit().putString("triage.$readingId", t.encode()).apply()
}
