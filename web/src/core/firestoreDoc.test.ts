import { describe, expect, it } from 'vitest'
import rules from '../../../firebase/firestore.rules?raw'
import { catFromDoc, catToDoc, readingFromDoc, readingToDoc } from './firestoreDoc'
import { emptyQuickRead, grimace, type Analysis, type TraceStep } from './models'

/** The key lists in validReading(), read from the rules file itself. */
function ruleKeys(fn: string, check: 'hasAll' | 'hasOnly'): string[] {
  const body = rules.slice(rules.indexOf(`function ${fn}(`))
  const m = body.match(new RegExp(`${check}\\(\\[([^\\]]*)\\]\\)`))!
  return [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]).sort()
}

const trace: TraceStep[] = [
  { step: 'Cat check + crop (MediaPipe)', brain: 'ON_DEVICE', millis: 84 },
  { step: 'See (mood + grimace)', brain: 'CLOUD', millis: 1420 },
  { step: 'Who (photo match 0.91)', brain: 'ON_DEVICE', millis: 0 },
  { step: 'Care note', brain: 'ON_DEVICE', millis: 640 },
  { step: 'Usual face -1', brain: 'RULES', millis: 0 },
  { step: 'Two photos agree', brain: 'RULES', millis: 0 },
]

const analysis = (p: Partial<Analysis> = {}): Analysis => ({
  quick: { ...emptyQuickRead(), cat: true, faceVisible: true, mood: 'negative', moodConfidence: 0.82, fgs: grimace(2, 1, 1, 1, 0), signs: ['squinting'] },
  matchedCat: null, careNote: "Kopi's face looks tense in this photo.", deep: null, trace, alertThreshold: 4, painOffset: 0,
  check: 'agree', usual: grimace(1), ...p,
})

const deep = { urgency: 'vet_soon', fgs: grimace(2, 1, 1, 1, 0), findings: ['Ears out'], summary: 'Worth a vet visit this week.' }

describe('readingToDoc', () => {
  it('writes exactly the keys firestore.rules allows', () => {
    const required = ruleKeys('validReading', 'hasAll')
    const allowed = ruleKeys('validReading', 'hasOnly')
    expect(required).toContain('brains')
    const without = Object.keys(readingToDoc(analysis(), 1764500000000)).sort()
    expect(without).toEqual(required)
    const withDeep = Object.keys(readingToDoc(analysis({ deep }), 1764500000000)).sort()
    expect(withDeep).toEqual(allowed)
  })
  it('scores as iOS saves them: total of all five, pain score beyond the usual face', () => {
    const d = readingToDoc(analysis(), 1764500000000)
    expect(d.grimaceTotal).toBe(5)
    expect(d.painScore).toBe(4)
    expect(d.grimace).toEqual({ ears: 2, eyes: 1, muzzle: 1, whiskers: 1, head: 0 })
    for (const n of [d.grimaceTotal, d.painScore, ...Object.values(d.grimace)]) expect(Number.isInteger(n)).toBe(true)
    expect(d.mood).toBe('negative')
    expect(d.signs).toEqual(['squinting'])
  })
  it('units stay whole numbers 0-2, as validUnit() needs', () => {
    const d = readingToDoc(analysis({ quick: { ...analysis().quick, fgs: grimace(3, -1, 1, 1, 1) } }), 1)
    expect(Object.values(d.grimace).every((v) => Number.isInteger(v) && v >= 0 && v <= 2)).toBe(true)
  })
  it('createdAt is whole milliseconds', () => {
    const d = readingToDoc(analysis(), 1764500000123.7)
    expect(d.createdAt).toBe(1764500000124)
    expect(Number.isInteger(d.createdAt)).toBe(true)
  })
  it('the Deep Check scores win, and its fields are saved', () => {
    const d = readingToDoc(analysis({ deep: { ...deep, fgs: grimace(2, 2, 2, 1, 1) } }), 1)
    expect(d.grimaceTotal).toBe(8)
    expect(d.painScore).toBe(7)
    expect(d.deepUrgency).toBe('vet_soon')
    expect(d.deepSummary).toBe('Worth a vet visit this week.')
  })
  it('brains: at most 10, keeping the steps that explain the score', () => {
    const long = [...Array.from({ length: 14 }, (_, i) => ({ step: `Step ${i}`, brain: 'CLOUD' as const, millis: 1 })), ...trace]
    const d = readingToDoc(analysis({ trace: long }), 1)
    expect(Object.keys(d.brains).length).toBeLessThanOrEqual(10)
    expect(d.brains['Usual face -1']).toBe('RULES')
    expect(d.brains['Two photos agree']).toBe('RULES')
  })
  it('moodConfidence stays within 0-1, signs within 20', () => {
    const q = { ...analysis().quick, moodConfidence: 1.4, signs: Array.from({ length: 25 }, (_, i) => `s${i}`) }
    const d = readingToDoc(analysis({ quick: q }), 1)
    expect(d.moodConfidence).toBe(1)
    expect(d.signs).toHaveLength(20)
  })
})

