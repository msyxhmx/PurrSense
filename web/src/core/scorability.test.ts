import { beforeEach, describe, expect, it } from 'vitest'
import { emptyQuickRead, type QuickRead } from './models'
import { catSigns, faceCheck, notScoredReason, NotScoredStore, type FacePoint } from './scorability'
import { memoryStorage, setStorage } from './storage'

const read = (p: Partial<QuickRead>): QuickRead => ({ ...emptyQuickRead(), cat: true, faceVisible: true, ...p })
const pt = (x: number, y: number, confidence = 0.9): FacePoint => ({ x, y, confidence })

describe('notScoredReason', () => {
  it('is null for an awake cat facing the camera', () => {
    expect(notScoredReason(read({}))).toBeNull()
  })
  it('face not visible wins over everything else', () => {
    expect(notScoredReason(read({ faceVisible: false, state: 'asleep', blurred: true, covered: true }))).toBe('faceHidden')
  })
  it('asleep, grooming and eating', () => {
    expect(notScoredReason(read({ state: 'asleep' }))).toBe('asleep')
    expect(notScoredReason(read({ state: 'grooming' }))).toBe('busy')
    expect(notScoredReason(read({ state: 'eating' }))).toBe('busy')
  })
  it('an unknown state does not block scoring', () => {
    expect(notScoredReason(read({ state: 'yawning' }))).toBeNull()
  })
  it('state comes before blur, and blur before covered', () => {
    expect(notScoredReason(read({ state: 'eating', blurred: true }))).toBe('busy')
    expect(notScoredReason(read({ blurred: true, covered: true }))).toBe('blurred')
    expect(notScoredReason(read({ covered: true }))).toBe('covered')
  })
})

describe('faceCheck', () => {
  it('is null when a point is missing', () => {
    expect(faceCheck(undefined, pt(10, 0), pt(5, 10))).toBeNull()
    expect(faceCheck(pt(0, 0), pt(10, 0))).toBeNull()
  })
  it('a guessed point (confidence < 0.75) means the face is hidden', () => {
    expect(faceCheck(pt(0, 0, 0.74), pt(10, 0), pt(5, 10))).toBe('faceHidden')
    expect(faceCheck(pt(0, 0, 0.75), pt(10, 0), pt(5, 10))).toBeNull()
  })
  it('a front face passes', () => {
    expect(faceCheck(pt(0, 0), pt(40, 0), pt(20, 30))).toBeNull()
  })
  it('one eye much nearer the nose than the other is a turned face', () => {
    // sides 10 and 30: ratio 0.33 < 0.5
    expect(faceCheck(pt(0, 0), pt(30, 0), pt(0, 10))).toBe('turned')
  })
  it('the side ratio limit is 0.5', () => {
    // sides 5 and 10 exactly: 0.5 is not below 0.5 (roll 26.6 degrees)
    expect(faceCheck(pt(0, 0), pt(10, 5), pt(0, 5))).toBeNull()
    expect(faceCheck(pt(0, 0), pt(10.1, 5), pt(0, 5))).toBe('turned')
  })
  it('a roll over 40 degrees is turned, 40 itself is not', () => {
    const r = (deg: number) => {
      const a = (deg * Math.PI) / 180
      const right = pt(100 * Math.cos(a), 100 * Math.sin(a))
      // nose on the perpendicular bisector, so both sides are equal
      const nose = pt(50 * Math.cos(a) + 40 * Math.sin(a), 50 * Math.sin(a) - 40 * Math.cos(a))
      return faceCheck(pt(0, 0), right, nose)
    }
    expect(r(41)).toBe('turned')
    expect(r(39)).toBeNull()
  })
})

describe('catSigns', () => {
  it('drops remarks about the photo itself, in any case', () => {
    const signs = ['squinting', 'Hand covering part of face', 'cage bars', 'BLURRY', 'eye discharge', 'partly covered']
    expect(catSigns({ signs })).toEqual(['squinting', 'eye discharge'])
  })
})

describe('NotScoredStore', () => {
  beforeEach(() => setStorage(memoryStorage()))
  it('sets, reads and clears a reason', () => {
    NotScoredStore.set('asleep', 'r1')
    NotScoredStore.set('blurred', 'r2')
    expect(NotScoredStore.reason('r1')).toBe('asleep')
    NotScoredStore.set(null, 'r1')
    expect(NotScoredStore.reason('r1')).toBeUndefined()
    expect(NotScoredStore.reason('r2')).toBe('blurred')
  })
})
