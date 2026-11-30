package dev.twobrain.purrsense.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/** The small model's notes are shown only when they pass; otherwise the facts are used. */
class NoteCheckTest {

    @Test fun `a plain sentence about the face passes`() {
        assertTrue(NoteCheck.ok("Kopi's ears are slightly apart and the face looks calm.", "Kopi"))
        assertTrue(NoteCheck.ok("Your cat's eyes look partly closed in this photo.", NoteCheck.ANY_CAT))
    }

    @Test fun `letters, illnesses, pronouns and advice are refused`() {
        assertFalse(NoteCheck.ok("Dear owner, Kopi looks relaxed today in the photo.", "Kopi"))
        assertFalse(NoteCheck.ok("Kopi may have an eye infection, see a vet.", "Kopi"))
        assertFalse(NoteCheck.ok("Kopi looks calm and she is resting well today.", "Kopi"))
        assertFalse(NoteCheck.ok("Latte is a lovely coffee with a relaxed face.", "Latte"))
    }

    @Test fun `the note must name the cat and stay short, on one line`() {
        assertFalse(NoteCheck.ok("The cat's face looks calm and relaxed today.", "Kopi"))
        assertFalse(NoteCheck.ok("Kopi ok.", "Kopi"))
        assertFalse(NoteCheck.ok("Kopi looks calm.\nKopi is resting quietly here.", "Kopi"))
        assertFalse(NoteCheck.ok("Kopi looks " + "very ".repeat(50) + "calm.", "Kopi"))
    }

    @Test fun `a cat called Coffee is not refused for its name`() {
        assertTrue(NoteCheck.ok("Coffee's face looks relaxed and the ears face forward.", "Coffee"))
    }

    @Test fun `the closing and the plain note come from the facts`() {
        assertEquals("", NoteCheck.closing(high = false, signs = emptyList()))
        assertEquals(" Call your vet if it stays that way.", NoteCheck.closing(high = true, signs = emptyList()))
        assertEquals(" The photo also shows squinting. Call your vet if it stays.", NoteCheck.closing(false, listOf("Squinting")))
        assertEquals("Kopi's face looks tense in this photo. Call your vet if it stays that way.", NoteCheck.plain("Kopi", true, emptyList()))
        assertEquals("Your cat's face shows no strong pain signs in this photo.", NoteCheck.plain(NoteCheck.ANY_CAT, false, emptyList()))
    }

    @Test fun `the trend is put together from the scores`() {
        val lines = listOf("Mon 30 Nov: mood neutral, pain 4/10", "Sun 29 Nov: mood positive, pain 1/10", "Sat 28 Nov: mood neutral, pain 2/10")
        assertEquals("Kopi's last 3 scores were between 1 and 4 out of 10. The newest is 4.", NoteCheck.trend("Kopi", lines))
        assertEquals("Kopi's last score was 2 out of 10.", NoteCheck.trend("Kopi", listOf("Sat 28 Nov: mood neutral, pain 2/10")))
        assertEquals("No scores yet.", NoteCheck.trend("Kopi", emptyList()))
    }

    @Test fun `a saved note is shown as it is only when it passes`() {
        val good = Reading(painScore = 1, careNote = "Kopi's face looks relaxed and the ears face forward.")
        assertEquals(good.careNote, NoteCheck.show(good, "Kopi", 4))
        val old = Reading(painScore = 5, careNote = "Kopi seems uncomfortable. I recommend a vet visit.")
        assertEquals("Kopi's face looks tense in this photo. Call your vet if it stays that way.", NoteCheck.show(old, "Kopi", 4))
    }
}
