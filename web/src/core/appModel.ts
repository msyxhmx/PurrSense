// Port of ios/PurrSense/Views/AppModel.swift: start-up, readings, and the scan flow
// (cat check -> read the face -> who -> second photo if high -> care note -> rules -> Deep Check -> save).
// Framework-free, so the whole flow can be tested with the sample brain and store.

import {
  analysisPainScore, analysisUsualTaken, beyond, defaultConfig, grimaceTotal, Limits, painScore,
  type Analysis, type AppConfig, type Brain, type Cat, type DeepCheck, type QuickRead, type Reading, type TraceStep,
} from './models'
import { askedQuestions, triage as makeTriage, TriageStore, type Answers, type OwnerQuestion, type Triage } from './ownerCheck'
import { comparePhotos, photoCheckStep, samePhoto, type PhotoCheck } from './photoCheck'
import { catSigns, notScoredAdvice, notScoredReason, notScoredTitle, NotScoredStore, type NotScored } from './scorability'
import type { BrainService, ChromeAI, DataStore, PhotoKeeper, ScanPhoto } from './services'
import { SampleBrain } from './sampleData'
import { UsualFace } from './usualFace'
import { readingVerdict } from './verdict'

export type ScanStep = 'face' | 'who' | 'note' | 'deep'

export type FailReason = 'noCat' | 'busy' | 'other'

export type ScanPhase =
  | { kind: 'reading' }
  /** The score is high: a second photo has to agree. `note`: why the last try did not count. */
  | { kind: 'needSecond'; analysis: Analysis; note: string | null }
  /** The photo looks like a sick cat: ask its owner. */
  | { kind: 'asking'; questions: OwnerQuestion[]; name: string }
  | { kind: 'done'; analysis: Analysis }
  /** No pain score, why, and any signs that were seen all the same. */
  | { kind: 'notScored'; reason: NotScored; signs: string[]; onDevice: boolean }
  | { kind: 'failed'; message: string; reason: FailReason; trace: TraceStep[] }

export interface ComparedPhotos {
  first: { photo: ScanPhoto; score: number }
  second: { photo: ScanPhoto; score: number }
}

export interface AppState {
  ready: boolean
  startProblem: string | null
  chromeAI: ChromeAI
  downloadProgress: number | null
  cats: Cat[]
  /** Newest first, by cat id; "unknown" holds scans that matched no cat. */
  readings: Record<string, Reading[]>
  readingsLoaded: boolean
  historyProblem: boolean
  trends: Record<string, [string, Brain]>
  trendFailed: Record<string, boolean>
  scanning: boolean
  phase: ScanPhase
  step: ScanStep
  /** The steps so far, as they happen. */
  liveTrace: TraceStep[]
  /** Whether this scan will need a Deep Check (known once the face is read). */
  deepExpected: boolean | null
  photo: ScanPhoto | null
  /** This scan called for a Deep Check that did not arrive. */
  deepMissed: boolean
  triage: Triage | null
  compared: ComparedPhotos | null
  /** The cat the scan was started for ("Scan Kopi"), if any. */
  usualVersion: number
}

export interface AppDeps {
  isSample: boolean
  store: DataStore
  makeBrain: (config: AppConfig) => BrainService
  loadConfig?: () => Promise<AppConfig>
  photos?: PhotoKeeper
  /** Default 30 s, as on iOS. */
  deepTimeoutMs?: number
  log?: (...args: unknown[]) => void
}

const initialState = (): AppState => ({
  ready: false, startProblem: null, chromeAI: 'checking', downloadProgress: null, cats: [], readings: {},
  readingsLoaded: false, historyProblem: false, trends: {}, trendFailed: {}, scanning: false,
  phase: { kind: 'reading' }, step: 'face', liveTrace: [], deepExpected: null, photo: null, deepMissed: false,
  triage: null, compared: null, usualVersion: 0,
})

class Cancelled extends Error {}

