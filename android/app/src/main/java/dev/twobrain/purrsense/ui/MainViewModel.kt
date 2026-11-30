package dev.twobrain.purrsense.ui

import android.app.Application
import android.content.Context
import android.graphics.Bitmap
import android.util.Log
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import dev.twobrain.purrsense.AppMode
import dev.twobrain.purrsense.ai.CatBrain
import dev.twobrain.purrsense.ai.CatEmbedder
import dev.twobrain.purrsense.ai.NanoStatus
import dev.twobrain.purrsense.data.Analysis
import dev.twobrain.purrsense.data.AppConfig
import dev.twobrain.purrsense.data.Brain
import dev.twobrain.purrsense.data.Cat
import dev.twobrain.purrsense.data.DeepCheck
import dev.twobrain.purrsense.data.Grimace
import dev.twobrain.purrsense.data.Limits
import dev.twobrain.purrsense.data.NoteCheck
import dev.twobrain.purrsense.data.NotScored
import dev.twobrain.purrsense.data.OwnerAnswer
import dev.twobrain.purrsense.data.OwnerQuestion
import dev.twobrain.purrsense.data.PhoneStore
import dev.twobrain.purrsense.data.PhotoCheck
import dev.twobrain.purrsense.data.PhotoPrint
import dev.twobrain.purrsense.data.PhotoStore
import dev.twobrain.purrsense.data.Reading
import dev.twobrain.purrsense.data.RemoteConfigService
import dev.twobrain.purrsense.data.Repository
import dev.twobrain.purrsense.data.BrainService
import dev.twobrain.purrsense.data.DataStore
import dev.twobrain.purrsense.data.SampleBrain
import dev.twobrain.purrsense.data.SampleStore
import dev.twobrain.purrsense.data.TraceStep
import dev.twobrain.purrsense.data.Triage
import dev.twobrain.purrsense.data.UsualFace
import dev.twobrain.purrsense.data.Verdict
import dev.twobrain.purrsense.data.catSigns
import dev.twobrain.purrsense.data.notScored
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeout
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

enum class Tab { HOME, SCAN, HISTORY, LEARN }

/** Where a scan is. Shown as one full page over the tabs. Port of iOS `ScanPhase`. */
sealed interface ScanPhase {
    data object Reading : ScanPhase
    /** The score is high: a second photo has to agree. [note]: why the last try did not count. */
    data class NeedSecond(val analysis: Analysis, val note: String?) : ScanPhase
    /** The photo looks like a sick cat: ask its owner. */
    data class Asking(val questions: List<OwnerQuestion>, val name: String) : ScanPhase
    data class Done(val analysis: Analysis) : ScanPhase
    /** No pain score, why, and any signs that were seen all the same. */
    data class NotScoredPhase(val why: NotScored, val signs: List<String>) : ScanPhase
    data class Failed(val why: String) : ScanPhase
}

/** The steps a reader sees while a scan runs, in order. */
enum class ScanStep(val label: String, val hint: String) {
    FACE("Reading the face", "Mood and the five face areas"),
    WHO("Finding out who it is", "Compared by photo, on this phone"),
    NOTE("Writing a note", "Gemini Nano first, cloud if needed"),
    DEEP("Taking a closer look", "Runs because the score or signs call for it"),
}

/** A photo on its way to becoming a cat, on the "add a cat" page. */
data class CatDraft(
    val photo: Bitmap,
    val appearance: String = "",
    val embedding: List<Float> = emptyList(),
    val looking: Boolean = true,
    val problem: String? = null,
)

/** A page over the tabs. System back closes it. */
sealed interface Page {
    data class CatDetail(val catId: String) : Page
    data class ReadingDetail(val reading: Reading) : Page
    data object Settings : Page
    data class UsualFaceEditor(val catId: String) : Page
}

