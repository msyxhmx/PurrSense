package dev.twobrain.purrsense.data

import android.graphics.Bitmap
import android.graphics.Color

/**
 * One photo can mislead: the same one has scored 2 and 4 on two runs. "Possible pain" needs two
 * different photos that both reach the threshold. Port of ios/PurrSense/Data/PhotoCheck.swift.
 */
enum class PhotoCheck(val step: String?) {
    SINGLE(null),
    AGREE("Two photos agree"),
    DISAGREE("Two photos disagree");

    companion object {
        /** Saved with the reading as one of its steps, so it needs no new field in the database. */
        fun fromSteps(steps: Collection<String>): PhotoCheck = when {
            AGREE.step in steps -> AGREE
            DISAGREE.step in steps -> DISAGREE
            else -> SINGLE
        }

        fun compare(first: Int, second: Int, threshold: Int): PhotoCheck =
            if (first >= threshold && second >= threshold) AGREE else DISAGREE
    }
}

/** Tells a new photo from the same one picked twice, also after resizing or re-saving (a dHash). */
object PhotoPrint {
    fun of(photo: Bitmap): Long {
        val small = Bitmap.createScaledBitmap(photo, 9, 8, true)
        val grey = IntArray(72) { i ->
            val c = small.getPixel(i % 9, i / 9)
            (Color.red(c) * 299 + Color.green(c) * 587 + Color.blue(c) * 114) / 1000
        }
        return fromGrey(grey)
    }

    /** 9x8 grey values, row by row: one bit per neighbour pair, set when the left one is darker. */
    fun fromGrey(px: IntArray): Long {
        require(px.size == 72)
        var bits = 0L
        for (y in 0 until 8) for (x in 0 until 8) {
            bits = (bits shl 1) or (if (px[y * 9 + x] < px[y * 9 + x + 1]) 1L else 0L)
        }
        return bits
    }

    fun same(a: Long?, b: Long?): Boolean =
        a != null && b != null && java.lang.Long.bitCount(a xor b) <= 6
}
