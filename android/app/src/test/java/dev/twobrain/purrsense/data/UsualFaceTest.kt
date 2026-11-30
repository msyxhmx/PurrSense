package dev.twobrain.purrsense.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** Only what goes beyond the cat's usual face counts. */
class UsualFaceTest {

    @Test fun `each score less the usual one, never below zero`() {
        val seen = Grimace(ears = 2, eyes = 1, muzzle = 1, whiskers = 0, head = 1)
        val usual = Grimace(ears = 1, eyes = 2)
        assertEquals(Grimace(ears = 1, eyes = 0, muzzle = 1, whiskers = 0, head = 1), seen.beyond(usual))
        assertEquals(seen, seen.beyond(null))
    }

    @Test fun `the analysis counts what is beyond the usual face`() {
        val a = Analysis(
            quick = QuickRead(cat = true, faceVisible = true, fgs = Grimace(ears = 2, eyes = 1, muzzle = 1, whiskers = 1)),
            matchedCat = null, careNote = "", deep = null, trace = emptyList(),
            alertThreshold = 4, painOffset = 0, usual = Grimace(ears = 1),
        )
        assertEquals(5, a.grimace.total)
        assertEquals(1, a.usualTaken)
        assertEquals(4, a.painScore) // "Face 5 − 1 usual face = 4"
    }

    @Test fun `the step saves and reads back what was taken off`() {
        assertEquals("Usual face -2", UsualFace.step(2))
        assertNull(UsualFace.step(0))
        assertEquals(2, UsualFace.taken(listOf("Care note", "Usual face -2")))
        assertEquals(0, UsualFace.taken(listOf("Care note")))
    }

    @Test fun `score sum explains the number`() {
        assertEquals("Face 5 − 1 usual face = 4.", ScoreSum.text(face = 5, usual = 1, margin = 0, score = 4))
        assertEquals("Face 3/10.", ScoreSum.text(face = 3, usual = 0, margin = 0, score = 3))
        assertEquals("Face 2 + 2 safety margin = 4. AI tends to score cat pain too low.", ScoreSum.text(2, 0, 2, 4))
    }
}
