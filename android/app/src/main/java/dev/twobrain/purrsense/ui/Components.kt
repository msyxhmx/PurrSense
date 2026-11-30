package dev.twobrain.purrsense.ui

import android.graphics.Bitmap
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.Rule
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.twobrain.purrsense.R
import dev.twobrain.purrsense.data.Brain
import dev.twobrain.purrsense.data.Verdict

fun Modifier.card(padding: Dp = 16.dp, color: Color = Tokens.paper) =
    fillMaxWidth().clip(RoundedCornerShape(Tokens.cardRadius)).background(color).padding(padding)

/** The one main action on a screen: a full orange capsule. */
@Composable
fun PrimaryButton(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, icon: ImageVector? = null, onClick: () -> Unit) {
    Button(
        onClick = onClick, enabled = enabled,
        modifier = modifier.fillMaxWidth().heightIn(min = Tokens.control),
        colors = ButtonDefaults.buttonColors(containerColor = Tokens.accent, disabledContainerColor = Tokens.lineStrong,
            contentColor = Color.White, disabledContentColor = Color.White),
    ) {
        icon?.let { Icon(it, null); Spacer(Modifier.width(8.dp)) }
        Text(text, style = Type.headline.copy(color = Color.White))
    }
}

@Composable
fun QuietButton(text: String, modifier: Modifier = Modifier, enabled: Boolean = true, icon: ImageVector? = null, onClick: () -> Unit) {
    OutlinedButton(
        onClick = onClick, enabled = enabled,
        modifier = modifier.fillMaxWidth().heightIn(min = Tokens.control),
        border = BorderStroke(1.dp, Tokens.line),
        colors = ButtonDefaults.outlinedButtonColors(containerColor = Tokens.paper, contentColor = Tokens.ink),
    ) {
        icon?.let { Icon(it, null, tint = Tokens.ink); Spacer(Modifier.width(8.dp)) }
        Text(text, style = Type.headline)
    }
}

/** A round white button, at the top of a page. */
@Composable
fun RoundIcon(icon: ImageVector, label: String, dot: Boolean = false, onClick: () -> Unit) {
    Box(
        Modifier.size(Tokens.roundIcon).clip(CircleShape).background(Tokens.paper).clickable(onClickLabel = label, onClick = onClick),
        contentAlignment = Alignment.Center,
    ) {
        Icon(icon, label, tint = Tokens.ink)
        if (dot) Box(Modifier.align(Alignment.TopEnd).padding(8.dp).size(10.dp).clip(CircleShape).background(Tokens.pain))
    }
}

/** The small black capsule on a banner. */
@Composable
fun BlackPill(label: String) {
    Box(Modifier.heightIn(min = Tokens.touch).clip(CircleShape).background(Tokens.ink).padding(horizontal = 20.dp),
        contentAlignment = Alignment.Center) {
        Text(label, style = Type.subStrong.copy(color = Color.White))
    }
}

@Composable
fun Chip(label: String, on: Boolean, ground: Color = Tokens.paper, onClick: () -> Unit) {
    Box(
        Modifier.heightIn(min = Tokens.touch).clip(CircleShape).background(if (on) Tokens.ink else ground)
            .clickable(onClick = onClick).padding(horizontal = 20.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(label, style = Type.sub.copy(color = if (on) Color.White else Tokens.ink))
    }
}

/** A small fact: an icon and a word or two in a white capsule. */
@Composable
fun Fact(icon: ImageVector, text: String, color: Color = Tokens.ink, outlined: Boolean = false) {
    Row(
        Modifier.clip(CircleShape).background(Tokens.paper)
            .then(if (outlined) Modifier.border(1.dp, Tokens.line, CircleShape) else Modifier)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icon, null, tint = color, modifier = Modifier.size(18.dp))
        Spacer(Modifier.width(8.dp))
        Text(text, style = Type.sub)
    }
}

/** The grey box of facts on a sheet. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun FactBox(title: String, content: @Composable () -> Unit) {
    Column(Modifier.card(color = Tokens.surface), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(title, style = Type.sub.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Medium))
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) { content() }
    }
}

@Composable
fun SectionTitle(title: String, trailing: @Composable () -> Unit = {}) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        Text(title, style = Type.section, modifier = Modifier.weight(1f))
        trailing()
    }
}

@Composable
fun PageTitle(title: String, trailing: @Composable () -> Unit = {}) {
    Row(Modifier.fillMaxWidth().heightIn(min = 44.dp), verticalAlignment = Alignment.CenterVertically) {
        Text(title, style = Type.page, modifier = Modifier.weight(1f))
        trailing()
    }
}

/** The verdict as a small tag: icon, word and colour together, never colour alone. */
@Composable
fun VerdictTag(v: Verdict) {
    Row(Modifier.clip(CircleShape).background(v.tint).padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically) {
        Icon(v.icon, null, tint = v.color, modifier = Modifier.size(16.dp))
        Spacer(Modifier.width(6.dp))
        Text(v.short, style = Type.footStrong.copy(color = v.color))
    }
}

val Verdict.icon: ImageVector get() = when (this) {
    Verdict.CALM -> Icons.Outlined.Check
    Verdict.SIGNS -> Icons.Outlined.Visibility
    Verdict.UNSURE -> Icons.Outlined.HelpOutline
    Verdict.PAIN -> Icons.Outlined.WarningAmber
}

