import { describe, expect, it } from 'vitest'
import type { Reading } from './models'
import { readingVerdict, verdict, verdictShort, verdictTitle } from './verdict'

describe('verdict', () => {
  it('possible pain needs two photos that agree', () => {
    expect(verdict(4, 4, [], 'agree')).toBe('pain')
    expect(verdict(10, 4, ['squinting'], 'agree')).toBe('pain')
  })
  it('a high score on one photo, or photos that disagree, is not confirmed', () => {
    expect(verdict(4, 4, [], 'single')).toBe('unsure')
    expect(verdict(6, 4, [], 'disagree')).toBe('unsure')
    expect(verdict(2, 4, [], 'disagree')).toBe('unsure')
  })
  it('below the threshold: calm, or signs to check', () => {
    expect(verdict(3, 4, [], 'single')).toBe('calm')
    expect(verdict(0, 4, ['eye discharge'], 'single')).toBe('signs')
    expect(verdict(3, 4, [], 'agree')).toBe('calm')
  })
  it('the threshold comes from config', () => {
    expect(verdict(5, 6, [], 'agree')).toBe('calm')
  })
  it('titles as on iOS', () => {
    expect(verdictTitle).toEqual({ calm: 'No strong pain signs', signs: 'Something to check', unsure: 'Not confirmed', pain: 'Possible pain' })
    expect(verdictShort).toEqual({ calm: 'Looks fine', signs: 'Check signs', unsure: 'Not confirmed', pain: 'Possible pain' })
  })
  it('readingVerdict uses the saved score, signs and check', () => {
    const r: Reading = {
      id: 'r', catId: 'kopi', mood: 'negative', moodConfidence: 0.8, grimaceTotal: 5, painScore: 5, signs: [],
      careNote: '', createdAt: 1, check: 'agree', usualTaken: 0,
    }
    expect(readingVerdict(r, 4)).toBe('pain')
    expect(readingVerdict({ ...r, check: 'single' }, 4)).toBe('unsure')
  })
})
