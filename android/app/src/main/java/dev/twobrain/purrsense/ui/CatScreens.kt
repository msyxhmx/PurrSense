package dev.twobrain.purrsense.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.unit.dp
import dev.twobrain.purrsense.data.Cat
import dev.twobrain.purrsense.data.Grimace
import dev.twobrain.purrsense.data.Limits
import dev.twobrain.purrsense.data.NoteCheck
import dev.twobrain.purrsense.data.Reading
import dev.twobrain.purrsense.data.ScoreSum
import dev.twobrain.purrsense.data.Verdict

@Composable
fun BackButton(onClick: () -> Unit) = RoundIcon(Icons.AutoMirrored.Outlined.ArrowBack, "Back", onClick = onClick)

/** One cat: it stands on its own colour, with how it has been on the sheet below. */
@Composable
fun CatDetailScreen(catId: String, state: UiState, vm: MainViewModel) {
    val cat = state.cat(catId) ?: return
    val list = state.scored(catId)
    val every = state.readings[catId].orEmpty()
    val color = Tokens.pastels[state.colorIndex(cat) % Tokens.pastels.size]
    LaunchedEffect(list.firstOrNull()?.id) { vm.loadTrend(cat) }
    SheetPage(
        color = color,
        heroHeight = 320.dp,
        hero = { CatPanel(cat, color, vm, state.worried(cat), Modifier.fillMaxSize().padding(bottom = Tokens.sheetRadius)) },
        topBar = { TopBar(state.isSample) { BackButton(vm::back) } },
        foot = { PrimaryButton("Scan ${cat.name}", icon = Icons.Outlined.CenterFocusWeak) { vm.back(); vm.selectTab(Tab.SCAN) } },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(cat.name, style = Type.page)
            if (cat.appearance.isNotEmpty()) Row {
                Icon(Icons.Outlined.Pets, null, tint = Tokens.ink3, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text(cat.appearance, style = Type.sub.copy(color = Tokens.ink3))
            }
        }
        val last = list.firstOrNull()
        when {
            !state.readingsLoaded -> { Skeleton(Modifier.fillMaxWidth(), 136.dp, Tokens.cardRadius) }
            last != null -> {
                val v = last.verdict(state.threshold)
                FactBox("Last reading · ${dayLabel(last.createdAt)}") {
                    Fact(v.icon, v.title, v.color)
                    Fact(Icons.Outlined.Speed, "Pain ${last.painScore}/10")
                    Fact(moodIcon(last.mood), "${last.mood.replaceFirstChar(Char::uppercase)} mood")
                    last.signs.forEach { Fact(Icons.Outlined.Visibility, it.replaceFirstChar(Char::uppercase), Tokens.sign) }
                }
                UsualFaceCard(cat, state, vm)
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    SectionTitle("This week")
                    val t = state.trends[cat.id]
                    when {
                        t != null -> {
                            Text(t.first, style = Type.body.copy(color = Tokens.ink2))
                            BrainBadge(t.second)
                        }
                        cat.id in state.trendFailed -> TextButton(onClick = { vm.loadTrend(cat) }) {
                            Text("Summary not available. Try again", color = Tokens.accent)
                        }
                        else -> { Skeleton(Modifier.fillMaxWidth()); Skeleton(Modifier.fillMaxWidth(0.6f)) }
                    }
                }
                if (list.size > 1) Column(verticalArrangement = Arrangement.spacedBy(16.dp)) {
                    SectionTitle("Pain trend")
                    PainChart(list, state.threshold, Modifier.fillMaxWidth().height(180.dp))
                }
                Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    SectionTitle("Readings")
                    ReadingList(every, state, vm, showCat = false, ground = Tokens.surface)
                }
            }
            else -> {
                Text("Not scanned yet. Scan ${cat.name} to start tracking.", style = Type.body.copy(color = Tokens.ink2))
                if (every.isNotEmpty()) ReadingList(every, state, vm, showCat = false, ground = Tokens.surface)
                UsualFaceCard(cat, state, vm)
            }
        }
    }
}

