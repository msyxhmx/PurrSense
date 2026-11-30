package dev.twobrain.purrsense.data

import com.google.firebase.Firebase
import com.google.firebase.auth.auth
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.firestore
import com.google.firebase.remoteconfig.remoteConfig
import com.google.firebase.remoteconfig.remoteConfigSettings
import kotlinx.coroutines.tasks.await

object RemoteConfigService {
    /** Set by MainActivity in debug builds only, for testing the two-photo rule and Deep Check. */
    @Volatile var debugPainOffset: Int? = null

    private val defaults = mapOf(
        "cloud_quick_model" to "gemini-3.5-flash-lite",
        "cloud_deep_model" to "gemini-3.5-flash-lite",
        "grimace_alert_threshold" to 4L, // published FGS analgesia threshold: 4/10
        "gemini_pain_offset" to 0L,      // was 2; healthy cats over-alerted (matches iOS and remoteconfig.template.json)
        "cat_id_min_similarity" to 0.6,  // placeholder: calibrate on real photos of look-alike cats
    )

    suspend fun load(): AppConfig {
        val rc = Firebase.remoteConfig
        runCatching {
            rc.setConfigSettingsAsync(remoteConfigSettings { minimumFetchIntervalInSeconds = 600 }).await()
            rc.setDefaultsAsync(defaults).await()
            rc.fetchAndActivate().await()
        } // offline: defaults / last activated values are used
        val base = AppConfig()
        return AppConfig(
            cloudQuickModel = rc.getString("cloud_quick_model").ifBlank { base.cloudQuickModel },
            cloudDeepModel = rc.getString("cloud_deep_model").ifBlank { base.cloudDeepModel },
            grimaceThreshold = rc.getLong("grimace_alert_threshold").toInt().takeIf { it in 1..10 } ?: base.grimaceThreshold,
            painOffset = debugPainOffset ?: rc.getLong("gemini_pain_offset").toInt().takeIf { it in 0..5 } ?: base.painOffset,
            catIdMinSimilarity = rc.getDouble("cat_id_min_similarity").takeIf { it in 0.0..1.0 } ?: base.catIdMinSimilarity,
        )
    }
}

/**
 * The documents exactly as firebase/firestore.rules expects them. Pure, so the shape is unit-tested.
 * Readings: whole-number scores, `grimace` units 0-2, `brains` at most 10 entries, `createdAt` in ms.
 */
object Docs {
    fun cat(name: String, appearance: String, embedding: List<Float>, createdAt: Long): Map<String, Any> = mapOf(
        "name" to name.take(Limits.NAME),
        "appearance" to appearance.take(Limits.APPEARANCE),
        // The embedding is a vector of numbers, not the photo: the photo is never uploaded.
        "embedding" to embedding.take(Limits.EMBEDDING).map { it.toDouble() },
        "createdAt" to createdAt,
    )

    fun reading(a: Analysis, createdAt: Long): Map<String, Any?> = mapOf(
        "mood" to a.quick.mood.take(Limits.MOOD),
        "moodConfidence" to a.quick.moodConfidence.coerceIn(0.0, 1.0).let { if (it.isNaN()) 0.0 else it },
        "grimaceTotal" to a.grimace.total,
        "painScore" to a.painScore,
        "grimace" to a.grimace.asMap(),
        "signs" to a.quick.signs.take(Limits.SIGNS),
        "careNote" to a.careNote.take(Limits.NOTE),
        "deepUrgency" to a.deep?.urgency?.take(Limits.URGENCY),
        "deepSummary" to a.deep?.summary?.take(Limits.NOTE),
        "brains" to brains(a.trace),
        "createdAt" to createdAt,
    )