data class UiState(
    val ready: Boolean = false,
    val startProblem: String? = null,
    val onDevice: NanoStatus = NanoStatus.CHECKING,
    val downloadProblem: String? = null,
    val tab: Tab = Tab.HOME,
    val pages: List<Page> = emptyList(),
    val cats: List<Cat> = emptyList(),
    /** Newest first, by cat id; "unknown" holds scans that matched no cat. */
    val readings: Map<String, List<Reading>> = emptyMap(),
    val readingsLoaded: Boolean = false,
    val historyProblem: Boolean = false,
    val trends: Map<String, Pair<String, Brain>> = emptyMap(),
    val trendFailed: Set<String> = emptySet(),
    val threshold: Int = 4,
    // The scan, over everything else.
    val scanning: Boolean = false,
    val phase: ScanPhase = ScanPhase.Reading,
    val step: ScanStep = ScanStep.FACE,
    /** The trace so far, so the scan page shows each step's brain as it runs. */
    val liveTrace: List<TraceStep> = emptyList(),
    val photo: Bitmap? = null,
    val deepMissed: Boolean = false,
    val triage: Triage? = null,
    val draft: CatDraft? = null,
    /** Bumped when a usual face changes, so screens read it again. */
    val usualVersion: Int = 0,
    /** Made-up cats and canned results, said on every screen. */
    val isSample: Boolean = false,
    /** Whether real Firebase can be used (google-services.json was in the build). */
    val canLeaveSample: Boolean = true,
) {
    fun cat(id: String) = cats.firstOrNull { it.id == id }
    /** The readings that count: the others stay in the list, without a number. */
    fun scored(catId: String) = readings[catId].orEmpty().filter { it.notScored == null }
    fun latest(cat: Cat) = scored(cat.id).firstOrNull()
    val everyReading: List<Reading> get() = readings.values.flatten().sortedByDescending { it.createdAt }
    fun worried(cat: Cat) = latest(cat)?.verdict(threshold) == Verdict.PAIN
    /** Cats whose newest reading says possible pain, worst first. */
    val worries: List<Pair<Cat, Reading>>
        get() = cats.mapNotNull { c -> latest(c)?.let { c to it } }
            .filter { it.second.verdict(threshold) == Verdict.PAIN }
            .sortedByDescending { it.second.painScore }
    /** The cat on Home's big card: the one read last, else the first. */
    val homeCat: Cat? get() = cats.filter { latest(it) != null }.maxByOrNull { latest(it)!!.createdAt } ?: cats.firstOrNull()
    fun colorIndex(cat: Cat) = cats.indexOfFirst { it.id == cat.id }.coerceAtLeast(0)
}

class MainViewModel(app: Application) : AndroidViewModel(app) {
    private lateinit var repo: DataStore
    val photos = PhotoStore(app)
    var phone = PhoneStore(app.getSharedPreferences("purrsense", Context.MODE_PRIVATE))
        private set
    private lateinit var brain: BrainService
    /** The user picked "Try sample data". Without Firebase the app is always in sample mode. */
    private var sampleChosen = false
    /** Null if the embedding model failed to load: identification then falls back to text. */
    private var embedder: CatEmbedder? = null
    private var config = AppConfig()
    private var uid: String = ""

    /** The first of two photos, while the second is awaited. */
    private data class First(val analysis: Analysis, val photo: Bitmap, val print: Long)
    private var first: First? = null
    private data class AfterAsking(val phase: ScanPhase, val readingIds: List<String>, val pain: Boolean)
    private var afterAsking: AfterAsking? = null
    private var original: Bitmap? = null
    private var scanJob: Job? = null
    private var draftJob: Job? = null

    private val _state = MutableStateFlow(UiState())
    val state: StateFlow<UiState> = _state

    init { start() }

