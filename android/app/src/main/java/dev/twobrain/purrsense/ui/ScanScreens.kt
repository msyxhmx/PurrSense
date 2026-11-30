package dev.twobrain.purrsense.ui

import androidx.compose.animation.Crossfade
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import dev.twobrain.purrsense.data.Brain
import dev.twobrain.purrsense.data.Grimace
import dev.twobrain.purrsense.data.NotScored
import dev.twobrain.purrsense.data.OwnerAnswer
import dev.twobrain.purrsense.data.OwnerQuestion
import dev.twobrain.purrsense.data.TraceStep

/** The Scan tab: what a good photo looks like, and two ways to take one. */
@Composable
fun ScanTab(state: UiState, vm: MainViewModel) {
    val photos = LocalPhotos.current
    Column(
        Modifier.fillMaxSize().statusBarsPadding().verticalScroll(rememberScrollState())
            .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 120.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        PageTitle("Scan your cat") { if (state.isSample) SampleNote() }
        PhotoGuide()
        if (state.isSample) {
            // No photo picker here: a made-up result must never look like a reading of a real photo.
            PrimaryButton("Try a sample scan", enabled = state.ready, icon = Icons.Outlined.CenterFocusWeak) { vm.sampleScan() }
        } else {
            PrimaryButton("Take a photo", enabled = state.ready, icon = Icons.Outlined.PhotoCamera) { photos.take(vm::scan) }
            QuietButton("Choose a photo", enabled = state.ready, icon = Icons.Outlined.PhotoLibrary) { photos.pick(vm::scan) }
        }
    }
}

/** How to take a photo that can be scored: four things to do, in order. */
@Composable
fun PhotoGuide() {
    val steps = listOf(
        "Wait until your cat is awake" to "Not eating, grooming or behind bars",
        "Hold your phone at eye level" to "Turn the flash off",
        "Move in until the head fills the screen" to "Keep your hand out of the way",
        "Tap when both eyes look at you" to "Hold still",
    )
    val colors = listOf(Tokens.lilac, Tokens.sage, Tokens.peach, Tokens.sky)
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        steps.forEachIndexed { i, (text, hint) ->
            Row(Modifier.card(8.dp), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Box(Modifier.size(88.dp, 80.dp).clip(RoundedCornerShape(Tokens.tileRadius)).background(colors[i])) {
                    when (i) {
                        1 -> Row(Modifier.align(Alignment.Center), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Outlined.PhoneAndroid, null, tint = Tokens.ink, modifier = Modifier.size(32.dp))
                            CatFace(Grimace(), Modifier.size(40.dp))
                        }
                        2 -> CatFace(Grimace(), Modifier.fillMaxSize().padding(top = 2.dp))
                        else -> CatFace(Grimace(), Modifier.fillMaxSize().padding(top = 10.dp))
                    }
                }
                Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("${i + 1}. $text", style = Type.headline)
                    Text(hint, style = Type.sub.copy(color = Tokens.ink3))
                }
            }
        }
    }
}

/** The page over the tabs while a scan runs, then its result. */
@Composable
fun ScanFlow(state: UiState, vm: MainViewModel) {
    Crossfade(state.phase::class, label = "phase") { _ ->
        when (val p = state.phase) {
            ScanPhase.Reading -> ScanProgress(state, vm)
            is ScanPhase.NeedSecond -> SecondPhotoScreen(p, state, vm)
            is ScanPhase.Asking -> AskOwnerScreen(p.questions, p.name, vm, state.isSample)
            is ScanPhase.Done -> ResultScreen(p.analysis, state, vm)
            is ScanPhase.NotScoredPhase -> NotScoredScreen(p.why, p.signs, state, vm)
            is ScanPhase.Failed -> ScanFailed(p.why, state, vm)
        }
    }
}

@Composable
fun CloseButton(onClick: () -> Unit) = RoundIcon(Icons.Outlined.Close, "Close", onClick = onClick)

/**
 * The scan as it runs: each step lights up, with the brain that ran it (TwoBrain, live),
 * as in design/web/exports/02-scan-in-progress.png.
 */
