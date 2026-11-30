package dev.twobrain.purrsense.data

/**
 * Questions for the owner when a photo looks like a sick cat, and what the answers mean. Plain
 * rules, no model: the same answers always give the same advice. They sort how soon to see a vet,
 * and never name an illness. A vet has not reviewed this list.
 * Port of ios/PurrSense/Data/OwnerCheck.swift.
 */
enum class OwnerQuestion(val short: String, val hint: String? = null) {
    NOW("Now", "No means it's an older photo"),
    BREATHING("Breathing", "Open mouth, fast or noisy"),
    WEAK("Collapsed or hard to wake"),
    PEE("Peeing"),
    EATING("Not eating as usual"),
    EYE("Eye"),
    NOSE("Nose"),
    VOMITING("Vomiting or diarrhoea"),
    QUIET("Hiding, limping or quiet");

    fun text(name: String): String = when (this) {
        NOW -> "Is $name like this now?"
        BREATHING -> "Trouble breathing?"
        WEAK -> "Collapsed, or hard to wake?"
        PEE -> "Straining to pee, or no pee today?"
        EATING -> "Eating as usual?"
        EYE -> "Eye held shut, cloudy or hurt?"
        NOSE -> "Sneezing or a blocked nose?"
        VOMITING -> "Vomiting or diarrhoea today?"
        QUIET -> "Hiding, limping or quieter than usual?"
    }

    /** The answer that means trouble. For [EATING] it is "no". */
    val bad: OwnerAnswer get() = if (this == EATING) OwnerAnswer.NO else OwnerAnswer.YES

    /** Trouble here cannot wait. */
    val urgent: Boolean get() = this == BREATHING || this == WEAK || this == PEE

    /** Only yes or no: an owner knows whether the photo is from now. */
    val answers: List<OwnerAnswer> get() = if (this == NOW) listOf(OwnerAnswer.YES, OwnerAnswer.NO) else OwnerAnswer.entries

    companion object {
        /** The ones worth asking for these signs, most urgent first. */
        fun askedFor(signs: List<String>): List<OwnerQuestion> {
            val text = signs.joinToString(" ").lowercase()
            val list = mutableListOf(NOW, BREATHING, WEAK, PEE, EATING)
            if (listOf("eye", "squint", "tear").any { it in text }) list += EYE
            if (listOf("nasal", "nose", "sneez").any { it in text }) list += NOSE
            return list + listOf(VOMITING, QUIET)
        }
    }
}

enum class OwnerAnswer(val label: String) { YES("Yes"), NO("No"), UNSURE("Not sure") }

data class Triage(val level: Level, val reasons: List<OwnerQuestion>) {
    enum class Level(val title: String, val advice: String) {
        NOW("Go to a vet now", "This can't wait. Call on the way if you can."),
        TODAY("Call your vet today", "Tell them what you saw and show them the photo."),
        WATCH("Keep watching", "Scan again tomorrow. If it's still there, or a kitten stops eating, call your vet."),
        OLDER("Older photo", "Scan again now if you want to know how your cat is today."),
    }

    fun encode(): String = level.name + "|" + reasons.joinToString(",") { it.name }

    companion object {
        /** [confirmedPain]: two photos agreed. */
        fun of(answers: Map<OwnerQuestion, OwnerAnswer>, confirmedPain: Boolean): Triage {
            val bad = OwnerQuestion.entries.filter { it != OwnerQuestion.NOW && answers[it] == it.bad }
            val unsureUrgent = OwnerQuestion.entries.filter { it.urgent && answers[it] == OwnerAnswer.UNSURE }
            return when {
                // Trouble the owner reports always counts, whatever they said about the photo's age.
                bad.any { it.urgent } -> Triage(Level.NOW, bad)
                answers[OwnerQuestion.NOW] == OwnerAnswer.NO && bad.isEmpty() && unsureUrgent.isEmpty() ->
                    Triage(Level.OLDER, emptyList())
                else -> {
                    // Not being sure about an urgent sign is worth a call.
                    val reasons = bad + unsureUrgent
                    Triage(if (confirmedPain || reasons.isNotEmpty()) Level.TODAY else Level.WATCH, reasons)
                }
            }
        }

        fun decode(s: String): Triage? {
            val parts = s.split("|")
            val level = Level.entries.firstOrNull { it.name == parts.getOrNull(0) } ?: return null
            val reasons = parts.getOrNull(1).orEmpty().split(",").mapNotNull { n -> OwnerQuestion.entries.firstOrNull { it.name == n } }
            return Triage(level, reasons)
        }
    }
}
