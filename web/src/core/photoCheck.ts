// Port of ios/PurrSense/Data/PhotoCheck.swift.
// One photo can mislead: the same one has scored 2 and 4 on two runs. "Possible pain" needs two
// different photos that both reach the threshold.

export type PhotoCheck = 'single' | 'agree' | 'disagree'

/** Saved with the reading as one of its steps, so it needs no new field in the database. */
export const AGREE_STEP = 'Two photos agree'
export const DISAGREE_STEP = 'Two photos disagree'

export function photoCheckStep(c: PhotoCheck): string | null {
  return c === 'agree' ? AGREE_STEP : c === 'disagree' ? DISAGREE_STEP : null
}

export function photoCheckFromSteps(steps: string[]): PhotoCheck {
  return steps.includes(AGREE_STEP) ? 'agree' : steps.includes(DISAGREE_STEP) ? 'disagree' : 'single'
}

export function comparePhotos(first: number, second: number, threshold: number): PhotoCheck {
  return first >= threshold && second >= threshold ? 'agree' : 'disagree'
}

/**
 * Tells a new photo from the same one picked twice, also after resizing or re-saving: a 64-bit
 * difference hash of the photo shrunk to 9 x 8 grey pixels (row by row, left to right).
 */
export function photoPrintFromGrey(px: ArrayLike<number>): bigint {
  const w = 9, h = 8
  if (px.length < w * h) throw new Error('photoPrint needs 9 x 8 pixels')
  let bits = 0n
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w - 1; x++) {
      bits = (bits << 1n) | (px[y * w + x] < px[y * w + x + 1] ? 1n : 0n)
    }
  }
  return bits
}

export function samePhoto(a: bigint | null | undefined, b: bigint | null | undefined): boolean {
  if (a == null || b == null) return false
  let x = a ^ b, n = 0
  while (x) { n += Number(x & 1n); x >>= 1n }
  return n <= 6
}