    fun start() = viewModelScope.launch {
        val sample = sampleChosen || !AppMode.firebaseReady
        scanJob?.cancel()
        first = null
        _state.value = UiState(isSample = sample, canLeaveSample = AppMode.firebaseReady, tab = _state.value.tab)
        photos.sample = sample
        runCatching {
            if (sample) {
                config = AppConfig()
                brain = SampleBrain(config)
                repo = SampleStore()
                embedder = null
                // Usual faces and answers given on sample cats never mix with real ones.
                val prefs = getApplication<Application>().getSharedPreferences("purrsense-sample", Context.MODE_PRIVATE)
                prefs.edit().clear().apply()
                phone = PhoneStore(prefs)
            } else {
                config = RemoteConfigService.load()
                brain = CatBrain(config)
                repo = Repository()
                phone = PhoneStore(getApplication<Application>().getSharedPreferences("purrsense", Context.MODE_PRIVATE))
                embedder = runCatching { CatEmbedder(getApplication()) }
                    .onFailure { Log.w(TAG, "Embedder unavailable: ${it.message}") }
                    .getOrNull()
            }
            uid = repo.ensureSignedIn()
            val cats = repo.listCats(uid)
            _state.update { it.copy(ready = true, cats = cats, threshold = config.grimaceThreshold) }
            launch { _state.update { it.copy(onDevice = brain.onDeviceStatus()) } }
            loadReadings()
        }.onFailure { e ->
            Log.e(TAG, "Start failed", e) // the screen says it plainly; logcat keeps the cause
            _state.update { it.copy(startProblem = "PurrSense could not connect. The first start needs the internet.") }
        }
    }

    suspend fun loadReadings() {
        val s = _state.value
        val all = mutableMapOf<String, List<Reading>>()
        var failed = false
        for (id in s.cats.map { it.id } + Limits.UNKNOWN_CAT) {
            all[id] = runCatching {
                repo.recentReadings(uid, id).map { r -> r.copy(notScored = phone.notScored(r.id)) }
            }.getOrElse { failed = true; s.readings[id].orEmpty() }
        }
        _state.update { it.copy(readings = all, readingsLoaded = true, historyProblem = failed) }
    }

    fun refresh() = viewModelScope.launch { loadReadings() }

    /** "Try sample data": the whole app on made-up cats, with no Firebase and no device registration. */
    fun useSample(on: Boolean) {
        sampleChosen = on
        _state.update { it.copy(pages = emptyList()) }
        start()
    }

    /** A sample scan needs no photo: it uses the bundled photo of the next scripted cat. */
    fun sampleScan() {
        val b = brain as? SampleBrain ?: return
        photos.asset(b.upcoming.photo)?.let { scan(it) }
    }

    /** The sample's second photo is the same scan again. */
    fun sampleSecond() {
        val b = brain as? SampleBrain ?: return
        b.next = (b.next - 1).coerceAtLeast(0)
        photos.asset(b.upcoming.photo)?.let { secondPhoto(it) }
    }

    // ---------------------------------------------------------------- navigation

    fun selectTab(t: Tab) = _state.update { it.copy(tab = t, pages = if (t == it.tab) emptyList() else it.pages) }
    fun open(p: Page) = _state.update { it.copy(pages = it.pages + p) }
    fun back() = _state.update { it.copy(pages = it.pages.dropLast(1)) }

    fun downloadModel() = viewModelScope.launch {
        _state.update { it.copy(downloadProblem = null) }
        runCatching {
            brain.downloadOnDeviceModel().collect { s -> _state.update { it.copy(onDevice = s) } }
            _state.update { it.copy(onDevice = brain.onDeviceStatus()) }
        }.onFailure { e ->
            if (e is CancellationException) throw e
            _state.update { it.copy(downloadProblem = "Download failed: ${e.message}", onDevice = NanoStatus.DOWNLOADABLE) }
        }
    }

    // ---------------------------------------------------------------- scan

    fun scan(photo: Bitmap) {
        first = null
        afterAsking = null
        _state.update { it.copy(triage = null) }
        begin(photo)
    }

    /** The photo that has to agree with the first one. */
    fun secondPhoto(photo: Bitmap) {
        val f = first ?: return scan(photo)
        if (!_state.value.isSample && PhotoPrint.same(f.print, PhotoPrint.of(photo))) {
            return askAgain(f, "That's the same photo. Take a new one.")
        }
        begin(photo)
    }