/** On a cat's page: what is normal for this cat's face, so later scans count only what goes beyond it. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun UsualFaceCard(cat: Cat, state: UiState, vm: MainViewModel) {
    val usual = remember(state.usualVersion, cat.id) { vm.usualFace(cat.id) }
    Column(Modifier.card(color = Tokens.surface), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Usual face", style = Type.subStrong)
        if (usual != null) {
            FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                GrimaceUnit.entries.filter { it.score(usual) > 0 }.forEach { u ->
                    Fact(Icons.Outlined.CheckCircle, "${u.title}: ${u.words[u.score(usual)].lowercase()}")
                }
            }
            Text("Scans count only what goes beyond this.", style = Type.foot.copy(color = Tokens.ink2))
        } else {
            Text("Some cats always look sleepy or hold their ears apart. Tell PurrSense what's normal for ${cat.name}, so it isn't counted as pain.",
                style = Type.sub.copy(color = Tokens.ink2))
        }
        QuietButton(if (usual == null) "Set usual face" else "Change usual face") { vm.open(Page.UsualFaceEditor(cat.id)) }
    }
}

/** The usual-face editor: three choices per face part, with the drawing following along. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun UsualFaceEditor(catId: String, state: UiState, vm: MainViewModel) {
    val cat = state.cat(catId) ?: return
    val last = state.scored(catId).firstOrNull()?.grimace
    var face by remember { mutableStateOf(vm.usualFace(catId) ?: Grimace()) }
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = vm::back) { Text("Cancel", color = Tokens.ink2) }
            Text("Usual face", style = Type.headline, modifier = Modifier.weight(1f), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            TextButton(onClick = { vm.saveUsualFace(catId, face) }) { Text("Save", color = Tokens.accent, style = Type.headline.copy(color = Tokens.accent)) }
        }
        Column(
            Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp).navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            Box(Modifier.fillMaxWidth().height(200.dp).clip(RoundedCornerShape(Tokens.cardRadius))
                .background(Tokens.pastels[state.colorIndex(cat) % Tokens.pastels.size])) {
                CatFace(face, Modifier.fillMaxSize().padding(top = 16.dp), Coat.of(cat.appearance))
            }
            Text("How does ${cat.name} look on a good day?", style = Type.lead)
            if (last != null && last.total > 0) {
                QuietButton("Start from the last photo", icon = Icons.Outlined.Image) { face = last }
            }
            GrimaceUnit.entries.forEach { u ->
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(u.title, style = Type.subStrong)
                    SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
                        (0..2).forEach { i ->
                            SegmentedButton(
                                selected = u.score(face) == i,
                                onClick = { face = u.set(face, i) },
                                shape = SegmentedButtonDefaults.itemShape(i, 3),
                                colors = SegmentedButtonDefaults.colors(activeContainerColor = Tokens.paper, inactiveContainerColor = Tokens.sunk,
                                    activeBorderColor = Tokens.lineStrong, inactiveBorderColor = Tokens.line),
                                icon = {},
                            ) { Text(u.short[i], style = Type.foot.copy(color = Tokens.ink)) }
                        }
                    }
                    Text(u.words[u.score(face)], style = Type.foot.copy(color = Tokens.ink2))
                }
            }
            Row {
                Icon(Icons.Outlined.Info, null, tint = Tokens.ink2, modifier = Modifier.size(18.dp))
                Spacer(Modifier.width(8.dp))
                Text("Set this only from how ${cat.name} looks when well. Anything beyond it still counts, and signs like discharge always do.",
                    style = Type.foot.copy(color = Tokens.ink2))
            }
            if (face.total > 0) TextButton(onClick = { face = Grimace() }, modifier = Modifier.fillMaxWidth()) {
                Text("Clear usual face", style = Type.headline.copy(color = Tokens.pain))
            }
        }
    }
}

/** Pain score over time: one line, the vet threshold as a dashed line. */
@Composable
fun PainChart(readings: List<Reading>, threshold: Int, modifier: Modifier) {
    val points = readings.sortedBy { it.createdAt }
    Column(modifier) {
        Text("Vets check again at $threshold", style = Type.caption)
        Canvas(Modifier.fillMaxWidth().weight(1f).padding(vertical = 8.dp)) {
            val pad = 12f
            fun x(i: Int) = if (points.size == 1) size.width / 2 else pad + i * (size.width - 2 * pad) / (points.size - 1)
            fun y(v: Int) = size.height - v / 10f * size.height
            listOf(0, 5, 10).forEach { drawLine(Tokens.line, Offset(0f, y(it)), Offset(size.width, y(it)), 1f) }
            drawLine(Tokens.pain.copy(alpha = 0.7f), Offset(0f, y(threshold)), Offset(size.width, y(threshold)), 2f,
                pathEffect = PathEffect.dashPathEffect(floatArrayOf(10f, 10f)))
            for (i in 1 until points.size) {
                drawLine(Tokens.ink2, Offset(x(i - 1), y(points[i - 1].painScore)), Offset(x(i), y(points[i].painScore)), 5f,
                    cap = androidx.compose.ui.graphics.StrokeCap.Round)
            }
            points.forEachIndexed { i, r ->
                drawCircle(Tokens.paper, 14f, Offset(x(i), y(r.painScore)))
                drawCircle(if (r.painScore >= threshold) Tokens.pain else Tokens.calm, 10f, Offset(x(i), y(r.painScore)))
            }
        }
        Row {
            Text(dayLabel(points.first().createdAt), style = Type.caption, modifier = Modifier.weight(1f))
            Text(dayLabel(points.last().createdAt), style = Type.caption)
        }
    }
}

