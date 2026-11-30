package dev.twobrain.purrsense.data

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.util.LruCache
import java.io.File

/** Cat photos, stored on this phone only: never in the cloud, and not in Firestore. */
class PhotoStore(private val context: Context) {
    private val folder = File(context.filesDir, "cat-photos").apply { mkdirs() }
    private val cache = LruCache<String, Bitmap>(24)
    /** In sample mode nothing is written: sample photos come from assets and are gone at the next start. */
    var sample = false
        set(v) { field = v; cache.evictAll() }

    fun photo(catId: String): Bitmap? = load("$catId.jpg") ?: if (sample) asset("samples/sample-$catId.jpg") else null

    /** A bundled photo, for sample mode. */
    fun asset(path: String): Bitmap? = cache.get(path) ?: runCatching {
        context.assets.open(path).use { BitmapFactory.decodeStream(it) }
    }.getOrNull()?.also { cache.put(path, it) }
    fun save(photo: Bitmap, catId: String) = keep(photo, "$catId.jpg")

    /** The photo a reading was made from. */
    fun photoOfReading(id: String): Bitmap? = load("reading-$id.jpg")
    fun saveForReading(photo: Bitmap, id: String) = keep(photo, "reading-$id.jpg")

    private fun load(name: String): Bitmap? {
        cache.get(name)?.let { return it }
        if (sample) return null
        val f = File(folder, name)
        if (!f.exists()) return null
        return BitmapFactory.decodeFile(f.path)?.also { cache.put(name, it) }
    }

    private fun keep(photo: Bitmap, name: String) {
        val small = photo.scaled(1024)
        cache.put(name, small)
        if (sample) return
        runCatching { File(folder, name).outputStream().use { small.compress(Bitmap.CompressFormat.JPEG, 80, it) } }
    }
}

fun Bitmap.scaled(maxSide: Int): Bitmap {
    val longest = maxOf(width, height)
    if (longest <= maxSide) return this
    val s = maxSide.toFloat() / longest
    return Bitmap.createScaledBitmap(this, (width * s).toInt().coerceAtLeast(1), (height * s).toInt().coerceAtLeast(1), true)
}