    private fun begin(photo: Bitmap) {
        scanJob?.cancel()
        original = photo
        _state.update {
            it.copy(photo = photo, deepMissed = false, step = ScanStep.FACE, phase = ScanPhase.Reading,
                scanning = true, liveTrace = emptyList())
        }
        scanJob = viewModelScope.launch { analyze(photo) }
    }

    fun scanAgain() {
        val o = original ?: return
        if (first == null) scan(o) else begin(o)
    }

    /** No second photo: the first is kept, as not confirmed. */
    fun skipSecond() {
        val f = first ?: return closeScan()
        first = null
        _state.update { it.copy(photo = f.photo) }
        finish(f.analysis, listOf(f.analysis to f.photo))
    }

    fun closeScan() {
        scanJob?.cancel()
        first?.let { f -> // a high score is not lost because the page was closed
            first = null
            save(f.analysis, f.photo)
            viewModelScope.launch { loadReadings() }
        }
        _state.update { it.copy(scanning = false) }
    }

    fun answered(answers: Map<OwnerQuestion, OwnerAnswer>) {
        val next = afterAsking ?: return
        afterAsking = null
        val t = Triage.of(answers, next.pain)
        next.readingIds.forEach { phone.saveTriage(t, it) }
        _state.update { it.copy(triage = t, phase = next.phase) }
    }

    /** Shows a result, after a few questions when the cat looks sick. */
    private fun present(next: ScanPhase, name: String, signs: List<String>, high: Boolean, pain: Boolean, ids: List<String>) {
        if (!high && signs.isEmpty()) return show(next)
        afterAsking = AfterAsking(next, ids, pain)
        show(ScanPhase.Asking(OwnerQuestion.askedFor(signs), name))
    }

    private fun save(a: Analysis, photo: Bitmap): String {
        val id = repo.saveReading(uid, a)
        photos.saveForReading(photo, id)
        a.matchedCat?.let { c -> _state.update { it.copy(trends = it.trends - c.id) } }
        return id
    }

    /** Saves the photos of a scan (one, or two that were compared) and shows the last. */
    private fun finish(a: Analysis, shots: List<Pair<Analysis, Bitmap>>) {
        val ids = shots.map { (an, p) -> save(an, p) }
        val high = shots.any { it.first.painScore >= config.grimaceThreshold }
        val signs = shots.flatMap { it.first.quick.catSigns }.distinct().sorted()
        present(ScanPhase.Done(a), a.matchedCat?.name ?: NoteCheck.ANY_CAT, signs, high, a.check == PhotoCheck.AGREE, ids)
        viewModelScope.launch { loadReadings() }
    }

