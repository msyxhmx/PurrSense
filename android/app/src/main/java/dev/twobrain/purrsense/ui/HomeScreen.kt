package dev.twobrain.purrsense.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.KeyboardArrowRight
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.Cloud
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.NotificationsNone
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.PhoneAndroid
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import dev.twobrain.purrsense.ai.NanoStatus
import dev.twobrain.purrsense.data.Cat
import dev.twobrain.purrsense.data.Grimace
import dev.twobrain.purrsense.data.Verdict
import java.util.Calendar

private enum class Filter(val label: String) { ALL("All"), CHECK("To check"), FINE("Looks fine") }

/** Home: what needs a look on the banner, then your cats. Port of iOS `HomeView`. */
@Composable
fun HomeScreen(state: UiState, vm: MainViewModel) {
    val photos = LocalPhotos.current
    var only by remember { mutableStateOf(Filter.ALL) }
    Column(
        Modifier.fillMaxSize().statusBarsPadding().verticalScroll(rememberScrollState())
            .padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 120.dp),
        verticalArrangement = Arrangement.spacedBy(24.dp),
    ) {
        Header(state, vm)
        when {
            state.startProblem != null -> StartProblem(state.startProblem, vm)
            !state.ready -> HomeSkeleton()
            else -> {
                val worry = state.worries.firstOrNull()
                val home = state.homeCat
                when {
                    state.cats.isEmpty() -> Banner("Add your\nfirst cat", "Add a cat", Tokens.lilac,
                        onClick = { photos.pick(vm::startAddCat) }) { Mascot(Modifier.fillMaxSize().padding(top = 8.dp)) }
                    worry != null -> Banner("${worry.first.name} may\nbe in pain", "See ${worry.second.painScore}/10", Tokens.pink,
                        onClick = { vm.open(Page.CatDetail(worry.first.id)) }) { CatFigure(worry.first, vm, tense = true) }
                    home != null -> Banner("How is\n${home.name} today?", "Scan now", Tokens.lilac,
                        onClick = { vm.selectTab(Tab.SCAN) }) { CatFigure(home, vm) }
                }
                if (state.cats.isNotEmpty()) {
                    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                        SectionTitle("Your cats") {
                            Text("See history", style = Type.sub.copy(color = Tokens.ink3),
                                modifier = Modifier.clip(CircleShape).clickable { vm.selectTab(Tab.HISTORY) }.padding(8.dp))
                        }
                        Row(Modifier.horizontalScroll(rememberScrollState()), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            Filter.entries.forEach { f -> Chip(f.label, only == f) { only = f } }
                        }
                        val shown = state.cats.filter { cat ->
                            if (only == Filter.ALL) return@filter true
                            val r = state.latest(cat) ?: return@filter false
                            (r.verdict(state.threshold) == Verdict.CALM) == (only == Filter.FINE)
                        }
                        Grid(shown, state, vm, showAdd = only == Filter.ALL)
                    }
                }
                BrainTile(state.onDevice) { vm.open(Page.Settings) }
                Disclaimer()
            }
        }
    }
}

@Composable
private fun Header(state: UiState, vm: MainViewModel) {
    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        RoundIcon(Icons.Outlined.Person, "Settings") { vm.open(Page.Settings) }
        Column(Modifier.weight(1f)) {
            Text("PurrSense", style = Type.headline)
            Text(greeting(), style = Type.sub.copy(color = Tokens.ink3), maxLines = 1)
        }
        if (state.isSample) SampleNote()
        val worry = state.worries.firstOrNull()
        RoundIcon(Icons.Outlined.NotificationsNone, if (worry == null) "No alerts" else "Alert: ${worry.first.name} may be in pain",
            dot = worry != null) {
            if (worry != null) vm.open(Page.CatDetail(worry.first.id)) else vm.selectTab(Tab.HISTORY)
        }
    }
}

private fun greeting(): String = when (Calendar.getInstance().get(Calendar.HOUR_OF_DAY)) {
    in 5..11 -> "Good morning"
    in 12..17 -> "Good afternoon"
    else -> "Good evening"
}

