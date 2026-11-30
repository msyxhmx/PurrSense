package dev.twobrain.purrsense.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ListAlt
import androidx.compose.material.icons.automirrored.outlined.Rule
import androidx.compose.material.icons.outlined.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.unit.dp
import dev.twobrain.purrsense.ai.NanoStatus
import dev.twobrain.purrsense.data.Brain
import dev.twobrain.purrsense.data.Limits

/** The History tab: every reading of every cat, including scans that matched none. */
@Composable
fun HistoryScreen(state: UiState, vm: MainViewModel) {
    var only by remember { mutableStateOf<String?>(null) }
    val shown = state.everyReading.filter { only == null || it.catId == only }
    val days = shown.groupBy { dayLabel(it.createdAt) }
    Column(
        Modifier.fillMaxSize().statusBarsPadding().verticalScroll(rememberScrollState())
            .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 120.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        PageTitle("History") { if (state.isSample) SampleNote() }
        when {
            !state.readingsLoaded -> repeat(5) { Skeleton(Modifier.fillMaxWidth(), 76.dp, Tokens.cardRadius) }
            state.everyReading.isEmpty() -> Column(Modifier.card(), horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(16.dp)) {
                Mascot(Modifier.height(168.dp))
                Text(if (state.historyProblem) "History could not be loaded." else "No readings yet", style = Type.headline)
                if (state.historyProblem) PrimaryButton("Try again") { vm.refresh() }
                else PrimaryButton("Scan a cat") { vm.selectTab(Tab.SCAN) }
            }
            else -> {
                Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Chip("All", only == null) { only = null }
                    state.cats.forEach { c -> Chip(c.name, only == c.id) { only = c.id } }
                    if (state.readings[Limits.UNKNOWN_CAT].orEmpty().isNotEmpty()) {
                        Chip("Unmatched", only == Limits.UNKNOWN_CAT) { only = Limits.UNKNOWN_CAT }
                    }
                }
                if (state.historyProblem) Text("Some readings could not be loaded.", style = Type.foot.copy(color = Tokens.sign))
                days.forEach { (day, list) ->
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        SectionTitle(day)
                        ReadingList(list, state, vm, showCat = true)
                    }
                }
            }
        }
    }
}

/** The Feline Grimace Scale, shown on the drawn face: pick a part, then move it from 0 to 2. */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LearnScreen() {
    var unit by remember { mutableStateOf(GrimaceUnit.EARS) }
    var score by remember { mutableIntStateOf(2) }
    SheetPage(
        color = Tokens.peach,
        heroHeight = 380.dp,
        hero = { CatFace(unit.set(dev.twobrain.purrsense.data.Grimace(), score), Modifier.fillMaxSize().padding(top = 80.dp, bottom = Tokens.sheetRadius)) },
    ) {
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("How cats show pain", style = Type.page)
            Text(unit.words[score], style = Type.headline.copy(color = Tokens.ink2))
        }
        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            GrimaceUnit.entries.forEach { u -> Chip(u.title, u == unit, Tokens.surface) { unit = u } }
        }
        SingleChoiceSegmentedButtonRow(Modifier.fillMaxWidth()) {
            (0..2).forEach { i ->
                SegmentedButton(selected = score == i, onClick = { score = i }, shape = SegmentedButtonDefaults.itemShape(i, 3),
                    colors = SegmentedButtonDefaults.colors(activeContainerColor = Tokens.paper, inactiveContainerColor = Tokens.sunk),
                    icon = {}) { Text("$i") }
            }
        }
        Column(Modifier.card(color = Tokens.surface), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Five parts, 0 to 2 each", style = Type.headline)
            Text("Vets check a cat again at 4 or more out of 10.", style = Type.body.copy(color = Tokens.ink2))
            Text("Feline Grimace Scale, Evangelista et al., Scientific Reports, 2019. The face is a drawing, not a reference picture.", style = Type.foot)
        }
        Spacer(Modifier.height(72.dp)) // clear of the tab bar
    }
}

