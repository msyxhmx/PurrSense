// Port of ios/PurrSense/Data/Scorability.swift.
// The Feline Grimace Scale is only for an awake cat that faces the camera and is not grooming, eating
// or vocalising (Evangelista et al. 2019). A number for any other photo would be made up.

import type { QuickRead } from './models'
import { storage } from './storage'

export const NOT_SCORED = ['faceHidden', 'turned', 'asleep', 'busy', 'covered', 'blurred'] as const
export type NotScored = (typeof NOT_SCORED)[number]

export const notScoredTitle: Record<NotScored, string> = {
  faceHidden: 'Face not visible',
  turned: 'Face turned or tilted',
  asleep: 'Looks asleep',
  busy: 'Grooming or eating',
  covered: 'Face partly covered',
  blurred: 'Too blurred',
}

export const notScoredAdvice: Record<NotScored, string> = {
  faceHidden: 'Take one from the front, with both eyes in view.',
  turned: 'Take one from the front, with both eyes in view.',
  // A cat in pain can lie with its eyes shut, so this never says the cat is fine.
  asleep: 'Scan again when your cat wakes up. If your cat is hard to wake or not itself, call your vet.',
  busy: 'Wait until your cat has finished.',
  covered: 'Take one with nothing in front of the face.',
  blurred: 'Wait until your cat is still, in good light.',
}

/** The signs without remarks about the photo itself ("hand covering part of face"). */
export function catSigns(q: Pick<QuickRead, 'signs'>): string[] {
  return q.signs.filter((s) => !['hand', 'cover', 'cage', 'bars', 'blur'].some((w) => s.toLowerCase().includes(w)))
}

/** What the model says it saw. Code decides, not the model. */
export function notScoredReason(q: QuickRead): NotScored | null {
  if (!q.faceVisible) return 'faceHidden'
  switch (q.state) {
    case 'asleep': return 'asleep'
    case 'grooming':
    case 'eating': return 'busy'
  }
  if (q.blurred) return 'blurred'
  if (q.covered) return 'covered'
  return null
}

/**
 * The on-device half (iOS uses Apple Vision's cat pose). Given eye and nose points in pixels, with
 * confidences, is the face usable? null: nothing against scoring, or no points, so the model decides.
 * The limits come from 16 photos of one kitten: a starting point, not a calibration.
 */
export interface FacePoint { x: number; y: number; confidence: number }
export function faceCheck(left?: FacePoint, right?: FacePoint, nose?: FacePoint): NotScored | null {
  if (!left || !right || !nose) return null
  if (Math.min(left.confidence, right.confidence, nose.confidence) < 0.75) return 'faceHidden'
  const gap = (a: FacePoint, b: FacePoint) => Math.hypot(a.x - b.x, a.y - b.y)
  const sides = [gap(left, nose), gap(right, nose)]
  if (Math.min(...sides) / Math.max(Math.max(...sides), 1) < 0.5) return 'turned'
  const roll = (Math.atan2(Math.abs(left.y - right.y), Math.abs(left.x - right.x)) * 180) / Math.PI
  return roll > 40 ? 'turned' : null
}

/** Readings in this browser that should not count, with the reason. Saved readings are never edited. */
export const NotScoredStore = {
  key: 'notScoredReadings',
  all(): Record<string, NotScored> {
    try {
      return JSON.parse(storage().get(this.key) ?? '{}')
    } catch {
      return {}
    }
  },
  reason(id: string): NotScored | undefined {
    return this.all()[id]
  },
  set(reason: NotScored | null, id: string) {
    const all = this.all()
    if (reason) all[id] = reason
    else delete all[id]
    storage().set(this.key, JSON.stringify(all))
  },
}
