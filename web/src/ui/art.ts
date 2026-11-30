// The sample pictures and the colour each cat gets.

import calico from '../assets/photos/calico.jpg'
import calicoCut from '../assets/photos/calico-cutout.png'
import kopi from '../assets/photos/kopi.jpg'
import kopiCut from '../assets/photos/kopi-cutout.png'
import mochi from '../assets/photos/mochi.jpg'
import mochiCut from '../assets/photos/mochi-cutout.png'
import oyen from '../assets/photos/oyen.jpg'
import oyenCut from '../assets/photos/oyen-cutout.png'
import mascot from '../assets/mascot-laila.png'
import type { Cat } from '../core/models'
import { SampleScans } from '../core/sampleData'

export { mascot }

const photos: Record<string, string> = { calico, kopi, mochi, oyen, mascot }
const cutouts: Record<string, string> = { calico: calicoCut, kopi: kopiCut, mochi: mochiCut, oyen: oyenCut }

/** A sample scan's picture, by scan id or by file name. */
export function samplePhotoUrl(id: string): string {
  const scan = SampleScans.find((s) => s.id === id)
  return photos[scan?.photo ?? id] ?? mascot
}

export const sampleCutout = (catId: string | null | undefined): string | null => (catId ? cutouts[catId] ?? null : null)

export type Pastel = 'lilac' | 'sage' | 'peach' | 'sky' | 'stone' | 'pink'
const PASTELS: Pastel[] = ['lilac', 'sage', 'peach', 'sky', 'stone', 'pink']

/** One pastel per cat, in the order they were added (Theme.pastels on iOS). */
export function catPastel(cat: Cat | null | undefined, cats: Cat[]): Pastel {
  if (!cat) return 'stone'
  const i = cats.findIndex((c) => c.id === cat.id)
  return PASTELS[(i < 0 ? 0 : i) % PASTELS.length]
}