fun moodIcon(mood: String): ImageVector = when (mood) {
    "positive" -> Icons.Outlined.SentimentSatisfied
    "negative" -> Icons.Outlined.Thunderstorm
    else -> Icons.Outlined.RemoveCircleOutline
}

/** Where a step ran, as a badge: On-device (green), Cloud (peach), Fixed rule (grey). */
@Composable
fun BrainBadge(brain: Brain, dim: Boolean = false) {
    val (label, icon, fg, bg) = when (brain) {
        Brain.ON_DEVICE -> Quad("On-device", Icons.Outlined.PhoneAndroid, Tokens.calm, Tokens.calmTint)
        Brain.CLOUD -> Quad("Cloud", Icons.Outlined.Cloud, Tokens.accent, Tokens.peach)
        Brain.RULES -> Quad("Fixed rule", Icons.AutoMirrored.Outlined.Rule, Tokens.ink2, Tokens.sunk)
    }
    Row(Modifier.alpha(if (dim) 0.5f else 1f).clip(CircleShape).background(bg).padding(horizontal = 10.dp, vertical = 5.dp),
        verticalAlignment = Alignment.CenterVertically) {
        Icon(icon, null, tint = fg, modifier = Modifier.size(14.dp))
        Spacer(Modifier.width(5.dp))
        Text(label, style = Type.footStrong.copy(color = if (brain == Brain.CLOUD) Tokens.ink else fg))
    }
}

private data class Quad<A, B, C, D>(val a: A, val b: B, val c: C, val d: D)

/** Said wherever made-up data is on screen (iOS `SampleNote`). */
@Composable
fun SampleNote() {
    Box(Modifier.clip(CircleShape).background(Tokens.signTint).padding(horizontal = 12.dp, vertical = 8.dp)) {
        Text("Sample data", style = Type.footStrong.copy(color = Tokens.sign), maxLines = 1)
    }
}

/** The round button at the top of a page, with the sample label on the right when it applies. */
@Composable
fun TopBar(sample: Boolean, button: @Composable () -> Unit) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
        button()
        Spacer(Modifier.weight(1f))
        if (sample) SampleNote()
    }
}

@Composable
fun Disclaimer() {
    Text("A screening aid, not a diagnosis. If you're worried, call your vet.",
        style = Type.foot, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
}

/** A soft block where content will be, gently pulsing (no spinners). */
@Composable
fun Skeleton(modifier: Modifier = Modifier, height: Dp = 16.dp, radius: Dp = Tokens.chipRadius) {
    val t = rememberInfiniteTransition(label = "skeleton")
    val a by t.animateFloat(1f, 0.4f, infiniteRepeatable(tween(850), RepeatMode.Reverse), label = "pulse")
    Box(modifier.height(height).alpha(a).clip(RoundedCornerShape(radius)).background(Tokens.skeleton))
}

@Composable
fun Mascot(modifier: Modifier = Modifier) {
    Image(painterResource(R.drawable.mascot_laila), null, modifier, contentScale = ContentScale.Fit)
}

/** A photo that keeps its top, where the face is. */
@Composable
fun TopPhoto(photo: Bitmap, modifier: Modifier = Modifier) {
    Image(photo.asImageBitmap(), null, modifier, contentScale = ContentScale.Crop, alignment = Alignment.TopCenter)
}

/**
 * A page with a full colour top and a white sheet drawn up over it (iOS `SheetPage`). [foot] sits
 * under the scrolling sheet, like iOS `FootButton`.
 */
@Composable
fun SheetPage(
    color: Color,
    heroHeight: Dp = 340.dp,
    hero: @Composable BoxScope.() -> Unit,
    foot: (@Composable () -> Unit)? = null,
    topBar: (@Composable BoxScope.() -> Unit)? = null,
    sheet: @Composable ColumnScope.() -> Unit,
) {
    val scroll = rememberScrollState()
    val heroPx = with(androidx.compose.ui.platform.LocalDensity.current) { (heroHeight - Tokens.sheetRadius - 72.dp).toPx() }
    Box(Modifier.fillMaxSize().background(Tokens.paper)) {
        Column(Modifier.fillMaxSize()) {
            Column(Modifier.weight(1f).verticalScroll(scroll)) {
                Box(Modifier.fillMaxWidth().height(heroHeight).background(color), content = hero)
                Column(
                    Modifier.offset(y = -Tokens.sheetRadius).fillMaxWidth()
                        .clip(RoundedCornerShape(topStart = Tokens.sheetRadius, topEnd = Tokens.sheetRadius))
                        .background(Tokens.paper).padding(start = 20.dp, end = 20.dp, top = 28.dp, bottom = 8.dp),
                    verticalArrangement = Arrangement.spacedBy(24.dp),
                    content = sheet,
                )
            }
            foot?.let { Box(Modifier.fillMaxWidth().background(Tokens.paper).navigationBarsPadding().padding(horizontal = 20.dp, vertical = 12.dp)) { it() } }
        }
        // Once the sheet reaches the top, the status bar gets a white ground so text never runs under the clock.
        if (scroll.value > heroPx) Box(Modifier.fillMaxWidth().background(Tokens.paper).statusBarsPadding())
        topBar?.let { Box(Modifier.fillMaxWidth().statusBarsPadding().padding(16.dp), content = it) }
    }
}
