// Port of ios/PurrSense/Data/SampleData.swift, with the web mockup's sample result (design/web/README.md):
// Kopi scores 4 today with a usual face of ears 1, so the result can show "Face 5 - 1 usual face = 4".
// Nothing here is a real reading, and the app says "Sample data" wherever it is used.

import {
  analysisGrimace, analysisPainScore, analysisUsualTaken, defaultConfig, Escalation, grimace, grimaceTotal, Limits, painScore, emptyQuickRead,
  type Analysis, type AppConfig, type Brain, type Cat, type DeepCheck, type Grimace, type QuickRead, type Reading, type TraceStep,
} from './models'
import type { NotScored } from './scorability'
import { sleep, type BrainService, type ChromeAI, type DataStore, type ScanPhoto } from './services'
import { UsualFace } from './usualFace'
import { storage } from './storage'
import { brainsMap } from './trace'
import { NotScoredStore } from './scorability'

export const SampleCats: Cat[] = [
  { id: 'oyen', name: 'Oyen', appearance: 'Orange, long hair, white chest, green eyes', embedding: [], createdAt: 1 },
  { id: 'kopi', name: 'Kopi', appearance: 'Grey and white, amber eyes', embedding: [], createdAt: 2 },
  { id: 'mochi', name: 'Mochi', appearance: 'Siamese, dark points, blue eyes', embedding: [], createdAt: 3 },
]

/** Kopi's usual face in the sample: ears always a little apart. */
export const sampleUsualFaces: Record<string, Grimace> = { kopi: grimace(1, 0, 0, 0, 0) }

/** Pain scores as shown, newest first, one a day: (days ago, score). */
const scores: Record<string, [number, number][]> = {
  oyen: [[0, 2], [1, 2], [3, 3], [6, 2], [8, 3], [10, 2], [12, 2]],
  kopi: [[0, 4], [1, 6], [2, 5], [3, 4], [5, 3], [6, 2], [8, 2], [11, 2]],
  mochi: [[2, 2], [5, 2], [9, 3]],
}

const DAY = 86_400_000

function startOfDay(now: number) {
  const d = new Date(now)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}

/** A time on a day: fixed, but never in the future and never before that day's midnight. */
function at(now: number, daysAgo: number, hours: number, minutes: number, earlierBy = 40) {
  const day = startOfDay(now) - daysAgo * DAY
  const t = day + (hours * 60 + minutes) * 60_000
  if (daysAgo > 0 || t <= now) return t
  return Math.max(now - earlierBy * 60_000, day)
}

export function sampleReadings(catId: string, now = Date.now()): Reading[] {
  if (catId === Limits.unknownCat) {
    return [reading(catId, at(now, 4, 18, 5), 4, 3, [], 'neutral',
      'This cat looks settled. We could not match it to one of your cats.')]
  }
  const name = SampleCats.find((c) => c.id === catId)?.name ?? 'Your cat'
  const list = (scores[catId] ?? []).map(([day, score]) => {
    const signs = catId === 'mochi' && day === 2 ? ['eye discharge'] : catId === 'kopi' && day === 0 ? ['squinting'] : []
    const time = day === 0 ? (catId === 'kopi' ? at(now, 0, 14, 40) : at(now, 0, 9, 12, 180)) : at(now, day, 8, 30)
    const r = reading(catId, time, day, score, signs,
      score >= 4 ? 'negative' : score === 3 ? 'neutral' : 'positive',
      score >= 4
        ? `${name}'s ears and eyes look tense in this photo. A vet visit is a good idea if this continues.`
        : `${name} looks comfortable, with forward ears and open eyes.`)
    if (catId === 'kopi' && day === 0) {
      r.grimace = grimace(2, 1, 1, 1, 0)
      r.grimaceTotal = 5
      r.usualTaken = 1
      r.brains = sampleBrains(catId, 4, true, 1, true)
      r.deepUrgency = 'vet_soon'
      r.deepSummary = 'Several signs of discomfort together. Worth a vet visit this week.'
      r.careNote = "Kopi's ears are turned out and the face looks tense. Keep Kopi somewhere quiet and contact your vet."
    }
    return r
  })
  if (catId === 'oyen') {
    // A photo of Oyen asleep: kept in the gallery, without a number.
    const r = reading(catId, at(now, 4, 7, 55), 4, 0, [], 'neutral', 'Oyen looks asleep in this photo.')
    r.id = 'oyen-4-asleep'
    r.notScored = 'asleep'
    list.push(r)
  }
  return list.sort((a, b) => b.createdAt - a.createdAt)
}

function reading(catId: string, createdAt: number, daysAgo: number, score: number, signs: string[], mood: string, note: string): Reading {
  return {
    id: `${catId}-${daysAgo}`, catId, mood, moodConfidence: 0.82,
    grimaceTotal: score, painScore: score, signs, careNote: note,
    deepUrgency: score >= 5 ? 'vet_soon' : undefined,
    deepSummary: score >= 5 ? 'Ears turned outwards and partly closed eyes. Worth a vet visit this week.' : undefined,
    createdAt, check: score >= 4 ? 'agree' : 'single', usualTaken: 0,
    brains: sampleBrains(catId, score, signs.length > 0, 0, score >= 5),
  }
}