    /** Full pipeline: See -> Who -> second photo if high -> Care -> (rules) -> Deep Check -> save. */
    private suspend fun analyze(photo: Bitmap) {
        val trace = mutableListOf<TraceStep>()
        fun publish() = _state.update { it.copy(liveTrace = trace.toList()) }
        try {
            var quick = brain.quickRead(photo, trace)
            publish()
            if (!quick.cat) {
                Log.i(TAG, "Scan failed: no cat face found")
                return failed("No cat face found. Try a clear photo from the front.")
            }
            quick.notScored?.let { why ->
                Log.i(TAG, "Not scored: $why")
                return unfit(why, quick.catSigns, photo)
            }
            coroutineContextActive()

            val firstNow = first
            var cat = firstNow?.analysis?.matchedCat
            if (firstNow == null) {
                move(ScanStep.WHO)
                val t0 = System.currentTimeMillis()
                val embedding = embed(photo)
                if (embedding != null) {
                    trace += TraceStep("Photo embedding", Brain.ON_DEVICE, System.currentTimeMillis() - t0)
                    quick = quick.copy(embedding = embedding)
                }
                cat = brain.identify(embedding, quick.appearance, _state.value.cats, trace)
                publish()
            }

            // Only what goes beyond the cat's usual face counts, for the note and the Deep Check too.
            val usual = phone.usualFace(cat?.id)
            val seen = quick.copy(fgs = quick.fgs.beyond(usual))
            val score = seen.fgs.painScore(config.painOffset)
            val high = score >= config.grimaceThreshold
            val name = cat?.name ?: NoteCheck.ANY_CAT
            fun analysis(note: String, deep: DeepCheck?, check: PhotoCheck): Analysis {
                val base = Analysis(quick, cat, note, deep, trace.toList(), config.grimaceThreshold, config.painOffset,
                    check, firstNow?.analysis?.painScore, usual)
                val extra = listOfNotNull(UsualFace.step(base.usualTaken), check.step).map { TraceStep(it, Brain.RULES, 0) }
                return base.copy(trace = base.trace + extra)
            }

            // A first high score waits for a second photo. Nothing is called pain yet.
            if (high && firstNow == null) {
                move(ScanStep.NOTE)
                val note = brain.careNote(name, seen, trace)
                publish()
                coroutineContextActive()
                val a = analysis(note, null, PhotoCheck.SINGLE)
                first = First(a, photo, PhotoPrint.of(photo))
                Log.i(TAG, "Second photo needed: ${a.painScore}")
                return show(ScanPhase.NeedSecond(a, null))
            }

            move(ScanStep.NOTE)
            val note = brain.careNote(name, seen, trace)
            publish()
            val check = firstNow?.let { PhotoCheck.compare(it.analysis.painScore, score, config.grimaceThreshold) } ?: PhotoCheck.SINGLE

            var deep: DeepCheck? = null
            if (check != PhotoCheck.DISAGREE && brain.needsDeepCheck(seen)) {
                coroutineContextActive()
                trace += TraceStep("Escalate? pain $score ≥ ${config.grimaceThreshold} or signs", Brain.RULES, 0)
                move(ScanStep.DEEP)
                publish()
                // Given 30 seconds: a busy server must not hold back the reading there already is.
                deep = try {
                    val steps = mutableListOf<TraceStep>()
                    withTimeout(30_000) { brain.deepCheck(photo, steps) }.also { trace += steps }
                } catch (e: TimeoutCancellationException) {
                    Log.w(TAG, "Deep Check timed out"); _state.update { it.copy(deepMissed = true) }; null
                } catch (e: CancellationException) {
                    throw e
                } catch (e: Exception) {
                    Log.w(TAG, "Deep Check failed: ${e.message}") // offline or busy: the first reading still stands
                    _state.update { it.copy(deepMissed = true) }; null
                }
                publish()
            }
            coroutineContextActive() // closed early: nothing is saved

            val a = analysis(note, deep, check)
            val shots = mutableListOf(a to photo)
            if (firstNow != null) {
                // The first photo is saved with the same outcome as the second.
                val fa = firstNow.analysis.copy(check = check, trace = firstNow.analysis.trace + listOfNotNull(check.step).map { TraceStep(it, Brain.RULES, 0) })
                shots.add(0, fa to firstNow.photo)
                first = null
                Log.i(TAG, "Two photos: $check")
            }
            finish(a, shots)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            Log.e(TAG, "Scan failed", e)
            val text = e.toString()
            val busy = listOf("429", "500", "503", "quota", "high demand", "overloaded").any { text.contains(it, ignoreCase = true) }
            failed(if (busy) "The AI is busy. Wait a minute and try again."
                   else "That photo could not be read. Check your connection and try again.")
        }
    }

    private suspend fun coroutineContextActive() = kotlin.coroutines.coroutineContext.ensureActive()

    /** Back to the first photo, whose score is on the page. */
    private fun askAgain(f: First, note: String) {
        original = null
        _state.update { it.copy(photo = f.photo, phase = ScanPhase.NeedSecond(f.analysis, note)) }
    }

    /** A photo that can't be scored. As a second photo it just doesn't count. */
    private fun unfit(why: NotScored, signs: List<String>, photo: Bitmap) {
        first?.let { return askAgain(it, "${why.title}. ${why.advice}") }
        present(ScanPhase.NotScoredPhase(why, signs), NoteCheck.ANY_CAT, signs, high = false, pain = false, ids = emptyList())
    }

