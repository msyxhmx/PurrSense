// Port of ios/PurrSense/Data/UsualFace.swift.
// How a cat's face looks when it is well, as its owner describes it. The Feline Grimace Scale is about
// change from a cat's own normal, so a scan counts only what goes beyond this. Kept in this browser.

import { grimace, grimaceTotal, UNITS, type Grimace } from './models'
import { storage } from './storage'

const key = (catId: string) => 'usualFace.' + catId
const STEP_PREFIX = 'Usual face -'

export const UsualFace = {
  of(catId: string | null | undefined): Grimace | null {
    if (!catId) return null
    const raw = storage().get(key(catId))
    if (!raw) return null
    try {
      const m = JSON.parse(raw) as Partial<Record<string, number>>
      const g = grimace()
      for (const u of UNITS) g[u] = Number.isInteger(m[u]) ? (m[u] as number) : 0
      return grimaceTotal(g) > 0 ? g : null
    } catch {
      return null
    }
  },

  save(g: Grimace | null, catId: string) {
    if (g && grimaceTotal(g) > 0) storage().set(key(catId), JSON.stringify(g))
    else storage().remove(key(catId))
  },

  /** Saved with the reading as one of its steps, so the score can be explained later. */
  step(taken: number): string | null {
    return taken > 0 ? `${STEP_PREFIX}${taken}` : null
  },

  taken(steps: string[]): number {
    for (const s of steps) {
      // Swift's Int(_:) reads only an optional sign and digits: "", "1.0", "1e1" and " 1" are skipped.
      const rest = s.startsWith(STEP_PREFIX) ? s.slice(STEP_PREFIX.length) : null
      if (rest !== null && /^[+-]?\d+$/.test(rest)) return Number(rest)
    }
    return 0
  },
}