/** The steps a sample reading is saved with, as a real one would be (no timings are saved). */
function sampleBrains(catId: string, score: number, signs: boolean, usualTaken: number, deep: boolean): Record<string, Brain> {
  const b: Record<string, Brain> = {
    'Cat check + crop (MediaPipe)': 'ON_DEVICE',
    'See (mood + grimace)': 'CLOUD',
    'Photo embedding (MediaPipe)': 'ON_DEVICE',
  }
  b[catId === Limits.unknownCat ? 'Who (photo match 0.41)' : 'Who (photo match 0.87)'] = 'ON_DEVICE'
  b['Care note'] = 'ON_DEVICE'
  if (score >= 4 || signs) b[`Escalate? pain ${score} ≥ 4 or signs`] = 'RULES'
  if (deep) b['Deep Check'] = 'CLOUD'
  if (usualTaken > 0) b[`Usual face -${usualTaken}`] = 'RULES'
  if (score >= 4) b['Two photos agree'] = 'RULES'
  return b
}

/** One result a sample scan can show. */
export interface SampleScan {
  id: string
  label: string
  cat: Cat | null
  /** The picture's file name in src/assets/photos, or 'mascot'. */
  photo: string
  grimace: Grimace
  mood: string
  signs: string[]
  note: string
  /** How the scan ends early, if it does. */
  outcome?: 'noCat' | 'busy' | NotScored
}

export const SampleScans: SampleScan[] = [
  { id: 'oyen', label: 'Oyen', cat: SampleCats[0], photo: 'oyen', grimace: grimace(0, 0, 0, 0, 0), mood: 'positive', signs: [],
    note: 'Oyen looks relaxed: ears forward, eyes open and a soft muzzle. Nothing to do today.' },
  { id: 'kopi', label: 'Kopi', cat: SampleCats[1], photo: 'kopi', grimace: grimace(2, 1, 1, 1, 0), mood: 'negative', signs: ['squinting'],
    note: "Kopi's ears are turned out and the face looks tense. Keep Kopi somewhere quiet and contact your vet." },
  { id: 'mochi', label: 'Mochi', cat: SampleCats[2], photo: 'mochi', grimace: grimace(0, 0, 0, 1, 0), mood: 'neutral', signs: ['eye discharge'],
    note: "Mochi's face looks calm, but there is some discharge by one eye. Check it again tomorrow." },
  { id: 'stranger', label: 'A cat you have not added', cat: null, photo: 'calico', grimace: grimace(0, 0, 0, 0, 0), mood: 'neutral', signs: [],
    note: 'This cat looks settled. We could not match it to one of your cats.' },
  { id: 'asleep', label: 'Asleep (not scored)', cat: SampleCats[0], photo: 'mascot', grimace: grimace(), mood: 'neutral', signs: [], note: '', outcome: 'asleep' },
  { id: 'nocat', label: 'No cat in the photo', cat: null, photo: 'mascot', grimace: grimace(), mood: 'neutral', signs: [], note: '', outcome: 'noCat' },
  { id: 'busy', label: 'The AI is busy', cat: SampleCats[1], photo: 'kopi', grimace: grimace(), mood: 'neutral', signs: [], note: '', outcome: 'busy' },
]

export class BusyError extends Error {
  constructor() { super('503 high demand') }
}

/**
 * Plays back the sample scans, with short waits so the scan screen can be seen. `onDevice` says whether
 * the notes and trends are shown as written on this computer (desktop Chrome) or in the cloud (phones).
 */
export class SampleBrain implements BrainService {
  next = 0
  current: SampleScan = SampleScans[0]
  constructor(
    private config: AppConfig = defaultConfig(),
    private onDevice = true,
    private wait = (ms: number) => sleep(ms),
    private aiState: ChromeAI = onDevice ? 'ready' : 'cloud',
  ) {}

  get upcoming(): SampleScan { return SampleScans[this.next % SampleScans.length] }
  /** Plays a given sample next. */
  pick(id: string) {
    const i = SampleScans.findIndex((s) => s.id === id)
    if (i >= 0) this.next = i
  }
  private get noteBrain(): Brain { return this.onDevice ? 'ON_DEVICE' : 'CLOUD' }

  async chromeAI() { return this.aiState }
  async downloadOnDevice(progress: (p: number) => void) {
    for (let p = 0; p <= 1; p += 0.25) { progress(p); await this.wait(300) }
    this.aiState = 'ready'
    this.onDevice = true
  }
  async faceCheck() { return null }
  async frame(photo: ScanPhoto) { return photo }
  async photoPrint() { return null }