/** Readings as rows in one card. */
@Composable
fun ReadingList(readings: List<Reading>, state: UiState, vm: MainViewModel, showCat: Boolean, ground: Color = Tokens.paper) {
    val time = remember { java.text.SimpleDateFormat("HH:mm", java.util.Locale.UK) }
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(Tokens.cardRadius)).background(ground)) {
        readings.forEachIndexed { idx, r ->
            val v = r.verdict(state.threshold)
            val cat = state.cat(r.catId)
            Row(
                Modifier.fillMaxWidth().clickable { vm.open(Page.ReadingDetail(r)) }.padding(16.dp),
                verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
            ) {
                val photo = vm.photos.photoOfReading(r.id)
                if (photo != null) TopPhoto(photo, Modifier.size(48.dp).clip(CircleShape))
                else if (showCat) CatPanel(cat, cat?.let { Tokens.pastels[state.colorIndex(it) % Tokens.pastels.size] } ?: Tokens.sunk,
                    vm, v == Verdict.PAIN, Modifier.size(48.dp).clip(CircleShape))
                Column(Modifier.weight(1f)) {
                    Text(if (showCat) (cat?.name ?: "Unmatched cat") else dayLabel(r.createdAt), style = Type.headline)
                    Text(if (showCat) time.format(java.util.Date(r.createdAt)) else "${r.mood.replaceFirstChar(Char::uppercase)} mood",
                        style = Type.sub.copy(color = Tokens.ink3))
                }
                Column(horizontalAlignment = Alignment.End) {
                    val why = r.notScored
                    if (why != null) {
                        Text("Not scored", style = Type.headline.copy(color = Tokens.ink2))
                        Text(why.title, style = Type.foot)
                    } else {
                        Text("${r.painScore}/10", style = Type.headline)
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(v.icon, null, tint = v.color, modifier = Modifier.size(14.dp))
                            Spacer(Modifier.width(4.dp))
                            Text(v.short, style = Type.foot.copy(color = v.color))
                        }
                    }
                }
                Icon(Icons.AutoMirrored.Outlined.KeyboardArrowRight, null, tint = Tokens.ink3)
            }
            if (idx < readings.lastIndex) HorizontalDivider(color = Tokens.line)
        }
    }
}

/** One past reading, with its photo when this phone has it. */
@Composable
fun ReadingScreen(r: Reading, state: UiState, vm: MainViewModel) {
    val v = r.verdict(state.threshold)
    val cat = state.cat(r.catId)
    val photo = remember(r.id) { vm.photos.photoOfReading(r.id) }
    val triage = remember(r.id) { vm.phone.triage(r.id) }
    val time = remember { java.text.SimpleDateFormat("HH:mm", java.util.Locale.UK) }
    SheetPage(
        color = if (r.notScored == null) v.pastel else Tokens.stone,
        heroHeight = if (photo == null) 264.dp else 340.dp,
        hero = {
            if (photo != null) TopPhoto(photo, Modifier.fillMaxSize())
            else CatPanel(cat, if (r.notScored == null) v.pastel else Tokens.stone, vm, v == Verdict.PAIN,
                Modifier.fillMaxSize().padding(top = 40.dp, bottom = Tokens.sheetRadius))
        },
        topBar = { TopBar(state.isSample) { BackButton(vm::back) } },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(verticalAlignment = Alignment.Bottom) {
                Text(cat?.name ?: "Unmatched cat", style = Type.page, modifier = Modifier.weight(1f))
                if (r.notScored == null) Text("${r.painScore}/10", style = Type.page.copy(fontWeight = androidx.compose.ui.text.font.FontWeight.Bold))
            }
            val why = r.notScored
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(why?.icon ?: v.icon, null, tint = if (why != null) Tokens.ink2 else v.color)
                Spacer(Modifier.width(8.dp))
                Text(if (why != null) "Not scored: ${why.title.lowercase()}" else v.title,
                    style = Type.headline.copy(color = if (why != null) Tokens.ink2 else v.color))
            }
        }
        triage?.let { TriageCard(it) }
        if (r.brains.isNotEmpty()) TraceCard(r.brains.map { (k, b) ->
            dev.twobrain.purrsense.data.TraceStep(k, runCatching { dev.twobrain.purrsense.data.Brain.valueOf(b) }.getOrDefault(dev.twobrain.purrsense.data.Brain.CLOUD), 0)
        })
        FactBox("${dayLabel(r.createdAt)}, ${time.format(java.util.Date(r.createdAt))}") {
            Fact(moodIcon(r.mood), "${r.mood.replaceFirstChar(Char::uppercase)} mood")
            r.signs.forEach { Fact(Icons.Outlined.Visibility, it.replaceFirstChar(Char::uppercase), Tokens.sign) }
        }
        val why = r.notScored
        Text(why?.advice ?: NoteCheck.show(r, cat?.name ?: NoteCheck.ANY_CAT, state.threshold), style = Type.lead)
        val g = r.grimace
        if (why == null && g != null) {
            FaceBox(g, g, Coat.of(cat?.appearance.orEmpty()),
                ScoreSum.text(g.total, r.usualTaken, (r.painScore - g.total + r.usualTaken).coerceAtLeast(0), r.painScore))
        }
        r.deepSummary?.let { DeepCard(r.deepUrgency.orEmpty(), it, emptyList()) }
        Disclaimer()
    }
}

