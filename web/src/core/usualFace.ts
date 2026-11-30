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
      if (s.startsWith(STEP_PREFIX)) {
        const n = Number(s.slice(STEP_PREFIX.length))
        if (Number.isInteger(n)) return n
      }
    }
    return 0
  },
}