@Composable
private fun ScanProgress(state: UiState, vm: MainViewModel) {
    val steps = ScanStep.entries.filter { it != ScanStep.DEEP || state.step == ScanStep.DEEP }
    Column(
        Modifier.fillMaxSize().statusBarsPadding().verticalScroll(rememberScrollState()).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            CloseButton(vm::closeScan)
            Spacer(Modifier.width(12.dp))
            Text("Reading the photo", style = Type.page, modifier = Modifier.weight(1f))
            if (state.isSample) SampleNote()
        }
        state.photo?.let {
            TopPhoto(it, Modifier.fillMaxWidth().height(260.dp).clip(RoundedCornerShape(Tokens.sheetRadius)).background(Tokens.stone))
        }
        Column(Modifier.card(20.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text("TwoBrain, live", style = Type.headline, modifier = Modifier.weight(1f))
                Text("${steps.count { it.ordinal < state.step.ordinal }} of ${steps.size} done", style = Type.foot)
            }
            steps.forEach { s ->
                val done = s.ordinal < state.step.ordinal
                val now = s == state.step
                val ran = brainFor(s, state.liveTrace)
                Row(
                    Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp)).background(if (now) Tokens.surface else Color.Transparent).padding(8.dp),
                    verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Icon(
                        if (done) Icons.Outlined.CheckCircle else if (now) Icons.Outlined.Pending else Icons.Outlined.Circle, null,
                        tint = if (done || now) Tokens.accent else Tokens.lineStrong,
                    )
                    Column(Modifier.weight(1f)) {
                        Text(s.label, style = if (now) Type.headline else Type.body.copy(color = if (done) Tokens.ink else Tokens.ink3))
                        Text(s.hint, style = Type.caption)
                    }
                    ran?.let { BrainBadge(it.brain) }
                }
            }
        }
        Skeleton(Modifier.width(168.dp), 36.dp)
        Skeleton(Modifier.fillMaxWidth(), 96.dp, Tokens.cardRadius)
    }
}

/** The last trace step that belongs to a scan step, once it has run. */
private fun brainFor(s: ScanStep, trace: List<TraceStep>): TraceStep? = trace.lastOrNull {
    when (s) {
        ScanStep.FACE -> it.step.startsWith("See")
        ScanStep.WHO -> it.step.startsWith("Who")
        ScanStep.NOTE -> it.step == "Care note"
        ScanStep.DEEP -> it.step == "Deep Check"
    }
}