/** The flat banner at the top of Home: a few words, and a cat whose ears rise over the edge. */
@Composable
fun Banner(title: String, action: String, color: Color, onClick: () -> Unit, figure: @Composable BoxScope.() -> Unit) {
    Box(Modifier.fillMaxWidth().padding(top = 32.dp).clickable(onClick = onClick)) {
        Box(Modifier.matchParentSize().clip(RoundedCornerShape(Tokens.heroRadius)).background(color))
        Column(Modifier.padding(20.dp).fillMaxWidth(0.55f).heightIn(min = 112.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
            Text(title, style = Type.banner)
            BlackPill(action)
        }
        Box(Modifier.align(Alignment.BottomEnd).size(180.dp).offset(y = 0.dp)
            .clip(RoundedCornerShape(bottomEnd = Tokens.heroRadius)), content = figure)
    }
}

/** A cat standing on the bottom edge of its space: its photo, or the drawing. */
@Composable
fun CatFigure(cat: Cat?, vm: MainViewModel, tense: Boolean = false) {
    val photo = cat?.let { vm.photos.photo(it.id) }
    if (photo != null) {
        TopPhoto(photo, Modifier.fillMaxSize().padding(top = 16.dp, start = 16.dp)
            .clip(RoundedCornerShape(topStart = Tokens.cardRadius)))
    } else {
        CatFace(if (tense) Grimace(2, 1, 1, 1, 0) else Grimace(), Modifier.fillMaxSize(), Coat.of(cat?.appearance.orEmpty()))
    }
}

/** Two columns of cards at different heights, so the page is not a table. */
@Composable
private fun Grid(cats: List<Cat>, state: UiState, vm: MainViewModel, showAdd: Boolean) {
    val photos = LocalPhotos.current
    Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        for (column in 0..1) {
            Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(12.dp)) {
                cats.forEachIndexed { i, cat ->
                    if (i % 2 == column) {
                        CatCard(cat, state, vm, if ((i / 2 + column) % 2 == 0) 128.dp else 160.dp) { vm.open(Page.CatDetail(cat.id)) }
                    }
                }
                if (showAdd && cats.size % 2 == column) AddTile { photos.pick(vm::startAddCat) }
                if (cats.isEmpty() && column == 0) Text("None", style = Type.headline.copy(color = Tokens.ink3), modifier = Modifier.padding(vertical = 32.dp))
            }
        }
    }
}

@Composable
private fun CatCard(cat: Cat, state: UiState, vm: MainViewModel, height: Dp, onClick: () -> Unit) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(Tokens.cardRadius)).background(Tokens.paper).clickable(onClick = onClick)) {
        CatPanel(cat, Tokens.pastels[state.colorIndex(cat) % Tokens.pastels.size], vm, state.worried(cat), Modifier.fillMaxWidth().height(height))
        Column(Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(cat.name, style = Type.headline, maxLines = 1)
            val r = state.latest(cat)
            when {
                r != null -> {
                    Text(buildAnnotatedString {
                        withStyle(SpanStyle(color = Tokens.ink3)) { append("Pain ") }
                        withStyle(SpanStyle(fontWeight = FontWeight.SemiBold)) { append("${r.painScore}/10") }
                    }, style = Type.sub)
                    VerdictTag(r.verdict(state.threshold))
                    Text(dayLabel(r.createdAt), style = Type.foot)
                }
                state.readingsLoaded -> Text("Not scanned yet", style = Type.sub.copy(color = Tokens.ink3))
                else -> { Skeleton(Modifier.width(72.dp)); Skeleton(Modifier.width(104.dp), 32.dp, 16.dp) }
            }
        }
    }
}

/** A cat on its pastel: the whole photo, or the drawing. */
@Composable
fun CatPanel(cat: Cat?, color: Color, vm: MainViewModel, tense: Boolean, modifier: Modifier) {
    Box(modifier.background(color)) {
        val photo = cat?.let { vm.photos.photo(it.id) }
        if (photo != null) TopPhoto(photo, Modifier.fillMaxSize())
        else CatFace(if (tense) Grimace(2, 1, 1, 1, 0) else Grimace(), Modifier.fillMaxSize().padding(top = 12.dp), Coat.of(cat?.appearance.orEmpty()))
    }
}

