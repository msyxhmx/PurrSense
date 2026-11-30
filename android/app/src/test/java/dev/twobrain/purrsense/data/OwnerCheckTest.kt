package dev.twobrain.purrsense.data

import dev.twobrain.purrsense.data.OwnerAnswer.NO
import dev.twobrain.purrsense.data.OwnerAnswer.UNSURE
import dev.twobrain.purrsense.data.OwnerAnswer.YES
import dev.twobrain.purrsense.data.OwnerQuestion.*
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

/** The owner's answers sort how soon to see a vet. Plain rules: same answers, same advice. */
class OwnerCheckTest {
    private val calm = mapOf(NOW to YES, BREATHING to NO, WEAK to NO, PEE to NO, EATING to YES, VOMITING to NO, QUIET to NO)

    @Test fun `eye and nose questions are asked only for those signs`() {
        assertEquals(listOf(NOW, BREATHING, WEAK, PEE, EATING, VOMITING, QUIET), OwnerQuestion.askedFor(emptyList()))
        assertTrue(EYE in OwnerQuestion.askedFor(listOf("Squinting")))
        assertTrue(NOSE in OwnerQuestion.askedFor(listOf("nasal discharge")))
    }

    @Test fun `an urgent sign means go now, whatever else was said`() {
        val t = Triage.of(calm + (BREATHING to YES) + (NOW to NO), confirmedPain = false)
        assertEquals(Triage.Level.NOW, t.level)
        assertEquals(listOf(BREATHING), t.reasons)
    }

    @Test fun `not eating means call today`() {
        val t = Triage.of(calm + (EATING to NO), confirmedPain = false)
        assertEquals(Triage.Level.TODAY, t.level)
        assertEquals(listOf(EATING), t.reasons)
    }

    @Test fun `not sure about an urgent sign is worth a call`() {
        val t = Triage.of(calm + (PEE to UNSURE), confirmedPain = false)
        assertEquals(Triage.Level.TODAY, t.level)
        assertEquals(listOf(PEE), t.reasons)
    }

    @Test fun `confirmed pain with nothing else means call today, otherwise keep watching`() {
        assertEquals(Triage.Level.TODAY, Triage.of(calm, confirmedPain = true).level)
        assertEquals(Triage.Level.WATCH, Triage.of(calm, confirmedPain = false).level)
    }

    @Test fun `an older photo with nothing wrong now`() {
        assertEquals(Triage.Level.OLDER, Triage.of(mapOf(NOW to NO), confirmedPain = true).level)
    }

    @Test fun `eating's bad answer is no`() {
        assertEquals(NO, EATING.bad)
        assertEquals(YES, QUIET.bad)
        assertEquals(listOf(YES, NO), NOW.answers)
    }

    @Test fun `a triage survives being stored`() {
        val t = Triage(Triage.Level.TODAY, listOf(EYE, EATING))
        assertEquals(t, Triage.decode(t.encode()))
        assertEquals(Triage(Triage.Level.WATCH, emptyList()), Triage.decode(Triage(Triage.Level.WATCH, emptyList()).encode()))
    }
}
