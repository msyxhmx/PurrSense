// The words for each grimace score, from ios/PurrSense/Views/ResultView.swift.
import type { Unit } from './models'

export const unitName: Record<Unit, string> = {
  ears: 'Ears', eyes: 'Eyes', muzzle: 'Muzzle', whiskers: 'Whiskers', head: 'Head',
}

/** What 0, 1 and 2 look like, from the Feline Grimace Scale. */
export const unitWords: Record<Unit, [string, string, string]> = {
  ears: ['Facing forward', 'Slightly apart', 'Flat, turned out'],
  eyes: ['Open', 'Partly closed', 'Squeezed'],
  muzzle: ['Round, relaxed', 'A little tense', 'Tense, flat'],
  whiskers: ['Loose, curved', 'Straighter', 'Straight, forward'],
  head: ['Above the shoulders', 'Level with the shoulders', 'Below, or tilted'],
}

/** The same, short enough for three side by side. */
export const unitShort: Record<Unit, [string, string, string]> = {
  ears: ['Forward', 'Apart', 'Flat'],
  eyes: ['Open', 'Partly', 'Squeezed'],
  muzzle: ['Relaxed', 'A little', 'Tense'],
  whiskers: ['Curved', 'Straighter', 'Straight'],
  head: ['Up', 'Level', 'Low'],
}
