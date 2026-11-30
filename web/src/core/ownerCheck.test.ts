import { beforeEach, describe, expect, it } from 'vitest'
import { askedQuestions, badAnswer, isUrgent, triage, TriageStore } from './ownerCheck'
import { memoryStorage, setStorage } from './storage'

describe('askedQuestions', () => {
  it('asks the base questions, most urgent first', () => {
    expect(askedQuestions([])).toEqual(['now', 'breathing', 'weak', 'pee', 'eating', 'vomiting', 'quiet'])
  })
  it('adds the eye question for eye signs', () => {
    expect(askedQuestions(['Squinting'])).toContain('eye')
    expect(askedQuestions(['tear staining'])).toContain('eye')
    expect(askedQuestions(['eye discharge'])).toEqual(['now', 'breathing', 'weak', 'pee', 'eating', 'eye', 'vomiting', 'quiet'])
  })
  it('adds the nose question for nose signs', () => {
    expect(askedQuestions(['Nasal discharge'])).toEqual(['now', 'breathing', 'weak', 'pee', 'eating', 'nose', 'vomiting', 'quiet'])
    expect(askedQuestions(['sneezing'])).toContain('nose')
  })
  it('both, eye before nose', () => {
    expect(askedQuestions(['runny nose', 'squint'])).toEqual(['now', 'breathing', 'weak', 'pee', 'eating', 'eye', 'nose', 'vomiting', 'quiet'])
  })
})

describe('bad answers and urgency', () => {
  it('"no" is the bad answer only for eating', () => {
    expect(badAnswer('eating')).toBe('no')
    expect(badAnswer('vomiting')).toBe('yes')
  })
  it('breathing, weak and pee are urgent', () => {
    expect(['breathing', 'weak', 'pee'].every((q) => isUrgent(q as never))).toBe(true)
    expect(isUrgent('eating')).toBe(false)
    expect(isUrgent('now')).toBe(false)
  })
})

describe('triage', () => {
  it('an urgent sign means a vet now, with all bad answers as reasons', () => {
    expect(triage({ now: 'yes', breathing: 'yes', eating: 'no' }, false)).toEqual({ level: 'now', reasons: ['breathing', 'eating'] })
  })
  it('an urgent sign counts even for an older photo', () => {
    expect(triage({ now: 'no', pee: 'yes' }, false)).toEqual({ level: 'now', reasons: ['pee'] })
  })
  it('an older photo with nothing wrong', () => {
    expect(triage({ now: 'no', breathing: 'no', eating: 'yes' }, true)).toEqual({ level: 'older', reasons: [] })
  })
  it('an older photo with a non-urgent bad answer is still today', () => {
    expect(triage({ now: 'no', vomiting: 'yes' }, false)).toEqual({ level: 'today', reasons: ['vomiting'] })
  })
  it('not sure about an urgent sign is worth a call today', () => {
    expect(triage({ now: 'yes', weak: 'unsure' }, false)).toEqual({ level: 'today', reasons: ['weak'] })
  })
  it('urgent-unsure on an older photo is not "older"', () => {
    expect(triage({ now: 'no', breathing: 'unsure' }, false)).toEqual({ level: 'today', reasons: ['breathing'] })
  })
  it('not sure about a non-urgent sign does not count', () => {
    expect(triage({ now: 'yes', vomiting: 'unsure' }, false)).toEqual({ level: 'watch', reasons: [] })
  })
  it('bad answers come before unsure urgent ones', () => {
    expect(triage({ now: 'yes', pee: 'unsure', eating: 'no' }, false)).toEqual({ level: 'today', reasons: ['eating', 'pee'] })
  })
  it('confirmed pain with nothing else is today; otherwise watch', () => {
    expect(triage({ now: 'yes' }, true)).toEqual({ level: 'today', reasons: [] })
    expect(triage({ now: 'yes' }, false)).toEqual({ level: 'watch', reasons: [] })
    expect(triage({}, false)).toEqual({ level: 'watch', reasons: [] })
  })
})

describe('TriageStore', () => {
  beforeEach(() => setStorage(memoryStorage()))
  it('saves and reads a triage by reading id', () => {
    expect(TriageStore.get('r1')).toBeNull()
    TriageStore.save({ level: 'today', reasons: ['eye'] }, 'r1')
    expect(TriageStore.get('r1')).toEqual({ level: 'today', reasons: ['eye'] })
  })
})
