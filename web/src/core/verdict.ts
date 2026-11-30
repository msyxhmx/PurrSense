// Port of Verdict in ios/PurrSense/Design/Theme.swift.

import type { Reading } from './models'
import type { PhotoCheck } from './photoCheck'

export type Verdict = 'calm' | 'signs' | 'unsure' | 'pain'

export function verdict(painScore: number, threshold: number, signs: string[], check: PhotoCheck): Verdict {
  if (painScore >= threshold) return check === 'agree' ? 'pain' : 'unsure'
  if (check === 'disagree') return 'unsure'
  return signs.length === 0 ? 'calm' : 'signs'
}

export const readingVerdict = (r: Reading, threshold: number) => verdict(r.painScore, threshold, r.signs, r.check)

export const verdictTitle: Record<Verdict, string> = {
  calm: 'No strong pain signs',
  signs: 'Something to check',
  unsure: 'Not confirmed',
  pain: 'Possible pain',
}

export const verdictShort: Record<Verdict, string> = {
  calm: 'Looks fine',
  signs: 'Check signs',
  unsure: 'Not confirmed',
  pain: 'Possible pain',
}

/** The tone used for colours: calm (green), sign (amber) or pain (red). */
export const verdictTone = (v: Verdict): 'calm' | 'sign' | 'pain' => (v === 'calm' ? 'calm' : v === 'pain' ? 'pain' : 'sign')

/** The flat pastel behind a result. */
export const verdictPastel = (v: Verdict): 'sage' | 'peach' | 'pink' => (v === 'calm' ? 'sage' : v === 'pain' ? 'pink' : 'peach')
