import { describe, expect, it } from 'vitest'
import type { Brain, TraceStep } from './models'
import { brainsMap, formatMillis, localCount, traceFromBrains, traceRows } from './trace'

const s = (step: string, brain: Brain, millis = 0): TraceStep => ({ step, brain, millis })

const full: TraceStep[] = [
  s('Cat check + crop (MediaPipe)', 'ON_DEVICE', 84),
  s('See (mood + grimace)', 'CLOUD', 1420),
  s('Photo embedding (MediaPipe)', 'ON_DEVICE', 49),
  s('Who (photo match 0.91)', 'ON_DEVICE', 0),
  s('Care note', 'ON_DEVICE', 640),
  s('Escalate? pain 4 ≥ 4 or signs', 'RULES'),
  s('Deep Check', 'CLOUD', 2960),
  s('Usual face -1', 'RULES'),
  s('Two photos agree', 'RULES'),
]

describe('traceRows', () => {
  it('groups the steps into one row per stage, in order', () => {
    const rows = traceRows(full, { catName: 'Kopi', faceTotal: 5, usualTaken: 1, score: 4, threshold: 4, onDevice: true })
    expect(rows.map((r) => r.key)).toEqual(['cat', 'see', 'who', 'rules', 'note', 'deep'])
    const by = Object.fromEntries(rows.map((r) => [r.key, r]))
    expect(by.cat).toMatchObject({ title: 'Cat check + crop', brain: 'ON_DEVICE', millis: 84 })
    expect(by.see).toMatchObject({ title: 'Read the face', brain: 'CLOUD', millis: 1420, detail: 'Mood and five face areas, from the crop only' })
    expect(by.who).toMatchObject({ detail: 'Photo match: Kopi', brain: 'ON_DEVICE', millis: 49 })
    expect(by.rules).toMatchObject({
      title: 'Usual face + two-photo check', brain: 'RULES', millis: null,
      detail: 'No AI: 5 − 1 = 4, and both photos reached 4',
    })
    expect(by.note).toMatchObject({ detail: 'Gemini Nano, in Chrome', brain: 'ON_DEVICE', millis: 640 })
    expect(by.deep).toMatchObject({ brain: 'CLOUD', millis: 2960 })
    expect(localCount(rows)).toBe(4)
  })
  it('a retried read adds up both tries', () => {
    const rows = traceRows([s('See (mood + grimace)', 'CLOUD', 1000), s('See (retry)', 'CLOUD', 900)], { threshold: 4, onDevice: true })
    expect(rows[0]).toMatchObject({ millis: 1900, detail: 'Mood and five face areas, from the crop only, asked twice' })
  })
  it('who: single cat by rule, or matched by description', () => {
    const single = traceRows([s('Who (single cat)', 'RULES')], { catName: 'Oyen', threshold: 4, onDevice: true })[0]
    expect(single).toMatchObject({ detail: 'Your only cat: Oyen', brain: 'RULES', millis: null })
    const text = traceRows([s('Who (identify)', 'CLOUD', 700)], { threshold: 4, onDevice: true })[0]
    expect(text).toMatchObject({ detail: 'Matched by description: not one of your cats', brain: 'CLOUD', millis: 700 })
  })
  it('rules: escalation alone, and photos that disagree', () => {
    const esc = traceRows([s('Escalate? pain 6 ≥ 4 or signs', 'RULES')], { score: 6, threshold: 4, onDevice: true })[0]
    expect(esc).toMatchObject({ title: 'Escalation rule', detail: 'No AI: score 6 or signs: a closer look' })
    const dis = traceRows([s('Two photos disagree', 'RULES')], { threshold: 4, onDevice: true })[0]
    expect(dis).toMatchObject({ title: 'Two-photo check', detail: 'No AI: the photos disagree' })
  })
  it('care note: built by rule, or in the cloud', () => {
    expect(traceRows([s('Care note', 'RULES')], { threshold: 4, onDevice: true })[0])
      .toMatchObject({ millis: null, detail: 'Built from the facts: no AI note passed the checks' })
    expect(traceRows([s('Care note', 'CLOUD', 900)], { threshold: 4, onDevice: false })[0])
      .toMatchObject({ detail: 'Cloud: no on-device model here', millis: 900 })
    expect(traceRows([s('Care note', 'CLOUD', 900)], { threshold: 4, onDevice: true })[0].detail).toBe('Cloud fallback')
  })
  it('an unknown step gets a row of its own', () => {
    const rows = traceRows([s('Something new', 'CLOUD', 5)], { threshold: 4, onDevice: true })
    expect(rows).toEqual([{ key: 'other', title: 'Something new', detail: '', brain: 'CLOUD', millis: 5 }])
  })
})

describe('formatMillis', () => {
  it('shows milliseconds with a thousands comma, nothing for rules', () => {
    expect(formatMillis(84)).toBe('84 ms')
    expect(formatMillis(1420)).toBe('1,420 ms')
    expect(formatMillis(null)).toBe('')
  })
})

describe('brainsMap', () => {
  it('maps each step to where it ran; the last run wins', () => {
    expect(brainsMap([s('Care note', 'CLOUD'), s('See (mood + grimace)', 'CLOUD'), s('Care note', 'RULES')]))
      .toEqual({ 'Care note': 'RULES', 'See (mood + grimace)': 'CLOUD' })
  })
  it('keeps at most 10, always keeping the usual-face and two-photo steps', () => {
    const many = Array.from({ length: 12 }, (_, i) => s(`Step ${i}`, 'CLOUD'))
    const m = brainsMap([s('Usual face -2', 'RULES'), ...many, s('Two photos disagree', 'RULES')])
    const keys = Object.keys(m)
    expect(keys).toHaveLength(10)
    expect(m['Usual face -2']).toBe('RULES')
    expect(m['Two photos disagree']).toBe('RULES')
    // the oldest others are dropped
    expect(keys).not.toContain('Step 0')
    expect(keys).toContain('Step 11')
  })
  it('a short trace is kept whole', () => {
    expect(Object.keys(brainsMap(full))).toHaveLength(9)
  })
})

describe('traceFromBrains', () => {
  it('rebuilds steps with no timings', () => {
    expect(traceFromBrains({ 'Care note': 'ON_DEVICE', 'Two photos agree': 'RULES' })).toEqual([
      { step: 'Care note', brain: 'ON_DEVICE', millis: 0 },
      { step: 'Two photos agree', brain: 'RULES', millis: 0 },
    ])
    expect(traceFromBrains(undefined)).toEqual([])
  })
})
