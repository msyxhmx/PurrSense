package dev.twobrain.purrsense.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import dev.twobrain.purrsense.data.Verdict

/**
 * The PurrSense look, from Aqil's iOS design (ios/PurrSense/Design/Theme.swift and the
 * design/web/tokens.json on the web/app branch): a pale page, white cards, one flat pastel per cat,
 * and an orange for the one main action. Green, amber and red are kept for what a reading says.
 */
object Tokens {
    val page = Color(0xFFF6F5F8)
    val paper = Color(0xFFFFFFFF)
    val surface = Color(0xFFF5F4F8)
    val sunk = Color(0xFFEBE9EF)
    val skeleton = Color(0xFFE4E1E8)
    val ink = Color(0xFF1C181C)
    val ink2 = Color(0xFF4E484E)
    val ink3 = Color(0xFF6B656C)
    val line = Color(0xFFE9E6EC)
    val lineStrong = Color(0xFFCFCAD4)
    /** A little deeper than a candy orange, so white words on it pass 4.5:1. */
    val accent = Color(0xFFCA4A17)
    val calm = Color(0xFF2F6B4F)
    val calmTint = Color(0xFFDDEBE2)
    val pain = Color(0xFFA8231C)
    val painTint = Color(0xFFFADEDB)
    val sign = Color(0xFF7A5200)
    val signTint = Color(0xFFFAEBCB)

    val lilac = Color(0xFFD4CCF0)
    val sage = Color(0xFFD2E0CA)
    val peach = Color(0xFFF6DFBE)
    val sky = Color(0xFFC9DEEC)
    val stone = Color(0xFFE5DCD5)
    val pink = Color(0xFFEBB9C3)
    /** One per cat, in the order the cats were added, so a cat keeps its colour everywhere. */
    val pastels = listOf(lilac, sage, peach, sky, stone, pink)

    val chipRadius = 8.dp
    val tileRadius = 12.dp
    val cardRadius = 20.dp
    val heroRadius = 24.dp
    val sheetRadius = 32.dp
    val control = 56.dp
    val touch = 44.dp
    val roundIcon = 48.dp
}

val Verdict.color: Color get() = when (this) {
    Verdict.CALM -> Tokens.calm
    Verdict.SIGNS, Verdict.UNSURE -> Tokens.sign
    Verdict.PAIN -> Tokens.pain
}
val Verdict.tint: Color get() = when (this) {
    Verdict.CALM -> Tokens.calmTint
    Verdict.SIGNS, Verdict.UNSURE -> Tokens.signTint
    Verdict.PAIN -> Tokens.painTint
}
/** The flat colour behind a result. */
val Verdict.pastel: Color get() = when (this) {
    Verdict.CALM -> Tokens.sage
    Verdict.SIGNS, Verdict.UNSURE -> Tokens.peach
    Verdict.PAIN -> Tokens.pink
}

/** Type scale from the design README: Page 28, Section 20, Banner 22, Lead 20, Body 17, Sub 15, Foot 13. */
object Type {
    val page = TextStyle(fontSize = 28.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.6).sp, color = Tokens.ink)
    val section = TextStyle(fontSize = 20.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.4).sp, color = Tokens.ink)
    val banner = TextStyle(fontSize = 22.sp, fontWeight = FontWeight.SemiBold, lineHeight = 28.sp, color = Tokens.ink)
    val lead = TextStyle(fontSize = 20.sp, lineHeight = 26.sp, color = Tokens.ink)
    val headline = TextStyle(fontSize = 17.sp, fontWeight = FontWeight.SemiBold, color = Tokens.ink)
    val body = TextStyle(fontSize = 17.sp, lineHeight = 22.sp, color = Tokens.ink)
    val sub = TextStyle(fontSize = 15.sp, lineHeight = 20.sp, color = Tokens.ink)
    val subStrong = sub.copy(fontWeight = FontWeight.SemiBold)
    val foot = TextStyle(fontSize = 13.sp, lineHeight = 18.sp, color = Tokens.ink3)
    val footStrong = foot.copy(fontWeight = FontWeight.SemiBold)
    val caption = TextStyle(fontSize = 12.sp, color = Tokens.ink3)
    val score = TextStyle(fontSize = 48.sp, fontWeight = FontWeight.Bold, color = Tokens.ink)
}

@Composable
fun PurrSenseTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = lightColorScheme(
            primary = Tokens.accent, onPrimary = Color.White,
            background = Tokens.page, surface = Tokens.paper, onSurface = Tokens.ink, onBackground = Tokens.ink,
            surfaceVariant = Tokens.surface, outline = Tokens.line, error = Tokens.pain,
            surfaceContainerHigh = Tokens.paper, surfaceContainerLow = Tokens.page,
        ),
        typography = Typography(bodyLarge = Type.body, bodyMedium = Type.sub, titleLarge = Type.section),
        content = content,
    )
}