/** The page for a new cat: its photo, a name and a description. */
@Composable
fun AddCatScreen(d: CatDraft, vm: MainViewModel) {
    var name by remember { mutableStateOf("") }
    var appearance by remember(d.looking) { mutableStateOf(d.appearance) }
    val canSave = name.isNotBlank() && !d.looking && d.problem == null
    Column(Modifier.fillMaxSize().statusBarsPadding()) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            TextButton(onClick = vm::cancelDraft) { Text("Cancel", color = Tokens.ink2) }
            Text("Add a cat", style = Type.headline, modifier = Modifier.weight(1f), textAlign = androidx.compose.ui.text.style.TextAlign.Center)
            Spacer(Modifier.width(72.dp))
        }
        Column(Modifier.weight(1f).verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
            TopPhoto(d.photo, Modifier.fillMaxWidth().height(264.dp).clip(RoundedCornerShape(Tokens.sheetRadius)).background(Tokens.stone))
            if (d.problem != null) {
                Row(Modifier.card(), verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.ErrorOutline, null, tint = Tokens.pain)
                    Spacer(Modifier.width(8.dp))
                    Text(d.problem, style = Type.headline.copy(color = Tokens.pain))
                }
            } else {
                Field("Name") {
                    OutlinedTextField(name, { name = it.take(Limits.NAME) }, Modifier.fillMaxWidth(), singleLine = true,
                        placeholder = { Text("Name") },
                        keyboardOptions = KeyboardOptions(capitalization = KeyboardCapitalization.Words, autoCorrectEnabled = false),
                        shape = RoundedCornerShape(Tokens.cardRadius), colors = fieldColors())
                }
                Field("Coat and marks") {
                    if (d.looking) Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Skeleton(Modifier.fillMaxWidth()); Skeleton(Modifier.fillMaxWidth(0.7f))
                    } else OutlinedTextField(appearance, { appearance = it.take(Limits.APPEARANCE) }, Modifier.fillMaxWidth(),
                        placeholder = { Text("White left paw, notch in right ear") }, minLines = 2, maxLines = 5,
                        shape = RoundedCornerShape(Tokens.cardRadius), colors = fieldColors())
                }
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.Lock, null, tint = Tokens.ink3, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("The photo stays on this phone. Only the name, description and a photo fingerprint are saved.", style = Type.foot)
                }
            }
        }
        Box(Modifier.navigationBarsPadding().imePadding().padding(16.dp)) {
            if (d.problem == null) PrimaryButton("Save", enabled = canSave) { vm.saveCat(name, appearance) }
            else QuietButton("Close") { vm.cancelDraft() }
        }
    }
}

@Composable
private fun Field(label: String, content: @Composable () -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text(label, style = Type.sub.copy(color = Tokens.ink2))
        content()
    }
}

@Composable
private fun fieldColors() = OutlinedTextFieldDefaults.colors(
    focusedContainerColor = Tokens.paper, unfocusedContainerColor = Tokens.paper,
    focusedBorderColor = Tokens.accent, unfocusedBorderColor = Tokens.line,
)