export class AppModel {
  state: AppState = initialState()
  config: AppConfig = defaultConfig()
  brain: BrainService | null = null
  private uid = ''
  private listeners = new Set<() => void>()
  private scanToken = 0
  private original: ScanPhoto | null = null
  private first: { analysis: Analysis; photo: ScanPhoto; print: bigint | null } | null = null
  private afterAsking: { phase: ScanPhase; readingIds: string[]; pain: boolean } | null = null
  private log: (...args: unknown[]) => void

  constructor(private deps: AppDeps) {
    this.log = deps.log ?? ((...a) => console.info('[PurrSense]', ...a))
  }

  get isSample() { return this.deps.isSample }
  get threshold() { return this.config.grimaceThreshold }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn)
    return () => this.listeners.delete(fn)
  }
  getState = () => this.state
  private set(p: Partial<AppState>) {
    this.state = { ...this.state, ...p }
    this.listeners.forEach((l) => l())
  }

  // MARK: - Start

  async start() {
    this.set({ startProblem: null })
    try {
      if (!this.deps.isSample && this.deps.loadConfig) this.config = await this.deps.loadConfig()
      this.brain = this.deps.makeBrain(this.config)
      this.brain.chromeAI().then((s) => this.set({ chromeAI: s })).catch(() => this.set({ chromeAI: 'cloud' }))
      this.uid = await this.deps.store.ensureSignedIn()
      const cats = await this.deps.store.listCats(this.uid)
      this.set({ cats, ready: true })
      await this.loadReadings()
    } catch (e) {
      this.log('Start failed:', e)
      this.set({ startProblem: 'PurrSense could not connect. The first start needs the internet.' })
    }
  }

  async loadReadings() {
    const all: Record<string, Reading[]> = {}
    let failed = false
    for (const id of [...this.state.cats.map((c) => c.id), Limits.unknownCat]) {
      try {
        const list = await this.deps.store.recentReadings(this.uid, id, 60)
        all[id] = list.map((r) => ({ ...r, notScored: r.notScored ?? NotScoredStore.reason(r.id) }))
      } catch (e) {
        this.log('Readings failed:', id, e)
        failed = true
        all[id] = this.state.readings[id] ?? []
      }
    }
    this.set({ readings: all, readingsLoaded: true, historyProblem: failed })
  }

  async downloadOnDevice() {
    if (!this.brain?.downloadOnDevice) return
    this.set({ chromeAI: 'downloading', downloadProgress: 0 })
    try {
      await this.brain.downloadOnDevice((p) => this.set({ downloadProgress: p }))
      this.set({ chromeAI: await this.brain.chromeAI(), downloadProgress: null })
    } catch (e) {
      this.log('Download failed:', e)
      this.set({ chromeAI: await this.brain.chromeAI().catch(() => 'cloud' as const), downloadProgress: null })
    }
  }

  // MARK: - Looking things up

  cat(id: string) { return this.state.cats.find((c) => c.id === id) ?? null }
  /** The readings that count: the others stay in the list, without a number. */
  scored(catId: string) { return (this.state.readings[catId] ?? []).filter((r) => !r.notScored) }
  latest(cat: Cat) { return this.scored(cat.id)[0] ?? null }
  everyReading() { return Object.values(this.state.readings).flat().sort((a, b) => b.createdAt - a.createdAt) }
  /** Cats whose newest reading says possible pain, worst first. */
  worries() {
    return this.state.cats
      .flatMap((c) => { const r = this.latest(c); return r ? [{ cat: c, reading: r }] : [] })
      .filter((x) => readingVerdict(x.reading, this.threshold) === 'pain')
      .sort((a, b) => b.reading.painScore - a.reading.painScore)
  }

  // MARK: - Scan

  scan(photo: ScanPhoto) {
    this.first = null
    this.afterAsking = null
    this.set({ triage: null, compared: null })
    this.begin(photo)
  }

  /** The photo that has to agree with the first one. */
  async secondPhoto(photo: ScanPhoto) {
    const f = this.first
    if (!f) return this.scan(photo)
    // The sample's second photo is the same scan again.
    if (this.isSample && !photo.sample && this.brain instanceof SampleBrain) photo = { ...photo, sample: this.brain.current.id }
    if (!this.isSample && this.brain) {
      const print = await this.brain.photoPrint(photo).catch(() => null)
      if (samePhoto(f.print, print)) return this.askAgain(f.analysis, f.photo, "That's the same photo. Take a new one.")
    }
    this.begin(photo)
  }

  private begin(photo: ScanPhoto) {
    const token = ++this.scanToken
    this.original = photo
    this.set({
      photo, deepMissed: false, step: 'face', phase: { kind: 'reading' }, scanning: true,
      liveTrace: [], deepExpected: null,
    })
    if (!this.isSample && this.brain) {
      this.brain.frame(photo).then((framed) => {
        if (token === this.scanToken && this.original === photo) this.set({ photo: framed })
      }).catch(() => {})
    }
    void this.analyze(photo, token)
  }

  scanAgain() {
    const o = this.original
    if (!o) return
    if (this.first) this.begin(o)
    else this.scan(o)
  }

  /** No second photo: the first is kept, as not confirmed. */
  skipSecond() {
    const f = this.first
    if (!f) return this.closeScan()
    this.first = null
    this.set({ photo: f.photo })
    this.finish(f.analysis, [{ analysis: f.analysis, photo: f.photo }])
  }

  closeScan() {
    this.scanToken++
    const f = this.first
    if (f) { // a high score is not lost because the page was closed
      this.first = null
      this.save(f.analysis, f.photo)
      void this.loadReadings()
    }
    this.set({ scanning: false })
  }

  // MARK: - Asking the owner

  answered(answers: Answers) {
    const next = this.afterAsking
    if (!next) return
    this.afterAsking = null
    const t = makeTriage(answers, next.pain)
    next.readingIds.forEach((id) => TriageStore.save(t, id))
    this.set({ triage: t, phase: next.phase })
  }

  /** Shows a result, after a few questions when the cat looks sick. */
  private present(next: ScanPhase, name: string, signs: string[], high: boolean, pain: boolean, ids: string[]) {
    if (!high && signs.length === 0) return this.show(next)
    this.afterAsking = { phase: next, readingIds: ids, pain }
    this.show({ kind: 'asking', questions: askedQuestions(signs), name })
  }

  private save(a: Analysis, photo: ScanPhoto): string {
    const id = this.deps.store.saveReading(this.uid, a.matchedCat?.id ?? Limits.unknownCat, a)
    this.deps.photos?.saveReading(id, photo)
    if (a.matchedCat) {
      const trends = { ...this.state.trends }
      delete trends[a.matchedCat.id]
      this.set({ trends })
    }
    return id
  }

  /** Saves the photos of a scan (one, or two that were compared) and shows the last. */
  private finish(a: Analysis, photos: { analysis: Analysis; photo: ScanPhoto }[]) {
    const ids = photos.map((p) => this.save(p.analysis, p.photo))
    const high = photos.some((p) => analysisPainScore(p.analysis) >= this.config.grimaceThreshold)
    const signs = [...new Set(photos.flatMap((p) => catSigns(p.analysis.quick)))].sort()
    this.present({ kind: 'done', analysis: a }, a.matchedCat?.name ?? 'your cat', signs, high, a.check === 'agree', ids)
    void this.loadReadings()
  }

  private async analyze(photo: ScanPhoto, token: number) {
    const brain = this.brain
    if (!brain) return
    const check = () => { if (token !== this.scanToken) throw new Cancelled() }
    const trace: TraceStep[] = []
    const push = trace.push.bind(trace)
    trace.push = (...items: TraceStep[]) => {
      const n = push(...items)
      if (token === this.scanToken) this.set({ liveTrace: [...trace] })
      return n
    }
    try {
      // On this computer first: a photo with no usable face is not sent anywhere.
      if (!this.isSample) {
        const why = await brain.faceCheck(photo)
        check()
        if (why) return this.unfit(why, [], true)
      }
      const quick = await brain.quickRead(photo, trace)
      check()
      if (!quick || !quick.cat) {
        this.log('Scan failed: no cat face found')
        return this.failed('No cat face found. Try a clear photo from the front.', 'noCat', trace)
      }
      const why = notScoredReason(quick)
      if (why) return this.unfit(why, catSigns(quick), false)

      let cat = this.first?.analysis.matchedCat ?? null
      if (!this.first) {
        this.move('who')
        cat = await brain.identify(quick.embedding, quick.appearance, this.state.cats, trace)
        check()
      }

      // Only what goes beyond the cat's usual face counts, for the note and the Deep Check too.
      const usual = UsualFace.of(cat?.id)
      const seen: QuickRead = { ...quick, fgs: beyond(quick.fgs, usual) }
      const score = painScore(seen.fgs, this.config.painOffset)
      const high = score >= this.config.grimaceThreshold
      const firstScore = this.first ? analysisPainScore(this.first.analysis) : undefined
      this.set({ deepExpected: this.first || !high ? brain.needsDeepCheck(seen) : false })
      const analysis = (note: string, deep: DeepCheck | null, c: PhotoCheck): Analysis => {
        const a: Analysis = {
          quick, matchedCat: cat, careNote: note, deep, trace: [...trace],
          alertThreshold: this.config.grimaceThreshold, painOffset: this.config.painOffset,
          check: c, firstScore, usual,
        }
        const u = UsualFace.step(analysisUsualTaken(a))
        if (u) a.trace.push({ step: u, brain: 'RULES', millis: 0 })
        const s = photoCheckStep(c)
        if (s) a.trace.push({ step: s, brain: 'RULES', millis: 0 })
        return a
      }

      // A first high score waits for a second photo. Nothing is called pain yet.
      if (high && !this.first) {
        this.move('note')
        const note = await brain.careNote(cat?.name ?? 'your cat', seen, trace)
        check()
        const a = analysis(note, null, 'single')
        const framed = this.state.photo ?? photo
        this.first = { analysis: a, photo: framed, print: this.isSample ? null : await brain.photoPrint(photo).catch(() => null) }
        check()
        this.log('Second photo needed:', analysisPainScore(a))
        return this.show({ kind: 'needSecond', analysis: a, note: null })
      }

      this.move('note')
      const note = await brain.careNote(cat?.name ?? 'your cat', seen, trace)
      check()
      let photoCheck: PhotoCheck = 'single'
      if (this.first) photoCheck = comparePhotos(analysisPainScore(this.first.analysis), score, this.config.grimaceThreshold)

      let deep: DeepCheck | null = null
      if (photoCheck !== 'disagree' && brain.needsDeepCheck(seen)) {
        trace.push({ step: `Escalate? pain ${score} ≥ ${this.config.grimaceThreshold} or signs`, brain: 'RULES', millis: 0 })
        this.move('deep')
        try {
          deep = await this.deepCheck(brain, photo, trace)
        } catch (e) {
          if (e instanceof Cancelled) throw e
          this.log('Deep Check failed:', e) // offline or busy: the first reading still stands
          this.set({ deepMissed: true })
        }
      }
      check() // closed early: nothing is saved

      const a = analysis(note, deep, photoCheck)
      const framed = this.state.photo ?? photo
      const photos = [{ analysis: a, photo: framed }]
      const f = this.first
      if (f) {
        // The first photo is saved with the same outcome as the second.
        const fa: Analysis = { ...f.analysis, check: photoCheck, trace: [...f.analysis.trace] }
        const s = photoCheckStep(photoCheck)
        if (s) fa.trace.push({ step: s, brain: 'RULES', millis: 0 })
        photos.unshift({ analysis: fa, photo: f.photo })
        this.first = null
        this.set({ compared: { first: { photo: f.photo, score: analysisPainScore(f.analysis) }, second: { photo: framed, score: analysisPainScore(a) } } })
        this.log('Two photos:', photoCheck)
      }
      this.finish(a, photos)
    } catch (e) {
      if (e instanceof Cancelled || token !== this.scanToken) return
      this.log('Scan failed:', e)
      const text = String((e as Error)?.message ?? e)
      const busy = ['429', '500', '503', 'quota', 'high demand', 'overloaded', 'RESOURCE_EXHAUSTED'].some((w) => text.includes(w))
      this.failed(busy ? 'The AI is busy. Wait a minute and try again.' : 'That photo could not be read. Check your connection and try again.', busy ? 'busy' : 'other', trace)
    }
  }

  /** The Deep Check, given 30 seconds: a busy server must not hold back the reading there already is. */
  private async deepCheck(brain: BrainService, photo: ScanPhoto, trace: TraceStep[]) {
    const steps: TraceStep[] = []
    let timer: ReturnType<typeof setTimeout> | undefined
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error('Deep Check timed out')), this.deps.deepTimeoutMs ?? 30_000)
    })
    try {
      const deep = await Promise.race([brain.deepCheck(photo, steps), timeout])
      trace.push(...steps)
      return deep
    } finally {
      clearTimeout(timer)
    }
  }

  /** Back to the first photo, whose score is on the page. */
  private askAgain(a: Analysis, photo: ScanPhoto, note: string) {
    this.original = null
    this.set({ photo, phase: { kind: 'needSecond', analysis: a, note } })
  }

  /** A photo that can't be scored. As a second photo it just doesn't count. */
  private unfit(why: NotScored, signs: string[], onDevice: boolean) {
    this.log('Not scored:', why, onDevice ? '(on device)' : '')
    const f = this.first
    if (f) return this.askAgain(f.analysis, f.photo, `${notScoredTitle[why]}. ${notScoredAdvice[why]}`)
    this.present({ kind: 'notScored', reason: why, signs, onDevice }, 'your cat', signs, false, false, [])
  }

  private failed(message: string, reason: FailReason, trace: TraceStep[]) {
    const f = this.first
    if (f) return this.askAgain(f.analysis, f.photo, message)
    this.show({ kind: 'failed', message, reason, trace: [...trace] })
  }

  private move(step: ScanStep) { this.set({ step }) }
  private show(phase: ScanPhase) { this.set({ phase }) }

  // MARK: - Cats

  saveCat(name: string, appearance: string, embedding: number[], photo: ScanPhoto | null): Cat {
    const cat = this.deps.store.addCat(this.uid,
      [...name.trim()].slice(0, Limits.name).join(''),
      [...appearance.trim()].slice(0, Limits.appearance).join(''),
      embedding)
    if (photo) this.deps.photos?.saveCat(cat.id, photo)
    this.set({ cats: [...this.state.cats, cat], readings: { ...this.state.readings, [cat.id]: [] } })
    return cat
  }

  setUsualFace(catId: string, g: Parameters<typeof UsualFace.save>[0]) {
    UsualFace.save(g, catId)
    this.set({ usualVersion: this.state.usualVersion + 1 })
  }

  // MARK: - Trend

  async loadTrend(cat: Cat) {
    const list = this.scored(cat.id)
    const brain = this.brain
    if (this.state.trends[cat.id] || !brain || list.length === 0) return
    const fmt = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' })
    const lines = list.slice(0, 10).map((r) =>
      `${fmt.format(new Date(r.createdAt)).replace(',', '')}: mood ${r.mood}, pain ${r.painScore}/10`
      + (r.signs.length ? `, signs: ${r.signs.join(', ')}` : ''))
    this.set({ trendFailed: { ...this.state.trendFailed, [cat.id]: false } })
    try {
      const t = await brain.trend(cat.name, lines)
      this.set({ trends: { ...this.state.trends, [cat.id]: t } })
    } catch (e) {
      this.log('Trend failed:', e)
      this.set({ trendFailed: { ...this.state.trendFailed, [cat.id]: true } })
    }
  }
}

/** Raw total behind a result, for "Face 5 − 1 usual face = 4". */
export const faceTotal = (a: Analysis) => grimaceTotal(a.deep?.fgs ?? a.quick.fgs)
