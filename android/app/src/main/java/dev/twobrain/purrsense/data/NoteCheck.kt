package dev.twobrain.purrsense.data

/**
 * The small on-device model writes letters, invents illnesses and once took a cat called Latte for
 * a coffee. A note is shown only if it passes these checks; otherwise one is put together from the
 * facts. Port of ios/PurrSense/Data/NoteCheck.swift.
 */
object NoteCheck {
    private val LETTER = listOf(
        "dear ", "hi ", "hello", "hey ", "best,", "best regards", "regards", "sincerely", "take care!",
        "warmly", "thank you", "i hope", "i wanted", "i'm ", "i am ", "i've ", "i noticed", "i recommend", "subject:",
    )
    private val WRONG = listOf(
        "coffee", "drink", "beans", "recipe", "café", "cafe", "barista", "delivery", "service", "dog", "puppy",
        "infection", "conjunctivitis", "disease", "arthritis", "fever", "virus", "flu", "allerg", "injur", "diagnos",
        "is an animal", "is a cat", "here is", "unwell", "distress", "not feeling", "symptom", "suffer", "vet", "discharge",
        "health", "curio", "focus", "alertness", "attentive",
        "antibiotic", "medicat", "painkiller", "drops", "dose", "grimace", "/10", "json",
    )
    private val SEXED = listOf(" he ", " she ", " his ", " her ", " him ", " hers ", " its ", " it ", " he's ", " she's ")
    const val ANY_CAT = "your cat"

    fun ok(note: String, name: String): Boolean {
        val t = " " + note.lowercase().replace("\n", " ") + " "
        if (note.length !in 20..200 || '\n' in note || '[' in note || '{' in note || '*' in note) return false
        if (name != ANY_CAT && !t.contains(name.lowercase())) return false
        // A cat may be called Coffee, or Virus: its own name never counts against it.
        val rest = if (name == ANY_CAT) t else t.replace(name.lowercase(), "the cat")
        return LETTER.none { rest.contains(" $it") } && WRONG.none { rest.contains(it) } && SEXED.none { rest.contains(it) }
    }

    /** What to do is never left to the model. */
    fun closing(high: Boolean, signs: List<String>): String {
        val seen = signs.joinToString(", ") { it.lowercase() }
        if (seen.isEmpty()) return if (high) " Call your vet if it stays that way." else ""
        return " The photo also shows $seen. Call your vet if it stays."
    }

    fun plain(name: String, high: Boolean, signs: List<String>): String {
        val who = if (name == ANY_CAT) "Your cat" else name
        val face = if (high) "$who's face looks tense in this photo." else "$who's face shows no strong pain signs in this photo."
        return face + closing(high, signs)
    }

    /** From the lines given to the model: "Thu 26 Nov: mood neutral, pain 3/10". */
    fun trend(name: String, lines: List<String>): String {
        val re = Regex("""pain (\d+)/10""")
        val scores = lines.mapNotNull { re.find(it)?.groupValues?.get(1)?.toIntOrNull() }
        val last = scores.firstOrNull() ?: return "No scores yet."
        val low = scores.min()
        val high = scores.max()
        if (low == high) {
            return "$name's last ${if (scores.size == 1) "score was" else "${scores.size} scores were all"} $last out of 10."
        }
        return "$name's last ${scores.size} scores were between $low and $high out of 10. The newest is $last."
    }

    /** The note to show for a saved reading: only the ones written since these checks are kept as they are. */
    fun show(r: Reading, name: String, threshold: Int): String {
        val high = r.painScore >= threshold
        val end = closing(high, r.signs)
        if (r.careNote.endsWith(end) && ok(r.careNote.dropLast(end.length), name)) return r.careNote
        return plain(name, high, r.signs)
    }
}

/** How the pain score was reached, in one line: "Face 5 − 2 usual face = 3". */
object ScoreSum {
    fun text(face: Int, usual: Int, margin: Int, score: Int): String {
        var s = "Face $face"
        if (usual > 0) s += " − $usual usual face"
        if (margin > 0) s += " + $margin safety margin"
        if (usual == 0 && margin == 0) return "$s/10."
        s += " = $score."
        if (margin > 0) s += " AI tends to score cat pain too low."
        return s
    }
}