    /**
     * Step -> brain, at most [Limits.BRAINS] entries. The two-photo and usual-face steps carry meaning
     * (the score is explained from them later), so they are always kept.
     */
    fun brains(trace: List<TraceStep>): Map<String, String> {
        val all = LinkedHashMap<String, String>()
        trace.forEach { all[it.step] = it.brain.name }
        if (all.size <= Limits.BRAINS) return all
        fun key(s: String) = s == PhotoCheck.AGREE.step || s == PhotoCheck.DISAGREE.step || UsualFace.taken(listOf(s)) > 0
        val keep = all.keys.filter(::key).toMutableSet()
        for (k in all.keys) if (keep.size < Limits.BRAINS) keep += k
        return all.filterKeys { it in keep }
    }
}

/**
 * Firestore layout (see /firebase/firestore.rules):
 *   users/{uid}/cats/{catId}
 *   users/{uid}/cats/{catId}/readings/{readingId}   (catId "unknown" for unmatched cats)
 * Photos are never uploaded; only the structured results are stored.
 */
class Repository : DataStore {
    private val db = Firebase.firestore
    private val auth = Firebase.auth

    override suspend fun ensureSignedIn(): String =
        auth.currentUser?.uid ?: auth.signInAnonymously().await().user!!.uid

    private fun cats(uid: String) = db.collection("users").document(uid).collection("cats")

    override suspend fun listCats(uid: String): List<Cat> =
        cats(uid).orderBy("createdAt").get().await().documents.map { d ->
            Cat(
                id = d.id,
                name = d.getString("name").orEmpty(),
                appearance = d.getString("appearance").orEmpty(),
                embedding = (d.get("embedding") as? List<*>).orEmpty().mapNotNull { (it as? Number)?.toFloat() },
                createdAt = (d.get("createdAt") as? Number)?.toLong() ?: 0L,
            )
        }

    /**
     * Not awaited: Firestore applies writes to its local cache immediately and syncs when online,
     * so registering a cat and saving readings also work offline.
     */
    override fun addCat(uid: String, name: String, appearance: String, embedding: List<Float>): Cat {
        val doc = cats(uid).document()
        val data = Docs.cat(name, appearance, embedding, System.currentTimeMillis())
        doc.set(data)
        return Cat(doc.id, data["name"] as String, data["appearance"] as String, embedding.take(Limits.EMBEDDING), data["createdAt"] as Long)
    }

    /** The new reading's id, which its photo is kept under on this phone. */
    override fun saveReading(uid: String, analysis: Analysis): String {
        val ref = cats(uid).document(analysis.matchedCat?.id ?: Limits.UNKNOWN_CAT).collection("readings").document()
        ref.set(Docs.reading(analysis, System.currentTimeMillis())) // not awaited, see addCat
        return ref.id
    }

    override suspend fun recentReadings(uid: String, catId: String, limit: Long): List<Reading> =
        cats(uid).document(catId).collection("readings")
            .orderBy("createdAt", Query.Direction.DESCENDING).limit(limit)
            .get().await().documents.map { d ->
                Reading(
                    id = d.id,
                    catId = catId,
                    mood = Mood.normalize(d.getString("mood").orEmpty()),
                    moodConfidence = (d.get("moodConfidence") as? Number)?.toDouble() ?: 0.0,
                    grimaceTotal = (d.get("grimaceTotal") as? Number)?.toInt() ?: 0,
                    // Readings saved before the offset existed have no painScore: use the raw total.
                    painScore = ((d.get("painScore") ?: d.get("grimaceTotal")) as? Number)?.toInt() ?: 0,
                    grimace = Grimace.fromMap(d.get("grimace") as? Map<*, *>),
                    signs = (d.get("signs") as? List<*>).orEmpty().filterIsInstance<String>(),
                    careNote = d.getString("careNote").orEmpty(),
                    deepUrgency = d.getString("deepUrgency"),
                    deepSummary = d.getString("deepSummary"),
                    brains = (d.get("brains") as? Map<*, *>).orEmpty()
                        .mapNotNull { (k, v) -> (k as? String)?.let { it to v.toString() } }.toMap(),
                    createdAt = (d.get("createdAt") as? Number)?.toLong() ?: 0L,
                )
            }
}
