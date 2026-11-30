package dev.twobrain.purrsense.data

import android.graphics.Bitmap
import dev.twobrain.purrsense.ai.NanoStatus
import kotlinx.coroutines.flow.Flow

/** What the screens need from the AI layer. `CatBrain` is the real one; `SampleBrain` plays back canned scans. */
interface BrainService {
    suspend fun onDeviceStatus(): NanoStatus
    fun downloadOnDeviceModel(): Flow<NanoStatus>
    suspend fun quickRead(photo: Bitmap, trace: MutableList<TraceStep>): QuickRead
    suspend fun identify(embedding: List<Float>?, observed: String, cats: List<Cat>, trace: MutableList<TraceStep>): Cat?
    suspend fun careNote(name: String, read: QuickRead, trace: MutableList<TraceStep>): String
    fun needsDeepCheck(read: QuickRead): Boolean
    suspend fun deepCheck(photo: Bitmap, trace: MutableList<TraceStep>): DeepCheck?
    suspend fun trend(name: String, lines: List<String>): Pair<String, Brain>
}

/** What the screens need from storage. `Repository` is the real one (Firestore); `SampleStore` keeps sample data in memory. */
interface DataStore {
    suspend fun ensureSignedIn(): String
    suspend fun listCats(uid: String): List<Cat>
    fun addCat(uid: String, name: String, appearance: String, embedding: List<Float>): Cat
    /** The new reading's id, which its photo is kept under on this phone. */
    fun saveReading(uid: String, analysis: Analysis): String
    suspend fun recentReadings(uid: String, catId: String, limit: Long = 60): List<Reading>
}
