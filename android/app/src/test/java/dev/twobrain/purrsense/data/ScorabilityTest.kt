package dev.twobrain.purrsense.data

import dev.twobrain.purrsense.ai.ModelJson
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Test

/** A photo of a sleeping, grooming, turned, covered or blurred cat gets no score. */
class ScorabilityTest {
    private val awake = QuickRead(cat = true, faceVisible = true)

    @Test fun `an awake cat facing the camera can be scored`() = assertNull(awake.notScored)

    @Test fun `each reason not to score`() {
        assertEquals(NotScored.FACE_HIDDEN, awake.copy(faceVisible = false).notScored)
        assertEquals(NotScored.ASLEEP, awake.copy(state = "asleep").notScored)
        assertEquals(NotScored.BUSY, awake.copy(state = "grooming").notScored)
        assertEquals(NotScored.BUSY, awake.copy(state = "Eating").notScored)
        assertEquals(NotScored.BLURRED, awake.copy(blurred = true).notScored)
        assertEquals(NotScored.COVERED, awake.copy(covered = true).notScored)
    }

    @Test fun `a hidden face wins over the rest`() {
        assertEquals(NotScored.FACE_HIDDEN, awake.copy(faceVisible = false, state = "asleep", blurred = true).notScored)
    }

    @Test fun `remarks about the photo are not signs about the cat`() {
        val r = awake.copy(signs = listOf("Hand covering part of face", "eye discharge", "behind cage bars", "slight blur"))
        assertEquals(listOf("eye discharge"), r.catSigns)
    }

    @Test fun `the new fields are read from the model's JSON`() {
        val r = ModelJson.decode<QuickRead>(
            """{"cat":true,"face_visible":"yes","state":"asleep","covered":"no","blurred":1,"fgs":{"ears":0}}"""
        )!!
        assertEquals("asleep", r.state)
        assertEquals(false, r.covered)
        assertEquals(true, r.blurred)
        assertEquals(NotScored.ASLEEP, r.notScored)
    }

    @Test fun `old answers without the new fields still read as awake and clear`() {
        val r = ModelJson.decode<QuickRead>("""{"cat":true,"face_visible":true,"fgs":{"ears":1}}""")!!
        assertEquals("awake", r.state)
        assertNull(r.notScored)
    }
}
