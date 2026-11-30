import { describe, expect, it } from 'vitest'
import {
  AGREE_STEP, comparePhotos, DISAGREE_STEP, photoCheckFromSteps, photoCheckStep, photoPrintFromGrey, samePhoto,
  type PhotoCheck,
} from './photoCheck'

describe('comparePhotos', () => {
  it('agrees only when both reach the threshold', () => {
    expect(comparePhotos(4, 4, 4)).toBe('agree')
    expect(comparePhotos(6, 5, 4)).toBe('agree')
    expect(comparePhotos(4, 3, 4)).toBe('disagree')
    expect(comparePhotos(3, 6, 4)).toBe('disagree')
    expect(comparePhotos(0, 0, 4)).toBe('disagree')
  })
})

describe('steps', () => {
  it('uses the exact strings iOS saves', () => {
    expect(AGREE_STEP).toBe('Two photos agree')
    expect(DISAGREE_STEP).toBe('Two photos disagree')
    expect(photoCheckStep('single')).toBeNull()
  })
  it('round-trips through the saved steps', () => {
    for (const c of ['agree', 'disagree'] as PhotoCheck[]) {
      expect(photoCheckFromSteps(['See (mood + grimace)', photoCheckStep(c)!])).toBe(c)
    }
    expect(photoCheckFromSteps(['See (mood + grimace)'])).toBe('single')
    expect(photoCheckFromSteps([])).toBe('single')
  })
  it('agree wins when both are present, as on iOS', () => {
    expect(photoCheckFromSteps([DISAGREE_STEP, AGREE_STEP])).toBe('agree')
  })
})

describe('photoPrintFromGrey', () => {
  it('sets a bit where a pixel is darker than its right neighbour', () => {
    expect(photoPrintFromGrey(new Array(72).fill(0))).toBe(0n)
    const rising = Array.from({ length: 72 }, (_, i) => i % 9)
    expect(photoPrintFromGrey(rising)).toBe((1n << 64n) - 1n)
    const falling = Array.from({ length: 72 }, (_, i) => 8 - (i % 9))
    expect(photoPrintFromGrey(falling)).toBe(0n)
  })
  it('reads row by row, left to right, first pixel in the top bit', () => {
    const px = new Array(72).fill(5)
    px[1] = 9 // first row: px[0] < px[1]
    expect(photoPrintFromGrey(px)).toBe(1n << 63n)
    const last = new Array(72).fill(5)
    last[71] = 9 // last row: px[70] < px[71]
    expect(photoPrintFromGrey(last)).toBe(1n)
  })
  it('needs 9 x 8 pixels', () => {
    expect(() => photoPrintFromGrey(new Array(71).fill(0))).toThrow()
  })
})

describe('samePhoto', () => {
  it('is the same up to 6 differing bits', () => {
    const a = 0xf0f0f0f0f0f0f0f0n
    expect(samePhoto(a, a)).toBe(true)
    expect(samePhoto(a, a ^ 0b111111n)).toBe(true)
    expect(samePhoto(a, a ^ 0b1111111n)).toBe(false)
    expect(samePhoto(a, a ^ (1n << 63n) ^ 1n)).toBe(true)
  })
  it('a missing print is never the same', () => {
    expect(samePhoto(null, 0n)).toBe(false)
    expect(samePhoto(0n, undefined)).toBe(false)
    expect(samePhoto(null, null)).toBe(false)
  })
})