@Composable
private fun AddTile(onClick: () -> Unit) {
    Column(
        Modifier.fillMaxWidth().heightIn(min = 176.dp).clip(RoundedCornerShape(Tokens.cardRadius)).background(Tokens.sunk).clickable(onClick = onClick),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Box(Modifier.size(48.dp).clip(CircleShape).background(Tokens.ink), contentAlignment = Alignment.Center) {
            Icon(Icons.Outlined.Add, null, tint = Color.White)
        }
        Spacer(Modifier.height(12.dp))
        Text("Add a cat", style = Type.headline)
    }
}

/** Where the reading happens, as one slim card: Gemini Nano on this phone, or the cloud. */
@Composable
fun BrainTile(status: NanoStatus, onClick: () -> Unit) {
    val (title, body, icon) = when (status) {
        NanoStatus.AVAILABLE -> Triple("Gemini Nano is ready", "Photos and notes are read on this phone first, cloud only if needed.", Icons.Outlined.PhoneAndroid)
        NanoStatus.DOWNLOADABLE -> Triple("Gemini Nano can be added", "Download it in Settings to read on this phone. Until then, the cloud does it.", Icons.Outlined.CloudOff)
        NanoStatus.DOWNLOADING -> Triple("Adding Gemini Nano…", "The cloud reads photos until it's ready.", Icons.Outlined.CloudOff)
        NanoStatus.CHECKING -> Triple("Checking this phone…", "Looking for Gemini Nano.", Icons.Outlined.Cloud)
        NanoStatus.UNAVAILABLE -> Triple("Using cloud AI", "This phone has no Gemini Nano, so the AI steps run in the cloud.", Icons.Outlined.Cloud)
    }
    Row(Modifier.card(12.dp).clickable(onClick = onClick), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Box(Modifier.size(48.dp).clip(CircleShape).background(if (status == NanoStatus.AVAILABLE) Tokens.calmTint else Tokens.peach),
            contentAlignment = Alignment.Center) { Icon(icon, null, tint = Tokens.ink) }
        Column(Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
            Text("TwoBrain · Android", style = Type.footStrong)
            Text(title, style = Type.headline)
            Text(body, style = Type.sub.copy(color = Tokens.ink3))
        }
        Icon(Icons.AutoMirrored.Outlined.KeyboardArrowRight, null, tint = Tokens.ink3)
    }
}

@Composable
private fun StartProblem(text: String, vm: MainViewModel) {
    Column(Modifier.card(20.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Text("Not connected", style = Type.headline)
        Text(text, style = Type.body.copy(color = Tokens.ink2))
        PrimaryButton("Try again") { vm.start() }
        // Judges and anyone without a registered device can still see the whole flow.
        QuietButton("Try sample data") { vm.useSample(true) }
    }
}

@Composable
private fun HomeSkeleton() {
    Column(verticalArrangement = Arrangement.spacedBy(24.dp)) {
        Skeleton(Modifier.fillMaxWidth().padding(top = 16.dp), 152.dp, Tokens.heroRadius)
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) { repeat(3) { Skeleton(Modifier.width(96.dp), 44.dp, 24.dp) } }
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Skeleton(Modifier.weight(1f), 256.dp, Tokens.cardRadius)
            Skeleton(Modifier.weight(1f), 288.dp, Tokens.cardRadius)
        }
    }
}

/** "Today", "Yesterday" or "Thu 26 Nov". */
fun dayLabel(ms: Long): String {
    val c = Calendar.getInstance()
    val today = c.get(Calendar.YEAR) * 1000 + c.get(Calendar.DAY_OF_YEAR)
    c.timeInMillis = ms
    val day = c.get(Calendar.YEAR) * 1000 + c.get(Calendar.DAY_OF_YEAR)
    return when (today - day) {
        0 -> "Today"
        1 -> "Yesterday"
        else -> java.text.SimpleDateFormat("EEE d MMM", java.util.Locale.UK).format(java.util.Date(ms))
    }
}