describe('readingFromDoc', () => {
  it('round-trips a saved reading', () => {
    const a = analysis({ deep: { ...deep } })
    const doc = readingToDoc(a, 1764500000000)
    const r = readingFromDoc('r1', 'kopi', JSON.parse(JSON.stringify(doc)))
    expect(r).toMatchObject({
      id: 'r1', catId: 'kopi', mood: 'negative', moodConfidence: 0.82, grimaceTotal: 5, painScore: 4,
      signs: ['squinting'], careNote: a.careNote, deepUrgency: 'vet_soon', deepSummary: 'Worth a vet visit this week.',
      createdAt: 1764500000000, grimace: grimace(2, 1, 1, 1, 0), check: 'agree', usualTaken: 1,
    })
    expect(r.notScored).toBeUndefined()
  })
  it('no Deep Check: no deep fields', () => {
    const r = readingFromDoc('r', 'kopi', JSON.parse(JSON.stringify(readingToDoc(analysis({ check: 'single', trace: trace.slice(0, 4) }), 1))))
    expect(r.deepUrgency).toBeUndefined()
    expect(r.deepSummary).toBeUndefined()
    expect(r.check).toBe('single')
    expect(r.usualTaken).toBe(0)
  })
  it('an old reading with no painScore uses the raw total; an empty grimace is none', () => {
    const r = readingFromDoc('r', 'kopi', { mood: 'Relaxed', grimaceTotal: 3, grimace: {}, brains: { 'Two photos disagree': 'RULES' } })
    expect(r.painScore).toBe(3)
    expect(r.mood).toBe('positive')
    expect(r.grimace).toBeUndefined()
    expect(r.check).toBe('disagree')
  })
  it('a document with nothing in it', () => {
    expect(readingFromDoc('r', 'unknown', {})).toMatchObject({
      mood: 'unknown', moodConfidence: 0, grimaceTotal: 0, painScore: 0, signs: [], careNote: '', createdAt: 0, check: 'single', usualTaken: 0,
    })
  })
})

describe('cats', () => {
  it('writes exactly the keys firestore.rules allows', () => {
    const d = catToDoc('  Kopi  ', 'Grey and white', [0.1, 0.2], 1764500000000.4)
    expect(Object.keys(d).sort()).toEqual(ruleKeys('validCat', 'hasOnly'))
    expect(d).toEqual({ name: 'Kopi', appearance: 'Grey and white', embedding: [0.1, 0.2], createdAt: 1764500000000 })
    expect(catToDoc('x'.repeat(60), '', [], 1).name).toHaveLength(50)
  })
  it('reads a cat back', () => {
    expect(catFromDoc('kopi', { name: 'Kopi', appearance: 'Grey', embedding: [1, 'x', 2], createdAt: 5 }))
      .toEqual({ id: 'kopi', name: 'Kopi', appearance: 'Grey', embedding: [1, 2], createdAt: 5 })
  })
})