/** What runs where, and what leaves the phone. Also where Gemini Nano is downloaded. */
@Composable
fun SettingsScreen(state: UiState, vm: MainViewModel) {
    val nano = state.onDevice == NanoStatus.AVAILABLE
    Column(
        Modifier.fillMaxSize().statusBarsPadding().verticalScroll(rememberScrollState()).navigationBarsPadding().padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            BackButton(vm::back)
            Spacer(Modifier.width(12.dp))
            Text("Settings", style = Type.page)
        }
        SectionTitle("TwoBrain")
        Group {
            SettingRow(Icons.Outlined.PhoneAndroid, Brain.ON_DEVICE, "Recognising the cat", "Photo embedding on this phone")
            SettingRow(if (nano) Icons.Outlined.PhoneAndroid else Icons.Outlined.Cloud, if (nano) Brain.ON_DEVICE else Brain.CLOUD,
                "Reading the face", if (nano) "Gemini Nano on this phone, cloud if needed" else "Cloud, photo only")
            SettingRow(if (nano) Icons.Outlined.PhoneAndroid else Icons.Outlined.Cloud, if (nano) Brain.ON_DEVICE else Brain.CLOUD,
                "Notes and trends", if (nano) "Gemini Nano on this phone, cloud if needed" else "Cloud")
            SettingRow(Icons.AutoMirrored.Outlined.Rule, Brain.RULES, "Two photos, usual face, owner questions", "Fixed rules, no AI")
            SettingRow(Icons.Outlined.Cloud, Brain.CLOUD, "Deep Check", "Cloud, for a high score or visible signs")
        }
        // In sample mode the on-device steps are canned, so this phone's real Nano status is not shown as if it were.
        if (!state.isSample) Column(Modifier.card(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("Gemini Nano", style = Type.headline)
            Text(when (state.onDevice) {
                NanoStatus.AVAILABLE -> "Ready on this phone."
                NanoStatus.DOWNLOADABLE -> "This phone can run it. Download it to read photos and write notes on the phone."
                NanoStatus.DOWNLOADING -> "Downloading…"
                NanoStatus.CHECKING -> "Checking…"
                NanoStatus.UNAVAILABLE -> "Not available on this phone. Everything still works through the cloud."
            }, style = Type.sub.copy(color = Tokens.ink2))
            if (state.onDevice == NanoStatus.DOWNLOADABLE) PrimaryButton("Download Gemini Nano", icon = Icons.Outlined.Download) { vm.downloadModel() }
            if (state.onDevice == NanoStatus.DOWNLOADING) LinearProgressIndicator(Modifier.fillMaxWidth(), color = Tokens.calm)
            state.downloadProblem?.let { Text(it, style = Type.foot.copy(color = Tokens.pain)) }
        }
        Column(Modifier.card(), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            if (state.isSample) {
                SampleNote()
                Text(if (state.canLeaveSample) "These cats and readings are made up, and scans play back canned results. Nothing is saved."
                     else "This build has no Firebase config, so PurrSense runs on made-up cats and canned results. Nothing is saved.",
                    style = Type.sub.copy(color = Tokens.ink2))
                Text("The photos are other cats, free to reuse, from Wikimedia Commons.", style = Type.foot)
                if (state.canLeaveSample) QuietButton("Use my own cats") { vm.useSample(false) }
            } else {
                Text("Sample data", style = Type.headline)
                Text("See the whole app on made-up cats, with canned results. Your own cats are not touched.",
                    style = Type.sub.copy(color = Tokens.ink2))
                QuietButton("Try sample data") { vm.useSample(true) }
            }
        }
        SectionTitle("Privacy")
        Group {
            SettingRow(Icons.Outlined.Lock, null, "Cat photos", "Stored on this phone only")
            SettingRow(Icons.AutoMirrored.Outlined.ListAlt, null, "Readings", "Saved to your own account")
            SettingRow(Icons.Outlined.Face, null, "Usual faces and your answers", "Stored on this phone only")
        }
        Disclaimer()
    }
}

@Composable
private fun Group(content: @Composable ColumnScope.() -> Unit) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(Tokens.cardRadius)).background(Tokens.paper), content = content)
}

@Composable
private fun SettingRow(icon: ImageVector, brain: Brain?, title: String, value: String) {
    Row(Modifier.fillMaxWidth().padding(16.dp), verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Icon(icon, null, tint = if (brain == Brain.CLOUD) Tokens.accent else Tokens.calm)
        Column(Modifier.weight(1f)) {
            Text(title, style = Type.headline)
            Text(value, style = Type.sub.copy(color = Tokens.ink3))
        }
        brain?.let { BrainBadge(it) }
    }
}
