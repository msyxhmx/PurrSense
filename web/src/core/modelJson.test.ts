import { describe, expect, it } from 'vitest'
import { grimace } from './models'
import { extractObject, parseDeepCheck, parseIdMatch, parseQuickRead, removeTrailingCommas } from './modelJson'

describe('extractObject', () => {
  it('finds the first balanced object, ignoring braces in strings', () => {
    expect(extractObject('Sure! {"a":"}{","b":{"c":1}} and a note {x}')).toBe('{"a":"}{","b":{"c":1}}')
    expect(extractObject('{"a":"say \\"}\\" ok"} {}')).toBe('{"a":"say \\"}\\" ok"}')
  })
  it('null with no object, or an unclosed one', () => {
    expect(extractObject('no json')).toBeNull()
    expect(extractObject('{"a":1')).toBeNull()
    expect(extractObject(null)).toBeNull()
  })
})

describe('removeTrailingCommas', () => {
  it('drops commas before } and ]', () => {
    expect(removeTrailingCommas('{"a":[1,2, ],\n}')).toBe('{"a":[1,2]}')
  })
})

describe('parseQuickRead', () => {
  it('reads a fenced answer with trailing commas and loose types', () => {
    const text = 'Here you go:\n```json\n{"cat": true, "face_visible": "yes", "state": "Awake", "covered": "false",\n'
      + '"mood": "Relaxed.", "mood_confidence": "0.8", "appearance": "Grey tabby",\n'
      + '"fgs": {"ears": "1", "eyes": 1.4, "muzzle": 2.0, "head": 0.5,},\n"signs": "none",}\n```'
    const q = parseQuickRead(text)!
    expect(q).not.toBeNull()
    expect(q.cat).toBe(true)
    expect(q.faceVisible).toBe(true)
    expect(q.state).toBe('awake')
    expect(q.covered).toBe(false)
    expect(q.blurred).toBe(false)
    expect(q.mood).toBe('positive')
    expect(q.moodConfidence).toBe(0.8)
    expect(q.appearance).toBe('Grey tabby')
    // missing whiskers reads as 0; 0.5 rounds away from zero, as Swift's rounded() does
    expect(q.fgs).toEqual(grimace(1, 1, 2, 0, 1))
    expect(q.signs).toEqual([])
  })
  it('signs: one string becomes a list, nones and nulls drop out', () => {
    expect(parseQuickRead('{"cat":true,"signs":"squinting"}')!.signs).toEqual(['squinting'])
    expect(parseQuickRead('{"cat":true,"signs":[null,"eye discharge"," None "]}')!.signs).toEqual(['eye discharge'])
    expect(parseQuickRead('{"cat":true,"signs":[1,"x"]}')!.signs).toEqual([])
  })
  it('flags: 1 and "y" are true; 2 is not', () => {
    const q = parseQuickRead('{"cat":1,"face_visible":"Y","blurred":2,"covered":"TRUE"}')!
    expect([q.cat, q.faceVisible, q.blurred, q.covered]).toEqual([true, true, false, true])
  })
  it.each([
    ['a word', '"unclear"'], ['null', 'null'], ['NaN', '"nan"'], ['empty', '""'], ['a bool', 'true'],
    ['binary', '"0b1"'], ['a line break', '"1\\n"'],
  ])('an unreadable score (%s) makes the whole answer unreadable', (_, v) => {
    expect(parseQuickRead(`{"cat":true,"fgs":{"ears":${v}}}`)).toBeNull()
  })
  it('fgs that is not an object is unreadable', () => {
    expect(parseQuickRead('{"cat":true,"fgs":3}')).toBeNull()
  })
  it('with no cat the scores are skipped, even unreadable ones', () => {
    const q = parseQuickRead('{"cat":false,"fgs":{"ears":"high"}}')!
    expect(q.cat).toBe(false)
    expect(q.fgs).toEqual(grimace())
  })
  it('defaults for a bare object, null for no JSON', () => {
    const q = parseQuickRead('{}')!
    expect(q).toMatchObject({ cat: false, faceVisible: false, mood: 'unknown', moodConfidence: 0, state: 'awake', signs: [] })
    expect(parseQuickRead('I cannot see a cat.')).toBeNull()
    expect(parseQuickRead(undefined)).toBeNull()
  })
  it('a score string with spaces around it reads', () => {
    expect(parseQuickRead('{"cat":true,"fgs":{"eyes":" 2 "}}')!.fgs.eyes).toBe(2)
  })
})

describe('parseIdMatch', () => {
  it('reads the id and a string confidence', () => {
    expect(parseIdMatch('{"cat_id":"kopi","confidence":"0.9"}')).toEqual({ catId: 'kopi', confidence: 0.9 })
    expect(parseIdMatch('{}')).toEqual({ catId: 'unknown', confidence: 0 })
    expect(parseIdMatch('none')).toBeNull()
  })
})

describe('parseDeepCheck', () => {
  it('reads a Deep Check, with defaults', () => {
    expect(parseDeepCheck('```{"urgency":"vet_soon","fgs":{"ears":2,"eyes":"1"},"findings":["Ears out",],"summary":"Go."}```')).toEqual({
      urgency: 'vet_soon', fgs: grimace(2, 1), findings: ['Ears out'], summary: 'Go.',
    })
    expect(parseDeepCheck('{}')).toEqual({ urgency: 'monitor', fgs: grimace(), findings: [], summary: '' })
  })
  it('an unreadable score fails it', () => {
    expect(parseDeepCheck('{"fgs":{"eyes":"some"}}')).toBeNull()
  })
})