/** A high score on one photo: ask for another before saying anything about pain. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SecondPhotoScreen(p: ScanPhase.NeedSecond, state: UiState, vm: MainViewModel) {
    val photos = LocalPhotos.current
    SheetPage(
        color = Tokens.peach,
        hero = { state.photo?.let { TopPhoto(it, Modifier.fillMaxSize()) } },
        topBar = { TopBar(state.isSample) { CloseButton(vm::closeScan) } },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("One more photo", style = Type.page)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.FilterNone, null, tint = Tokens.sign)
                Spacer(Modifier.width(8.dp))
                Text("This one scored ${p.analysis.painScore}/10", style = Type.headline.copy(color = Tokens.sign))
            }
        }
        Text("One photo can mislead. Take another to check.", style = Type.lead)
        p.note?.let { note ->
            Row(Modifier.card(color = Tokens.signTint), verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.ErrorOutline, null, tint = Tokens.sign)
                Spacer(Modifier.width(8.dp))
                Text(note, style = Type.headline.copy(color = Tokens.sign))
            }
        }
        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Fact(Icons.Outlined.PhotoCamera, "Hold it at eye level", outlined = true)
            Fact(Icons.Outlined.CenterFocusWeak, "Move in close", outlined = true)
            Fact(Icons.Outlined.Visibility, "Wait until both eyes look at you", outlined = true)
        }
        Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
            if (state.isSample) {
                PrimaryButton("Try a sample photo", icon = Icons.Outlined.Image) { vm.sampleSecond() }
            } else {
                PrimaryButton("Take a photo", icon = Icons.Outlined.PhotoCamera) { photos.take(vm::secondPhoto) }
                QuietButton("Choose a photo", icon = Icons.Outlined.PhotoLibrary) { photos.pick(vm::secondPhoto) }
            }
            TextButton(onClick = vm::skipSecond, modifier = Modifier.fillMaxWidth()) {
                Text("I can't right now", style = Type.headline.copy(color = Tokens.ink2))
            }
        }
        Disclaimer()
    }
}

/** A few yes-or-no questions when the photo looks like a sick cat. An older photo needs no more answers. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AskOwnerScreen(questions: List<OwnerQuestion>, name: String, vm: MainViewModel, sample: Boolean) {
    var answers by remember { mutableStateOf(mapOf<OwnerQuestion, OwnerAnswer>()) }
    val older = answers[OwnerQuestion.NOW] == OwnerAnswer.NO
    val shown = if (older) listOf(OwnerQuestion.NOW) else questions
    val ready = shown.all { answers[it] != null }
    // Trouble that can't wait skips the rest of the questions.
    val urgent = questions.any { it.urgent && answers[it] == it.bad }
    Column(Modifier.fillMaxSize()) {
        Column(
            Modifier.weight(1f).statusBarsPadding().verticalScroll(rememberScrollState()).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            TopBar(sample) { CloseButton(vm::closeScan) }
            Text("How is $name?", style = Type.page)
            Text("The photo shows something to check. A few quick answers tell you how soon to see a vet.",
                style = Type.headline.copy(color = Tokens.ink2, fontWeight = FontWeight.Normal))
            shown.forEach { q ->
                Column(Modifier.card(), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                        Box(Modifier.size(44.dp).clip(CircleShape).background(Tokens.peach), contentAlignment = Alignment.Center) {
                            Icon(q.icon, null, tint = Tokens.ink)
                        }
                        Column {
                            Text(q.text(name), style = Type.headline)
                            q.hint?.let { Text(it, style = Type.foot) }
                        }
                    }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        q.answers.forEach { a -> Chip(a.label, answers[q] == a, Tokens.surface) { answers = answers + (q to a) } }
                    }
                }
            }
        }
        Box(Modifier.navigationBarsPadding().padding(horizontal = 20.dp, vertical = 8.dp)) {
            PrimaryButton(if (urgent) "See what to do now" else "See what to do", enabled = ready || urgent) {
                vm.answered(if (older) mapOf(OwnerQuestion.NOW to OwnerAnswer.NO) else answers)
            }
        }
    }
}

val OwnerQuestion.icon get() = when (this) {
    OwnerQuestion.NOW -> Icons.Outlined.Schedule
    OwnerQuestion.BREATHING -> Icons.Outlined.Air
    OwnerQuestion.WEAK -> Icons.Outlined.Bed
    OwnerQuestion.PEE -> Icons.Outlined.WaterDrop
    OwnerQuestion.EATING -> Icons.Outlined.Restaurant
    OwnerQuestion.EYE -> Icons.Outlined.Visibility
    OwnerQuestion.NOSE -> Icons.Outlined.Masks
    OwnerQuestion.VOMITING -> Icons.Outlined.MedicalServices
    OwnerQuestion.QUIET -> Icons.Outlined.DarkMode
}

val NotScored.icon get() = when (this) {
    NotScored.FACE_HIDDEN -> Icons.Outlined.VisibilityOff
    NotScored.TURNED -> Icons.Outlined.RotateRight
    NotScored.ASLEEP -> Icons.Outlined.Bedtime
    NotScored.BUSY -> Icons.Outlined.HourglassEmpty
    NotScored.COVERED -> Icons.Outlined.GridOn
    NotScored.BLURRED -> Icons.Outlined.BlurOn
}

/** A photo that can't be scored: why, what to do, and any signs seen in it. */
@Composable
private fun NotScoredScreen(why: NotScored, signs: List<String>, state: UiState, vm: MainViewModel) {
    val photos = LocalPhotos.current
    SheetPage(
        color = Tokens.stone,
        hero = {
            state.photo?.let { TopPhoto(it, Modifier.fillMaxSize()) }
                ?: Mascot(Modifier.align(Alignment.BottomCenter).size(240.dp).padding(bottom = 40.dp))
        },
        topBar = { TopBar(state.isSample) { CloseButton(vm::closeScan) } },
        foot = {
            if (state.isSample) PrimaryButton("Try a sample scan") { vm.sampleScan() }
            else PrimaryButton("Choose another photo") { photos.pick(vm::scan) }
        },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Not scored", style = Type.page)
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(why.icon, null, tint = Tokens.ink2)
                Spacer(Modifier.width(8.dp))
                Text(why.title, style = Type.headline.copy(color = Tokens.ink2))
            }
        }
        state.triage?.let { TriageCard(it) }
        Text(why.advice, style = Type.lead)
        if (signs.isNotEmpty()) {
            FactBox("Seen in the photo") { signs.forEach { Fact(Icons.Outlined.Visibility, it.replaceFirstChar(Char::uppercase), Tokens.sign) } }
            if (state.triage == null) Text("If these stay, call your vet.", style = Type.headline.copy(color = Tokens.sign))
        }
        Text("PurrSense only scores an awake cat facing the camera: any number here would be made up.", style = Type.foot)
        Disclaimer()
    }
}

@Composable
private fun ScanFailed(why: String, state: UiState, vm: MainViewModel) {
    val photos = LocalPhotos.current
    Column(Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding().padding(16.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
        TopBar(state.isSample) { CloseButton(vm::closeScan) }
        Spacer(Modifier.weight(1f))
        Mascot(Modifier.size(168.dp).align(Alignment.CenterHorizontally))
        Text(why, style = Type.lead.copy(fontWeight = FontWeight.Medium), textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth())
        Spacer(Modifier.weight(1f))
        if (state.photo != null) PrimaryButton("Try this photo again") { vm.scanAgain() }
        if (state.isSample) QuietButton("Try a sample scan") { vm.sampleScan() }
        else QuietButton("Choose another photo") { photos.pick(vm::scan) }
    }
}
