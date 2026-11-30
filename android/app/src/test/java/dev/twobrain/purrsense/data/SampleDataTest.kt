package dev.twobrain.purrsense.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** Sample mode mirrors the iOS script, so judges see the same flow on both phones. */
class SampleDataTest {
    private val config = AppConfig()

    @Test fun `scans play back in the iOS order - Oyen, Kopi, Mochi, an unknown cat`() {
        assertEquals(listOf("oyen", "kopi", "mochi", null), Sample.scans.map { it.cat?.id })
        assertEquals("samples/sample-calico.jpg", Sample.scans[3].photo)
    }

    @Test fun `each scripted scan reaches the screen it is there to show`() {
        fun read(s: Sample.Scan) = QuickRead(cat = true, faceVisible = true, fgs = s.grimace, signs = s.signs)
        val (oyen, kopi, mochi, unknown) = Sample.scans
        assertTrue(read(oyen).fgs.painScore(config.painOffset) < config.grimaceThreshold)  // calm
        assertTrue(read(kopi).fgs.painScore(config.painOffset) >= config.grimaceThreshold) // asks for a second photo
        assertTrue(needsDeepCheck(read(mochi), config.grimaceThreshold, config.painOffset)) // signs: Deep Check
        assertEquals(0, read(unknown).fgs.total)
    }

    @Test fun `sample readings make Kopi the cat to worry about`() {
        val kopi = Sample.readings("kopi")
        assertEquals(6, kopi.first().painScore)
        assertEquals(Verdict.PAIN, kopi.first().verdict(4))
        assertEquals(Verdict.CALM, Sample.readings("oyen").first().verdict(4))
        assertEquals(Verdict.SIGNS, Sample.readings("mochi").first().verdict(4))
        assertTrue(Sample.readings("oyen").all { it.brains.size <= Limits.BRAINS })
    }

    @Test fun `readings are dated back from now, newest first`() {
        val now = 1_764_500_000_000L
        val r = Sample.readings("oyen", now)
        assertTrue(r.first().createdAt <= now)
        assertEquals(r, r.sortedByDescending { it.createdAt })
    }
}
