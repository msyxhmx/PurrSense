package dev.twobrain.purrsense.ui

import android.graphics.Bitmap
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.Crossfade
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CenterFocusWeak
import androidx.compose.material.icons.outlined.History
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.MenuBook
import androidx.compose.material3.Icon
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.shadow
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.unit.dp

/** The two ways to get a photo, from MainActivity. */
class PhotoSources(val pick: ((Bitmap) -> Unit) -> Unit, val take: ((Bitmap) -> Unit) -> Unit)

val LocalPhotos = staticCompositionLocalOf<PhotoSources> { error("No photo sources") }

@Composable
fun PurrSenseRoot(vm: MainViewModel, pickPhoto: ((Bitmap) -> Unit) -> Unit, takePhoto: ((Bitmap) -> Unit) -> Unit) {
    val state by vm.state.collectAsState()
    PurrSenseTheme {
        CompositionLocalProvider(LocalPhotos provides PhotoSources(pickPhoto, takePhoto)) {
            Surface(Modifier.fillMaxSize(), color = Tokens.page) {
                Box(Modifier.fillMaxSize()) {
                    val page = state.pages.lastOrNull()
                    // System back: the scan first, then a new cat, then a page, then Home.
                    BackHandler(enabled = state.tab != Tab.HOME && page == null) { vm.selectTab(Tab.HOME) }
                    BackHandler(enabled = page != null) { vm.back() }

                    Crossfade(state.tab, label = "tab") { tab ->
                        when (tab) {
                            Tab.HOME -> HomeScreen(state, vm)
                            Tab.SCAN -> ScanTab(state, vm)
                            Tab.HISTORY -> HistoryScreen(state, vm)
                            Tab.LEARN -> LearnScreen()
                        }
                    }
                    if (page == null) {
                        TabBar(state.tab, vm::selectTab, Modifier.align(Alignment.BottomCenter))
                    }
                    page?.let { p ->
                        Box(Modifier.fillMaxSize().background(Tokens.page)) {
                            when (p) {
                                is Page.CatDetail -> CatDetailScreen(p.catId, state, vm)
                                is Page.ReadingDetail -> ReadingScreen(p.reading, state, vm)
                                Page.Settings -> SettingsScreen(state, vm)
                                is Page.UsualFaceEditor -> UsualFaceEditor(p.catId, state, vm)
                            }
                        }
                    }
                    state.draft?.let { d ->
                        BackHandler { vm.cancelDraft() }
                        Box(Modifier.fillMaxSize().background(Tokens.page)) { AddCatScreen(d, vm) }
                    }
                    AnimatedVisibility(state.scanning, enter = fadeIn(), exit = fadeOut()) {
                        BackHandler { vm.closeScan() }
                        Box(Modifier.fillMaxSize().background(Tokens.page)) { ScanFlow(state, vm) }
                    }
                }
            }
        }
    }
}

/** A white capsule; the tab you are on is an orange one with its name (iOS `TabBar`). */
@Composable
fun TabBar(tab: Tab, select: (Tab) -> Unit, modifier: Modifier = Modifier) {
    fun look(t: Tab): Pair<String, ImageVector> = when (t) {
        Tab.HOME -> "Home" to Icons.Outlined.Home
        Tab.SCAN -> "Scan" to Icons.Outlined.CenterFocusWeak
        Tab.HISTORY -> "History" to Icons.Outlined.History
        Tab.LEARN -> "Learn" to Icons.Outlined.MenuBook
    }
    Row(
        modifier.navigationBarsPadding().padding(bottom = 12.dp)
            .shadow(16.dp, CircleShape, ambientColor = Tokens.ink.copy(alpha = 0.1f), spotColor = Tokens.ink.copy(alpha = 0.1f))
            .clip(CircleShape).background(Tokens.paper).padding(8.dp),
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Tab.entries.forEach { t ->
            val on = t == tab
            val (name, icon) = look(t)
            Row(
                Modifier.heightIn(min = Tokens.control).widthIn(min = Tokens.control).clip(CircleShape)
                    .background(if (on) Tokens.accent else Color.Transparent)
                    .clickable(role = Role.Tab) { select(t) }
                    .semantics { contentDescription = name }
                    .padding(horizontal = if (on) 24.dp else 0.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
            ) {
                Icon(icon, null, tint = if (on) Color.White else Tokens.ink)
                if (on) { Spacer(Modifier.width(8.dp)); Text(name, style = Type.headline.copy(color = Color.White)) }
            }
        }
    }
}