    private fun failed(why: String) {
        first?.let { return askAgain(it, why) }
        show(ScanPhase.Failed(why))
    }

    private fun move(s: ScanStep) = _state.update { it.copy(step = s) }
    private fun show(p: ScanPhase) = _state.update { it.copy(phase = p) }

    // ---------------------------------------------------------------- add a cat

    fun startAddCat(photo: Bitmap) {
        _state.update { it.copy(draft = CatDraft(photo)) }
        draftJob?.cancel()
        draftJob = viewModelScope.launch {
            if (_state.value.isSample) { // nothing is read, so nothing is filled in
                kotlinx.coroutines.delay(800)
                _state.update { s -> s.copy(draft = s.draft?.copy(looking = false)) }
                return@launch
            }
            var appearance = ""
            var embedding = emptyList<Float>()
            var problem: String? = null
            try {
                val quick = brain.quickRead(photo, mutableListOf())
                if (quick.cat) {
                    appearance = quick.appearance.take(Limits.APPEARANCE)
                    embedding = embed(photo).orEmpty()
                } else {
                    problem = "No cat found in that photo. Try another one."
                }
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                Log.w(TAG, "Add cat read failed", e)
                problem = "That photo could not be read. Check your connection and try again."
            }
            _state.update { s ->
                s.copy(draft = s.draft?.copy(appearance = appearance, embedding = embedding, problem = problem, looking = false))
            }
        }
    }

    /** From a result that matched no cat: everything needed is already known. */
    fun addCatFrom(a: Analysis) {
        val photo = _state.value.photo ?: return
        closeScan()
        _state.update {
            it.copy(draft = CatDraft(photo, a.quick.appearance.take(Limits.APPEARANCE), a.quick.embedding, looking = false))
        }
    }

    fun cancelDraft() { draftJob?.cancel(); _state.update { it.copy(draft = null) } }

    fun saveCat(name: String, appearance: String) {
        val d = _state.value.draft ?: return
        val cat = repo.addCat(uid, name.trim().take(Limits.NAME), appearance.trim().take(Limits.APPEARANCE), d.embedding)
        photos.save(d.photo, cat.id)
        _state.update { it.copy(cats = it.cats + cat, readings = it.readings + (cat.id to emptyList()), draft = null) }
    }

    // ---------------------------------------------------------------- usual face

    fun usualFace(catId: String): Grimace? = phone.usualFace(catId)

    fun saveUsualFace(catId: String, g: Grimace) {
        phone.saveUsualFace(g, catId)
        _state.update { it.copy(usualVersion = it.usualVersion + 1, pages = it.pages.dropLast(1)) }
    }

    // ---------------------------------------------------------------- trend

    fun loadTrend(cat: Cat) = viewModelScope.launch {
        val s = _state.value
        val list = s.scored(cat.id)
        if (s.trends.containsKey(cat.id) || list.isEmpty() || !::brain.isInitialized) return@launch
        val fmt = SimpleDateFormat("EEE d MMM", Locale.UK)
        val lines = list.take(10).map { r ->
            "${fmt.format(Date(r.createdAt))}: mood ${r.mood}, pain ${r.painScore}/10" +
                if (r.signs.isNotEmpty()) ", signs: ${r.signs.joinToString()}" else ""
        }
        _state.update { it.copy(trendFailed = it.trendFailed - cat.id) }
        runCatching { brain.trend(cat.name, lines) }
            .onSuccess { t -> _state.update { it.copy(trends = it.trends + (cat.id to t)) } }
            .onFailure { e -> if (e is CancellationException) throw e; _state.update { it.copy(trendFailed = it.trendFailed + cat.id) } }
    }

    /** On-device photo embedding off the main thread; null if the model isn't available. */
    private suspend fun embed(photo: Bitmap): List<Float>? = withContext(Dispatchers.Default) {
        embedder?.let { e -> runCatching { e.embed(photo) }.getOrNull() }
    }

    companion object { private const val TAG = "PurrSense" }
}
