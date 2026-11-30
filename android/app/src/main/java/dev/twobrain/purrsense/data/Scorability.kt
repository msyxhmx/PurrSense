package dev.twobrain.purrsense.data

/**
 * Why a photo gets no pain score. The Feline Grimace Scale is only for an awake cat that faces the
 * camera and is not grooming, eating or vocalising (felinegrimacescale.com; Evangelista et al. 2019),
 * and a part that can't be seen is "not possible to score". A number here would be made up.
 * Port of ios/PurrSense/Data/Scorability.swift.
 */
enum class NotScored(val title: String, val advice: String) {
    FACE_HIDDEN("Face not visible", "Take one from the front, with both eyes in view."),
    TURNED("Face turned or tilted", "Take one from the front, with both eyes in view."),
    // A cat in pain can lie with its eyes shut, so this never says the cat is fine.
    ASLEEP("Looks asleep", "Scan again when your cat wakes up. If your cat is hard to wake or not itself, call your vet."),
    BUSY("Grooming or eating", "Wait until your cat has finished."),
    COVERED("Face partly covered", "Take one with nothing in front of the face."),
    BLURRED("Too blurred", "Wait until your cat is still, in good light."),
}

/** The signs without remarks about the photo itself ("hand covering part of face"). */
val QuickRead.catSigns: List<String>
    get() = signs.filter { s -> listOf("hand", "cover", "cage", "bars", "blur").none { s.lowercase().contains(it) } }

/** What the model says it saw. Code decides, not the model. */
val QuickRead.notScored: NotScored?
    get() {
        if (!faceVisible) return NotScored.FACE_HIDDEN
        when (state.lowercase()) {
            "asleep" -> return NotScored.ASLEEP
            "grooming", "eating" -> return NotScored.BUSY
        }
        if (blurred) return NotScored.BLURRED
        if (covered) return NotScored.COVERED
        return null
    }
