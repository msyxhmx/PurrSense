package dev.twobrain.purrsense.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** Two photos must both reach the threshold before anything is called pain. */
class PhotoCheckTest {

    @Test fun `both photos at the threshold agree`() {
        assertEquals(PhotoCheck.AGREE, PhotoCheck.compare(first = 4, second = 4, threshold = 4))
        assertEquals(PhotoCheck.AGREE, PhotoCheck.compare(first = 6, second = 5, threshold = 4))
    }

    @Test fun `one photo below the threshold disagrees`() {
        assertEquals(PhotoCheck.DISAGREE, PhotoCheck.compare(first = 4, second = 2, threshold = 4))
        assertEquals(PhotoCheck.DISAGREE, PhotoCheck.compare(first = 3, second = 5, threshold = 4))
    }

    @Test fun `the outcome is read back from the saved steps`() {
        assertEquals(PhotoCheck.AGREE, PhotoCheck.fromSteps(listOf("See (mood + grimace)", "Two photos agree")))
        assertEquals(PhotoCheck.DISAGREE, PhotoCheck.fromSteps(listOf("Two photos disagree")))
        assertEquals(PhotoCheck.SINGLE, PhotoCheck.fromSteps(listOf("Care note")))
        assertEquals(null, PhotoCheck.SINGLE.step)
    }

    @Test fun `the same photo gives the same print, a different one does not`() {
        val a = IntArray(72) { (it * 37) % 255 }
        val b = a.copyOf().also { it[0] = 254; it[10] = 0 } // a re-save changes a pixel or two
        val c = IntArray(72) { 255 - a[it] }
        assertTrue(PhotoPrint.same(PhotoPrint.fromGrey(a), PhotoPrint.fromGrey(b)))
        assertFalse(PhotoPrint.same(PhotoPrint.fromGrey(a), PhotoPrint.fromGrey(c)))
        assertFalse(PhotoPrint.same(null, PhotoPrint.fromGrey(a)))
    }
}
