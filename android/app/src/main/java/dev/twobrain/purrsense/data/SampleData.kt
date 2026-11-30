package dev.twobrain.purrsense.data

import android.graphics.Bitmap
import dev.twobrain.purrsense.ai.NanoStatus
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flowOf
import java.util.Calendar
import java.util.UUID

/**
 * Made-up cats and readings, so the app can be tried with no Firebase setup and no registered device.
 * Nothing here is a real reading, and the app says "Sample data" wherever it is used.
 * Port of ios/PurrSense/Data/SampleData.swift. Photos: assets/samples (CC0 / public domain, see CREDITS.md).
 */
object Sample {
    val cats = listOf(
        Cat("oyen", "Oyen", "Orange, long hair, white chest, green eyes", createdAt = 1),
        Cat("kopi", "Kopi", "Grey and white, amber eyes", createdAt = 2),
        Cat("mochi", "Mochi", "Siamese, dark points, blue eyes", createdAt = 3),
    )

    /** Pain scores as shown, newest first: (days ago, score). */
    private val scores = mapOf(
        "oyen" to listOf(0 to 2, 1 to 2, 3 to 3, 4 to 2, 6 to 2, 8 to 3, 10 to 2, 12 to 2),
        "kopi" to listOf(1 to 6, 2 to 5, 3 to 4, 5 to 3, 6 to 2, 8 to 2, 11 to 2),
        "mochi" to listOf(2 to 2, 5 to 2, 9 to 3),
    )

    fun readings(catId: String, now: Long = System.currentTimeMillis()): List<Reading> {
        if (catId == Limits.UNKNOWN_CAT) {
            return listOf(reading(catId, 4, 3, emptyList(), "neutral", "This cat looks settled. We could not match it to one of your cats.", now))
        }
        val name = cats.firstOrNull { it.id == catId }?.name ?: "Your cat"
        return scores[catId].orEmpty().map { (day, score) ->
            reading(
                catId, day, score,
                signs = if (catId == "mochi" && day == 2) listOf("eye discharge") else emptyList(),
                mood = if (score >= 4) "negative" else if (score == 3) "neutral" else "positive",
                note = if (score >= 4) "$name's ears and eyes look tense in this photo. A vet visit is a good idea if this continues."
                       else "$name looks comfortable, with forward ears and open eyes.",
                now = now,
            )
        }
    }

    private fun reading(catId: String, daysAgo: Int, score: Int, signs: List<String>, mood: String, note: String, now: Long): Reading {
        val c = Calendar.getInstance().apply {
            timeInMillis = now; set(Calendar.HOUR_OF_DAY, 0); set(Calendar.MINUTE, 0); set(Calendar.SECOND, 0); set(Calendar.MILLISECOND, 0)
        }
        val midnight = c.timeInMillis
        // Today's reading was 40 minutes ago, but never before midnight; older ones at 8:30.
        val time = if (daysAgo == 0) maxOf(now - 40 * 60_000L, midnight)
                   else midnight - daysAgo * 86_400_000L + (8.5 * 3_600_000).toLong()
        val brains = buildMap {
            put("See (mood + grimace)", Brain.CLOUD.name)
            put("Photo embedding", Brain.ON_DEVICE.name)
            put("Who (photo match)", Brain.ON_DEVICE.name)
            put("Care note", Brain.ON_DEVICE.name)
            if (score >= 4) put(PhotoCheck.AGREE.step!!, Brain.RULES.name)
            if (score >= 5) put("Deep Check", Brain.CLOUD.name)
        }
        return Reading(
            id = "$catId-$daysAgo", catId = catId, mood = mood, moodConfidence = 0.82,
            grimaceTotal = score, painScore = score, signs = signs, careNote = note,
            deepUrgency = if (score >= 5) "vet_soon" else null,
            deepSummary = if (score >= 5) "Ears turned outwards and partly closed eyes. Worth a vet visit this week." else null,
            brains = brains, createdAt = time,
        )
    }

    data class Scan(val cat: Cat?, val grimace: Grimace, val mood: String, val signs: List<String>, val note: String) {
        /** The bundled photo for this scan; an unknown cat uses the calico. */
        val photo: String get() = "samples/sample-${cat?.id ?: "calico"}.jpg"
    }

    /** The four results a sample scan plays back, in order: Oyen, Kopi, Mochi, an unknown cat. */
    val scans = listOf(
        Scan(cats[0], Grimace(), "positive", emptyList(),
            "Oyen looks relaxed: ears forward, eyes open and a soft muzzle. Nothing to do today."),
        Scan(cats[1], Grimace(2, 1, 1, 1, 1), "negative", listOf("squinting"),
            "Kopi's ears are turned out and the face looks tense. Keep Kopi somewhere quiet and contact your vet."),
        Scan(cats[2], Grimace(0, 0, 0, 1, 0), "neutral", listOf("eye discharge"),
            "Mochi's face looks calm, but there is some discharge by one eye. Check it again tomorrow."),
        Scan(null, Grimace(), "neutral", emptyList(),
            "This cat looks settled. We could not match it to one of your cats."),
    )
}

