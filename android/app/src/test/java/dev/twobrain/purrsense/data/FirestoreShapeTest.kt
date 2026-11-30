package dev.twobrain.purrsense.data

import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Every write checked against firebase/firestore.rules: exact keys, whole-number scores 0-10,
 * grimace units 0-2, `brains` at most 10 entries, `createdAt` in milliseconds, size limits.
 */
class FirestoreShapeTest {
    private val now = 1_764_500_000_000L // 30 Nov 2025 in ms

    private fun analysis(
        fgs: Grimace = Grimace(1, 1, 0, 0, 0),
        trace: List<TraceStep> = listOf(TraceStep("See (mood + grimace)", Brain.CLOUD, 900)),
        deep: DeepCheck? = null,
        signs: List<String> = emptyList(),
        note: String = "Kopi's face looks relaxed.",
    ) = Analysis(
        quick = QuickRead(cat = true, faceVisible = true, mood = "neutral", moodConfidence = 0.8, fgs = fgs, signs = signs),
        matchedCat = null, careNote = note, deep = deep, trace = trace, alertThreshold = 4, painOffset = 0,
    )

    private val required = setOf("mood", "moodConfidence", "grimaceTotal", "painScore", "grimace", "signs", "careNote", "brains", "createdAt")
    private val allowed = required + setOf("deepUrgency", "deepSummary")

    @Test fun `a reading has exactly the keys the rules allow`() {
        val d = Docs.reading(analysis(), now)
        assertTrue(d.keys.containsAll(required))
        assertTrue(allowed.containsAll(d.keys))
        assertNull(d["deepUrgency"]) // explicit null is allowed by the rules
    }

    @Test fun `scores are whole numbers in range and createdAt is milliseconds`() {
        val d = Docs.reading(analysis(fgs = Grimace(ears = 7, eyes = -1, muzzle = 2, whiskers = 2, head = 2)), now)
        assertTrue(d["grimaceTotal"] is Int)
        assertTrue(d["painScore"] is Int)
        assertEquals(8, d["grimaceTotal"])
        @Suppress("UNCHECKED_CAST")
        val g = d["grimace"] as Map<String, Int>
        assertEquals(setOf("ears", "eyes", "muzzle", "whiskers", "head"), g.keys)
        assertTrue(g.values.all { it in 0..2 })
        assertEquals(2, g["ears"]); assertEquals(0, g["eyes"])
        assertEquals(now, d["createdAt"])
        assertTrue(d["createdAt"] is Long)
    }

    @Test fun `brains never has more than 10 entries and keeps the meaningful rule steps`() {
        val trace = (1..12).map { TraceStep("Step $it", Brain.CLOUD, 10) } +
            TraceStep("Usual face -1", Brain.RULES, 0) + TraceStep("Two photos agree", Brain.RULES, 0)
        val b = Docs.brains(trace)
        assertEquals(10, b.size)
        assertEquals("RULES", b["Usual face -1"])
        assertEquals("RULES", b["Two photos agree"])
        assertEquals(PhotoCheck.AGREE, PhotoCheck.fromSteps(b.keys))
        assertEquals(1, UsualFace.taken(b.keys))
    }

    @Test fun `the longest real scan stays under 10 brains`() {
        val trace = listOf("See (mood + grimace)", "See (cloud retry)", "Photo embedding", "Who (photo match 0.91)", "Care note",
            "Escalate? pain 4 ≥ 4 or signs", "Deep Check", "Usual face -1", "Two photos agree").map { TraceStep(it, Brain.CLOUD, 1) }
        assertEquals(9, Docs.brains(trace).size)
    }

    @Test fun `long text is cut to the rule limits`() {
        val d = Docs.reading(analysis(signs = List(30) { "sign $it" }, note = "x".repeat(3000),
            deep = DeepCheck(urgency = "vet_urgent_extra_long_value", summary = "y".repeat(2500))), now)
        assertEquals(20, (d["signs"] as List<*>).size)
        assertEquals(2000, (d["careNote"] as String).length)
        assertEquals(2000, (d["deepSummary"] as String).length)
        assertTrue((d["deepUrgency"] as String).length <= 20)
    }

    @Test fun `a cat has exactly name, appearance, embedding and createdAt, within limits`() {
        val d = Docs.cat("N".repeat(80), "A".repeat(600), List(3000) { 0.1f }, now)
        assertEquals(setOf("name", "appearance", "embedding", "createdAt"), d.keys)
        assertEquals(50, (d["name"] as String).length)
        assertEquals(500, (d["appearance"] as String).length)
        assertEquals(2048, (d["embedding"] as List<*>).size)
        assertTrue((d["embedding"] as List<*>).all { it is Double })
        assertEquals(now, d["createdAt"])
    }

    @Test fun `default pain offset is 0, as in Remote Config`() {
        assertEquals(0, AppConfig().painOffset)
        assertEquals(4, AppConfig().grimaceThreshold)
    }
}
