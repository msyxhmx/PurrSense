package dev.twobrain.purrsense.data

import org.junit.Assert.assertEquals
import org.junit.Test

/** What a reading says. One high photo is "not confirmed", never "possible pain". */
class VerdictTest {
    private val t = 4

    @Test fun `a high score needs two photos that agree`() {
        assertEquals(Verdict.PAIN, Verdict.of(5, t, emptyList(), PhotoCheck.AGREE))
        assertEquals(Verdict.UNSURE, Verdict.of(5, t, emptyList(), PhotoCheck.SINGLE))
        assertEquals(Verdict.UNSURE, Verdict.of(5, t, emptyList(), PhotoCheck.DISAGREE))
    }

    @Test fun `low scores are calm, or something to check when signs show`() {
        assertEquals(Verdict.CALM, Verdict.of(1, t, emptyList(), PhotoCheck.SINGLE))
        assertEquals(Verdict.SIGNS, Verdict.of(1, t, listOf("eye discharge"), PhotoCheck.SINGLE))
    }

    @Test fun `two photos that disagree are not confirmed, even when the last is low`() {
        assertEquals(Verdict.UNSURE, Verdict.of(2, t, emptyList(), PhotoCheck.DISAGREE))
    }
}