  async quickRead(photo: ScanPhoto, trace: TraceStep[]): Promise<QuickRead | null> {
    if (photo.sample) this.pick(photo.sample)
    this.current = this.upcoming
    this.next++
    await this.wait(700)
    trace.push({ step: 'Cat check + crop (MediaPipe)', brain: 'ON_DEVICE', millis: 84 })
    if (this.current.outcome === 'noCat') return null
    await this.wait(1100)
    if (this.current.outcome === 'busy') throw new BusyError()
    trace.push({ step: 'See (mood + grimace)', brain: 'CLOUD', millis: 1420 })
    trace.push({ step: 'Photo embedding (MediaPipe)', brain: 'ON_DEVICE', millis: 49 })
    const q = emptyQuickRead()
    q.cat = true
    q.faceVisible = true
    if (this.current.outcome === 'asleep') q.state = 'asleep'
    q.appearance = this.current.cat?.appearance ?? 'Calico, white chest, amber eyes'
    q.mood = this.current.mood
    q.moodConfidence = 0.82
    q.fgs = { ...this.current.grimace }
    q.signs = [...this.current.signs]
    return q
  }

  async identify(_e: number[], _o: string, cats: Cat[], trace: TraceStep[]) {
    await this.wait(500)
    trace.push({ step: 'Who (photo match)', brain: 'ON_DEVICE', millis: 12 })
    return cats.find((c) => c.id === this.current.cat?.id) ?? null
  }

  async careNote(_name: string, _read: QuickRead, trace: TraceStep[]) {
    await this.wait(700)
    trace.push({ step: 'Care note', brain: this.noteBrain, millis: this.onDevice ? 640 : 900 })
    return this.current.note
  }

  needsDeepCheck(read: QuickRead) {
    return Escalation.needsDeepCheck(read, this.config.grimaceThreshold, this.config.painOffset)
  }

  async deepCheck(_photo: ScanPhoto, trace: TraceStep[]): Promise<DeepCheck> {
    await this.wait(800)
    trace.push({ step: 'Deep Check', brain: 'CLOUD', millis: 2960 })
    const g = this.current.grimace
    // As on iOS: the Deep Check judges the raw face, not what is left after the usual face.
    const urgent = painScore(g, this.config.painOffset) >= this.config.grimaceThreshold
    return {
      urgency: urgent ? 'vet_soon' : 'monitor',
      fgs: { ...g },
      findings: urgent ? ['Ears turned outwards', 'Eyes partly closed', 'Muzzle looks tense'] : ['Discharge by one eye', 'Face otherwise relaxed'],
      summary: urgent ? 'Several signs of discomfort together. Worth a vet visit this week.' : 'Not urgent. Look again tomorrow, and see a vet if it stays.',
    }
  }

  async trend(name: string): Promise<[string, Brain]> {
    await this.wait(600)
    switch (name) {
      case 'Kopi': return ["Kopi's pain score has climbed from 2 to 6 over the last week, and is 4 today. Please contact your vet.", this.noteBrain]
      case 'Mochi': return ["Mochi's scores are steady. One photo showed eye discharge, so keep watching it.", this.noteBrain]
      default: return [`${name} has been steady, with low pain scores and a good mood.`, this.noteBrain]
    }
  }
}

let counter = 0
const newId = () => `s${Date.now().toString(36)}${(counter++).toString(36)}`

export class SampleStore implements DataStore {
  private cats = [...SampleCats]
  private added: Reading[] = []
  constructor(private wait = (ms: number) => sleep(ms)) {}

  async ensureSignedIn() {
    await this.wait(300)
    return 'sample'
  }
  async listCats() { return [...this.cats] }
  addCat(_uid: string, name: string, appearance: string, embedding: number[]): Cat {
    const cat: Cat = { id: newId(), name, appearance, embedding, createdAt: Date.now() }
    this.cats.push(cat)
    return cat
  }
  saveReading(_uid: string, catId: string, a: Analysis): string {
    const id = newId()
    const g = analysisGrimace(a)
    this.added.push({
      id, catId, mood: a.quick.mood, moodConfidence: a.quick.moodConfidence,
      grimaceTotal: grimaceTotal(g), painScore: analysisPainScore(a), signs: a.quick.signs,
      careNote: a.careNote, deepUrgency: a.deep?.urgency, deepSummary: a.deep?.summary,
      createdAt: Date.now(), grimace: g, check: a.check, usualTaken: analysisUsualTaken(a),
      brains: brainsMap(a.trace),
    })
    return id
  }
  async recentReadings(_uid: string, catId: string, limit: number) {
    return [...this.added.filter((r) => r.catId === catId), ...sampleReadings(catId)]
      .sort((a, b) => b.createdAt - a.createdAt)
      .slice(0, limit)
  }
}

/** Sample mode starts with Kopi's usual face set, as in the mockup. Only if the owner has not set one. */
export function seedSampleUsualFaces() {
  // Once only: an owner who clears Kopi's usual face keeps it cleared.
  if (storage().get('seeded') === '1') return
  storage().set('seeded', '1')
  for (const [id, g] of Object.entries(sampleUsualFaces)) {
    if (!UsualFace.of(id)) UsualFace.save(g, id)
  }
  if (!NotScoredStore.reason('oyen-4-asleep')) NotScoredStore.set('asleep', 'oyen-4-asleep')
}
