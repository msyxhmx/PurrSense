package dev.twobrain.purrsense.ui

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp
import dev.twobrain.purrsense.data.Analysis
import dev.twobrain.purrsense.data.Brain
import dev.twobrain.purrsense.data.Grimace
import dev.twobrain.purrsense.data.PhotoCheck
import dev.twobrain.purrsense.data.ScoreSum
import dev.twobrain.purrsense.data.TraceStep
import dev.twobrain.purrsense.data.Triage

/**
 * One reading: the cat on its verdict's colour, then a sheet that says what was seen. The TwoBrain
 * trace sits open right under the score (design/web/exports/13-result-phone.png).
 */
@Composable
fun ResultScreen(a: Analysis, state: UiState, vm: MainViewModel) {
    val v = a.verdict
    val shown = remember { Animatable(0f) }
    var face by remember { mutableStateOf(Grimace()) }
    LaunchedEffect(a) {
        shown.animateTo(a.painScore.toFloat(), tween(900))
        face = a.grimace // the drawing takes on the cat's expression after the score
    }
    SheetPage(
        color = v.pastel,
        hero = { state.photo?.let { TopPhoto(it, Modifier.fillMaxSize()) } },
        topBar = { TopBar(state.isSample) { CloseButton(vm::closeScan) } },
        foot = { PrimaryButton("Done") { vm.closeScan() } },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
            Row(verticalAlignment = Alignment.Bottom) {
                Text(a.matchedCat?.name ?: "Unknown cat", style = Type.page, modifier = Modifier.weight(1f).padding(bottom = 8.dp))
                Row(Modifier.semantics { contentDescription = "Pain score ${a.painScore} out of 10" }, verticalAlignment = Alignment.Bottom) {
                    Text("${shown.value.toInt()}", style = Type.score)
                    Text("/10", style = Type.section.copy(color = Tokens.ink3), modifier = Modifier.padding(bottom = 8.dp, start = 4.dp))
                }
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(v.icon, null, tint = v.color)
                Spacer(Modifier.width(8.dp))
                Text(v.title, style = Type.headline.copy(color = v.color))
            }
        }
        TraceCard(a.trace)
        state.triage?.let { TriageCard(it) }
        a.firstScore?.let { one ->
            FactBox(if (a.check == PhotoCheck.AGREE) "Two photos agree" else "Two photos disagree") {
                Fact(Icons.Outlined.Image, "First photo $one/10")
                Fact(Icons.Outlined.FilterNone, "Second photo ${a.painScore}/10")
            }
        }
        FactBox("In this photo") {
            Fact(moodIcon(a.quick.mood), "${a.quick.mood.replaceFirstChar(Char::uppercase)} mood")
            Fact(Icons.Outlined.MedicalServices, "Vets check again at ${a.alertThreshold}")
            a.quick.signs.forEach { Fact(Icons.Outlined.Visibility, it.replaceFirstChar(Char::uppercase), Tokens.sign) }
        }
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(a.careNote, style = Type.lead)
            a.trace.lastOrNull { it.step == "Care note" }?.let { s ->
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    BrainBadge(s.brain)
                    Text(when (s.brain) {
                        Brain.ON_DEVICE -> "Written on this phone"
                        Brain.CLOUD -> "Written in the cloud"
                        Brain.RULES -> "Put together from the scores"
                    }, style = Type.foot)
                }
            }
        }
        if (a.matchedCat == null) QuietButton("Add this cat", icon = Icons.Outlined.Add) { vm.addCatFrom(a) }
        a.deep?.let { DeepCard(it.urgency, it.summary, it.findings) }
        if (state.deepMissed) {
            Row(Modifier.card(color = Tokens.signTint), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.CloudOff, null, tint = Tokens.sign)
                Spacer(Modifier.width(8.dp))
                Text("The Deep Check was not available. If you're worried, call your vet.", style = Type.sub.copy(color = Tokens.sign))
            }
        }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            SectionTitle("The face")
            FaceBox(face, a.grimace, Coat.of(a.matchedCat?.appearance ?: a.quick.appearance),
                ScoreSum.text(a.grimace.total, a.usualTaken, a.painOffset, a.painScore), a.usual)
        }
        Disclaimer()
    }
}

/** The drawn face, the five scores and how they add up. */
@Composable
fun FaceBox(drawn: Grimace, g: Grimace, coat: Coat, sum: String, usual: Grimace? = null) {
    Column(Modifier.card(color = Tokens.surface), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        CatFace(drawn, Modifier.fillMaxWidth().height(176.dp), coat)
        GrimaceUnit.entries.forEach { u -> UnitRow(u, u.score(g), usual?.let { u.score(it) }) }
        HorizontalDivider(color = Tokens.line)
        Text(sum, style = Type.foot.copy(color = Tokens.ink2))
    }
}

/** The five things the Feline Grimace Scale looks at. */
enum class GrimaceUnit(val words: List<String>, val short: List<String>) {
    EARS(listOf("Facing forward", "Slightly apart", "Flat, turned out"), listOf("Forward", "Apart", "Flat")),
    EYES(listOf("Open", "Partly closed", "Squeezed"), listOf("Open", "Partly", "Squeezed")),
    MUZZLE(listOf("Round, relaxed", "A little tense", "Tense, flat"), listOf("Relaxed", "A little", "Tense")),
    WHISKERS(listOf("Loose, curved", "Straighter", "Straight, forward"), listOf("Curved", "Straighter", "Straight")),
    HEAD(listOf("Above the shoulders", "Level with the shoulders", "Below, or tilted"), listOf("Up", "Level", "Low"));