/** Plays back the sample scans in order, with short waits so the scan steps can be seen. */
class SampleBrain(private val config: AppConfig) : BrainService {
    /** The scan to play back next. */
    var next = 0
    private var current = Sample.scans[0]
    val upcoming: Sample.Scan get() = Sample.scans[next % Sample.scans.size]

    override suspend fun onDeviceStatus() = NanoStatus.AVAILABLE
    override fun downloadOnDeviceModel(): Flow<NanoStatus> = flowOf(NanoStatus.AVAILABLE)

    override suspend fun quickRead(photo: Bitmap, trace: MutableList<TraceStep>): QuickRead {
        current = upcoming
        next++
        delay(1_400)
        trace += TraceStep("See (mood + grimace)", Brain.CLOUD, 1420)
        trace += TraceStep("Photo embedding", Brain.ON_DEVICE, 61)
        return QuickRead(
            cat = true, faceVisible = true, appearance = current.cat?.appearance ?: "Calico, white chest, amber eyes",
            mood = current.mood, moodConfidence = 0.82, fgs = current.grimace, signs = current.signs,
        )
    }

    override suspend fun identify(embedding: List<Float>?, observed: String, cats: List<Cat>, trace: MutableList<TraceStep>): Cat? {
        delay(500)
        trace += TraceStep("Who (photo match)", Brain.ON_DEVICE, 12)
        return cats.firstOrNull { it.id == current.cat?.id }
    }

    override suspend fun careNote(name: String, read: QuickRead, trace: MutableList<TraceStep>): String {
        delay(700)
        trace += TraceStep("Care note", Brain.ON_DEVICE, 640)
        return current.note
    }

    override fun needsDeepCheck(read: QuickRead) = needsDeepCheck(read, config.grimaceThreshold, config.painOffset)

    override suspend fun deepCheck(photo: Bitmap, trace: MutableList<TraceStep>): DeepCheck {
        delay(800)
        trace += TraceStep("Deep Check", Brain.CLOUD, 2960)
        val urgent = current.grimace.painScore(config.painOffset) >= config.grimaceThreshold
        return DeepCheck(
            urgency = if (urgent) "vet_soon" else "monitor",
            fgs = current.grimace,
            findings = if (urgent) listOf("Ears turned outwards", "Eyes partly closed", "Muzzle looks tense")
                       else listOf("Discharge by one eye", "Face otherwise relaxed"),
            summary = if (urgent) "Several signs of discomfort together. Worth a vet visit this week."
                      else "Not urgent. Look again tomorrow, and see a vet if it stays.",
        )
    }

    override suspend fun trend(name: String, lines: List<String>): Pair<String, Brain> {
        delay(600)
        return when (name) {
            "Kopi" -> "Kopi's pain score has climbed from 2 to 6 over the last week. Please contact your vet." to Brain.ON_DEVICE
            "Mochi" -> "Mochi's scores are steady. One photo showed eye discharge, so keep watching it." to Brain.ON_DEVICE
            else -> "$name has been steady, with low pain scores and a good mood." to Brain.ON_DEVICE
        }
    }
}

/** Sample cats and readings in memory: gone at the next start, and nothing leaves the phone. */
class SampleStore : DataStore {
    private val cats = Sample.cats.toMutableList()
    private val added = mutableListOf<Reading>()

    override suspend fun ensureSignedIn(): String { delay(500); return "sample" }
    override suspend fun listCats(uid: String) = cats.toList()

    override fun addCat(uid: String, name: String, appearance: String, embedding: List<Float>): Cat =
        Cat(UUID.randomUUID().toString(), name, appearance, embedding).also { cats += it }

    override fun saveReading(uid: String, analysis: Analysis): String {
        val id = UUID.randomUUID().toString()
        val a = analysis
        added += Reading(
            id = id, catId = a.matchedCat?.id ?: Limits.UNKNOWN_CAT, mood = a.quick.mood, moodConfidence = a.quick.moodConfidence,
            grimaceTotal = a.grimace.total, painScore = a.painScore, grimace = a.grimace, signs = a.quick.signs,
            careNote = a.careNote, deepUrgency = a.deep?.urgency, deepSummary = a.deep?.summary, brains = Docs.brains(a.trace),
        )
        return id
    }

    override suspend fun recentReadings(uid: String, catId: String, limit: Long): List<Reading> =
        (added.filter { it.catId == catId } + Sample.readings(catId)).sortedByDescending { it.createdAt }.take(limit.toInt())
}
