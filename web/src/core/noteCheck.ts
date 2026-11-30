// Port of ios/PurrSense/Data/NoteCheck.swift.
// The small on-device model writes letters, invents illnesses and once took a cat called Latte for a
// coffee. A note is shown only if it passes these checks; otherwise one is put together from the facts.

import type { Reading } from './models'

const letter = ['dear ', 'hi ', 'hello', 'hey ', 'best,', 'best regards', 'regards', 'sincerely', 'take care!',
  'warmly', 'thank you', 'i hope', 'i wanted', "i'm ", 'i am ', "i've ", 'i noticed', 'i recommend', 'subject:']
const wrong = ['coffee', 'drink', 'beans', 'recipe', 'café', 'cafe', 'barista', 'delivery', 'service', 'dog', 'puppy',
  'infection', 'conjunctivitis', 'disease', 'arthritis', 'fever', 'virus', 'flu', 'allerg', 'injur', 'diagnos',
  'is an animal', 'is a cat', 'here is', 'unwell', 'distress', 'not feeling', 'symptom', 'suffer', 'vet', 'discharge',
  'health', 'curio', 'focus', 'alertness', 'attentive',
  'antibiotic', 'medicat', 'painkiller', 'drops', 'dose', 'grimace', '/10', 'json']
const sexed = [' he ', ' she ', ' his ', ' her ', ' him ', ' hers ', ' its ', ' it ', " he's ", " she's "]

/** Swift's String.count counts characters (grapheme clusters), not UTF-16 units. */
const charCount = (s: string) => [...new Intl.Segmenter().segment(s)].length

export const NoteCheck = {
  ok(note: string, name: string): boolean {
    const t = ' ' + note.toLowerCase().replaceAll('\n', ' ') + ' '
    const n = charCount(note)
    if (n < 20 || n > 200 || note.includes('\n') || note.includes('[') || note.includes('{') || note.includes('*')) return false
    if (name !== 'your cat' && !t.includes(name.toLowerCase())) return false
    // A cat may be called Coffee, or Virus: its own name never counts against it.
    const rest = name === 'your cat' ? t : t.replaceAll(name.toLowerCase(), 'the cat')
    return !letter.some((w) => rest.includes(' ' + w)) && !wrong.some((w) => rest.includes(w)) && !sexed.some((w) => rest.includes(w))
  },

  /** What to do is never left to the model. */
  closing(high: boolean, signs: string[]): string {
    const seen = signs.map((s) => s.toLowerCase()).join(', ')
    if (!seen) return high ? ' Call your vet if it stays that way.' : ''
    return ` The photo also shows ${seen}. Call your vet if it stays.`
  },

  plain(name: string, high: boolean, signs: string[]): string {
    const who = name === 'your cat' ? 'Your cat' : name
    const face = high ? `${who}'s face looks tense in this photo.` : `${who}'s face shows no strong pain signs in this photo.`
    return face + NoteCheck.closing(high, signs)
  },

  /** From the lines given to the model: "Thu 26 Nov: mood neutral, pain 3/10". */
  trend(name: string, lines: string[]): string {
    const scores = lines.flatMap((l) => {
      const m = l.match(/pain (\d+)\/10/)
      return m ? [Number(m[1])] : []
    })
    if (scores.length === 0) return 'No scores yet.'
    const last = scores[0], low = Math.min(...scores), high = Math.max(...scores)
    if (low === high) return `${name}'s last ${scores.length === 1 ? 'score was' : `${scores.length} scores were all`} ${last} out of 10.`
    return `${name}'s last ${scores.length} scores were between ${low} and ${high} out of 10. The newest is ${last}.`
  },

  /** The note to show for a saved reading: only notes written since these checks are kept as they are. */
  show(r: Reading, name: string, threshold: number): string {
    const high = r.painScore >= threshold
    const end = NoteCheck.closing(high, r.signs)
    if (r.careNote.endsWith(end) && NoteCheck.ok(r.careNote.slice(0, r.careNote.length - end.length), name)) return r.careNote
    return NoteCheck.plain(name, high, r.signs)
  },
}
