import { describe, expect, it } from 'vitest'
import {
  analysisPainScore, analysisUsualTaken, beyond, cosine, emptyQuickRead, Escalation, grimace, grimaceTotal, Mood, painScore,
  type Analysis, type QuickRead,
} from './models'

describe('grimace total and painScore', () => {
  it('each unit counts 0-2', () => {
    expect(grimaceTotal(grimace(3, -1, 1, 0, 2))).toBe(5)
  })
  it('painScore adds the offset and stays within 0-10', () => {
    expect(painScore(grimace(1, 1, 1), 0)).toBe(3)
    expect(painScore(grimace(1, 1, 1), 2)).toBe(5)
    expect(painScore(grimace(2, 2, 2, 2, 2), 3)).toBe(10)
    expect(painScore(grimace(), -2)).toBe(0)
  })
})

describe('beyond', () => {
  it('takes off the usual face, never below 0', () => {
    expect(beyond(grimace(2, 1, 1, 1, 0), grimace(1))).toEqual(grimace(1, 1, 1, 1, 0))
    expect(beyond(grimace(0, 1), grimace(2, 2))).toEqual(grimace(0, 0))
  })
  it('no usual face changes nothing', () => {
    const g = grimace(1, 2)
    expect(beyond(g, null)).toEqual(g)
    expect(beyond(g, null)).not.toBe(g)
  })
})

describe('Mood.normalize', () => {
  it.each([
    ['positive', 'positive'], ['Relaxed.', 'positive'], ['happy!', 'positive'],
    ['mostly calm', 'neutral'], ['Neutral-ish', 'neutral'], ['sleepy', 'neutral'],
    ['ANXIOUS', 'negative'], ['relaxed but tense', 'negative'], ['calm, in pain', 'negative'],
    ['', 'unknown'], ['fine', 'unknown'], ['relaxedly', 'unknown'],
  ])('%s -> %s', (raw, mood) => expect(Mood.normalize(raw)).toBe(mood))
})

describe('Escalation.needsDeepCheck', () => {
  const q = (p: Partial<QuickRead>): QuickRead => ({ ...emptyQuickRead(), cat: true, ...p })
  it('a high corrected score or any sign, and only with a cat', () => {
    expect(Escalation.needsDeepCheck(q({ fgs: grimace(1, 1, 1, 1) }), 4, 0)).toBe(true)
    expect(Escalation.needsDeepCheck(q({ fgs: grimace(1, 1, 1) }), 4, 0)).toBe(false)
    expect(Escalation.needsDeepCheck(q({ fgs: grimace(1, 1, 1) }), 4, 1)).toBe(true)
    expect(Escalation.needsDeepCheck(q({ signs: ['eye discharge'] }), 4, 0)).toBe(true)
    expect(Escalation.needsDeepCheck(q({ cat: false, fgs: grimace(2, 2, 2, 2, 2), signs: ['x'] }), 4, 0)).toBe(false)
  })
})

describe('Analysis', () => {
  const a = (p: Partial<Analysis>): Analysis => ({
    quick: { ...emptyQuickRead(), cat: true, fgs: grimace(2, 1, 1, 1, 0) }, matchedCat: null, careNote: '', deep: null,
    trace: [], alertThreshold: 4, painOffset: 0, check: 'single', usual: null, ...p,
  })
  it('counts only what goes beyond the usual face', () => {
    expect(analysisPainScore(a({}))).toBe(5)
    expect(analysisPainScore(a({ usual: grimace(1) }))).toBe(4)
    expect(analysisUsualTaken(a({ usual: grimace(1) }))).toBe(1)
    expect(analysisUsualTaken(a({ usual: grimace(2, 2) }))).toBe(3) // ears 2, eyes only the 1 there was
  })
  it('the Deep Check scores win when it ran', () => {
    const deep = { urgency: 'vet_soon', fgs: grimace(2, 2, 1, 1, 1), findings: [], summary: '' }
    expect(analysisPainScore(a({ deep, usual: grimace(1) }))).toBe(6)
  })
})

describe('cosine', () => {
  it('1 for the same direction, 0 when it cannot compare', () => {
    expect(cosine([1, 2], [2, 4])).toBeCloseTo(1)
    expect(cosine([1, 0], [0, 1])).toBe(0)
    expect(cosine([], [])).toBe(0)
    expect(cosine([1], [1, 2])).toBe(0)
    expect(cosine([0, 0], [1, 1])).toBe(0)
  })
})