    val title get() = name.lowercase().replaceFirstChar(Char::uppercase)

    fun score(g: Grimace): Int = when (this) {
        EARS -> g.ears; EYES -> g.eyes; MUZZLE -> g.muzzle; WHISKERS -> g.whiskers; HEAD -> g.head
    }.coerceIn(0, 2)

    fun set(g: Grimace, v: Int): Grimace = when (this) {
        EARS -> g.copy(ears = v); EYES -> g.copy(eyes = v); MUZZLE -> g.copy(muzzle = v)
        WHISKERS -> g.copy(whiskers = v); HEAD -> g.copy(head = v)
    }
}

@Composable
fun UnitRow(unit: GrimaceUnit, score: Int, usual: Int? = null) {
    Row(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}, verticalAlignment = Alignment.CenterVertically) {
        Column(Modifier.weight(1f)) {
            Text(unit.title, style = Type.subStrong)
            Text(unit.words[score] + if (usual != null && usual > 0) " (usual: $usual)" else "", style = Type.foot)
        }
        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            repeat(2) { i ->
                Box(Modifier.size(40.dp, 12.dp).clip(CircleShape)
                    .background(if (i < score) (if (score == 2) Tokens.pain else Tokens.accent) else Tokens.skeleton))
            }
        }
        Text("$score", style = Type.headline, modifier = Modifier.padding(start = 12.dp).widthIn(min = 16.dp))
    }
}

@Composable
fun DeepCard(urgency: String, summary: String, findings: List<String>) {
    val urgent = urgency.startsWith("vet")
    Column(Modifier.card(color = if (urgent) Tokens.painTint else Tokens.signTint), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Deep Check", style = Type.sub.copy(color = Tokens.ink2), modifier = Modifier.weight(1f))
            BrainBadge(Brain.CLOUD)
        }
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(if (urgent) Icons.Outlined.MedicalServices else Icons.Outlined.Visibility, null, tint = if (urgent) Tokens.pain else Tokens.sign)
            Spacer(Modifier.width(8.dp))
            Text(urgencyWords(urgency), style = Type.section.copy(color = if (urgent) Tokens.pain else Tokens.sign))
        }
        Text(summary, style = Type.body)
        findings.forEach { f -> Text("•  $f", style = Type.sub.copy(color = Tokens.ink2)) }
    }
}

fun urgencyWords(u: String) = when (u) {
    "vet_urgent" -> "See a vet now"
    "vet_soon" -> "See a vet soon"
    "monitor" -> "Keep watching"
    else -> "No concern"
}

/**
 * Which brain ran each step, and how long it took. Open, with a bar per step and a badge on every
 * row, so the hybrid split is the first thing a reader sees after the score.
 */
@Composable
fun TraceCard(trace: List<TraceStep>) {
    val onPhone = trace.count { it.brain != Brain.CLOUD }
    Column(
        Modifier.fillMaxWidth().clip(RoundedCornerShape(Tokens.cardRadius)).background(Tokens.surface)
            .border(1.5.dp, Tokens.sky, RoundedCornerShape(Tokens.cardRadius)).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text("TwoBrain trace", style = Type.section)
        Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
            trace.forEach { s ->
                Box(Modifier.weight(1f).height(10.dp).clip(CircleShape).background(
                    when (s.brain) { Brain.CLOUD -> Tokens.peach; Brain.ON_DEVICE -> Tokens.calm; Brain.RULES -> Tokens.lineStrong }))
            }
        }
        Text("$onPhone of ${trace.size} steps on this phone", style = Type.headline)
        trace.forEach { TraceRow(it) }
        Text("On-device: Gemini Nano or a model on this phone. Cloud: Gemini through Firebase AI Logic. Fixed rule: plain code, no AI.",
            style = Type.caption)
    }
}

@Composable
fun TraceRow(s: TraceStep) {
    Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        Column(Modifier.weight(1f)) {
            Text(s.step.substringBefore(" ("), style = Type.subStrong)
            s.step.substringAfter(" (", "").removeSuffix(")").takeIf { it.isNotEmpty() }?.let { Text(it, style = Type.caption) }
        }
        BrainBadge(s.brain)
        Text(if (s.millis > 0) formatMs(s.millis) else "", style = Type.foot, modifier = Modifier.widthIn(min = 52.dp))
    }
}

private fun formatMs(ms: Long) = if (ms >= 1000) "%.1f s".format(ms / 1000.0) else "$ms ms"

/** How soon to see a vet, from the owner's answers. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun TriageCard(t: Triage) {
    val urgent = t.level == Triage.Level.NOW || t.level == Triage.Level.TODAY
    val color = if (urgent) Tokens.pain else if (t.level == Triage.Level.WATCH) Tokens.sign else Tokens.ink2
    val bg = if (urgent) Tokens.painTint else if (t.level == Triage.Level.WATCH) Tokens.signTint else Tokens.surface
    Column(Modifier.card(color = bg), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(when (t.level) {
                Triage.Level.NOW -> Icons.Outlined.MedicalServices
                Triage.Level.TODAY -> Icons.Outlined.Phone
                Triage.Level.WATCH -> Icons.Outlined.Visibility
                Triage.Level.OLDER -> Icons.Outlined.History
            }, null, tint = color)
            Spacer(Modifier.width(8.dp))
            Text(t.level.title, style = Type.section.copy(color = color))
        }
        Text(t.level.advice, style = Type.body)
        if (t.reasons.isNotEmpty()) {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                t.reasons.forEach { Fact(it.icon, it.short, color) }
            }
        }
    }
}

