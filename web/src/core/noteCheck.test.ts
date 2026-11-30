import { describe, expect, it } from 'vitest'
import type { Reading } from './models'
import { NoteCheck } from './noteCheck'

const ok = NoteCheck.ok

describe('NoteCheck.ok', () => {
  it('passes a plain sentence that names the cat', () => {
    expect(ok("Kopi's face looks relaxed in this photo.", 'Kopi')).toBe(true)
    expect(ok('KOPI looks relaxed in this photo today.', 'Kopi')).toBe(true)
    expect(ok("Your cat's face looks relaxed in this photo.", 'your cat')).toBe(true)
  })
  it('needs the cat\'s name, unless it has none', () => {
    expect(ok("Your cat's face looks relaxed in this photo.", 'Kopi')).toBe(false)
  })
  it('is 20 to 200 characters, counted as Swift does', () => {
    expect(ok('Kopi looks calm now', 'Kopi')).toBe(false) // 19
    expect(ok('Kopi looks calm now.', 'Kopi')).toBe(true) // 20
    expect(ok('Kopi ' + 'a'.repeat(195), 'Kopi')).toBe(true) // 200
    expect(ok('Kopi ' + 'a'.repeat(196), 'Kopi')).toBe(false) // 201
    // A family emoji is one character in Swift, eleven UTF-16 units here.
    expect(ok('Kopi ' + 'a'.repeat(194) + '👨‍👩‍👧‍👦', 'Kopi')).toBe(true)
  })
  it('rejects line breaks, lists, JSON and markdown', () => {
    expect(ok('Kopi looks relaxed\nin this photo.', 'Kopi')).toBe(false)
    expect(ok('Kopi looks relaxed [in this photo].', 'Kopi')).toBe(false)
    expect(ok('{"note": "Kopi looks relaxed"}', 'Kopi')).toBe(false)
    expect(ok('**Kopi** looks relaxed in this photo.', 'Kopi')).toBe(false)
  })
  it('rejects letters', () => {
    expect(ok('Dear owner, Kopi looks relaxed today.', 'Kopi')).toBe(false)
    expect(ok('Hi there, Kopi looks relaxed today.', 'Kopi')).toBe(false)
    expect(ok('I noticed Kopi looks relaxed in this photo.', 'Kopi')).toBe(false)
    expect(ok("Kopi looks relaxed in this photo. Best, PurrSense", 'Kopi')).toBe(false)
    expect(ok('Subject: Kopi looks relaxed in this photo.', 'Kopi')).toBe(false)
  })
  it('a letter word only counts at the start of a word', () => {
    expect(ok('Kopi looks chill, with ears up in this photo.', 'Kopi')).toBe(true) // "chi" + "ll", not "hi "
  })
  it('rejects wrong words: drinks, dogs, illnesses, advice, scores', () => {
    for (const note of [
      'Kopi looks like a fresh cup of coffee.',
      'Kopi has an eye infection in this photo.',
      'Kopi looks unwell and needs a vet soon.',
      'Kopi scores 4/10 on this photo today.',
      'Kopi looks like a happy puppy today.',
      "Kopi's coat looks soft as velvet here.", // "vet" inside a word counts, as on iOS
    ]) expect(ok(note, 'Kopi')).toBe(false)
  })
  it('rejects he, she and it', () => {
    expect(ok('Kopi looks calm and her ears are forward.', 'Kopi')).toBe(false)
    expect(ok('Kopi looks calm, it is resting here.', 'Kopi')).toBe(false)
    expect(ok("Kopi's face looks calm, with its ears forward.", 'Kopi')).toBe(false)
    expect(ok("Kopi looks calm and he's resting now.", 'Kopi')).toBe(false)
  })
  it("the cat's own name never counts against it", () => {
    expect(ok("Coffee's face looks relaxed in this photo.", 'Coffee')).toBe(true)
    expect(ok('Virus looks relaxed in this photo today.', 'Virus')).toBe(true)
    expect(ok('Latte looks like a nice coffee today.', 'Latte')).toBe(false)
  })
})

describe('NoteCheck.closing and plain', () => {
  it('closing: high with no signs, low with none, any signs', () => {
    expect(NoteCheck.closing(true, [])).toBe(' Call your vet if it stays that way.')
    expect(NoteCheck.closing(false, [])).toBe('')
    expect(NoteCheck.closing(false, ['Squinting', 'Eye discharge'])).toBe(' The photo also shows squinting, eye discharge. Call your vet if it stays.')
  })
  it('plain', () => {
    expect(NoteCheck.plain('your cat', false, [])).toBe("Your cat's face shows no strong pain signs in this photo.")
    expect(NoteCheck.plain('Kopi', true, ['squinting'])).toBe(
      "Kopi's face looks tense in this photo. The photo also shows squinting. Call your vet if it stays.")
    expect(NoteCheck.plain('Kopi', true, [])).toBe("Kopi's face looks tense in this photo. Call your vet if it stays that way.")
  })
})

describe('NoteCheck.trend', () => {
  const line = (pain: number) => `Thu 26 Nov: mood neutral, pain ${pain}/10`
  it('no scores', () => {
    expect(NoteCheck.trend('Kopi', [])).toBe('No scores yet.')
    expect(NoteCheck.trend('Kopi', ['Thu 26 Nov: mood neutral'])).toBe('No scores yet.')
  })
  it('one score, or all the same', () => {
    expect(NoteCheck.trend('Kopi', [line(3)])).toBe("Kopi's last score was 3 out of 10.")
    expect(NoteCheck.trend('Kopi', [line(3), line(3)])).toBe("Kopi's last 2 scores were all 3 out of 10.")
  })
  it('a range, newest first', () => {
    expect(NoteCheck.trend('Kopi', [line(6), line(2), `${line(4)}, signs: squinting`])).toBe(
      "Kopi's last 3 scores were between 2 and 6 out of 10. The newest is 6.")
  })
})

describe('NoteCheck.show', () => {
  const r = (p: Partial<Reading>): Reading => ({
    id: 'r', catId: 'kopi', mood: 'neutral', moodConfidence: 0.8, grimaceTotal: 0, painScore: 0, signs: [],
    careNote: '', createdAt: 1, check: 'single', usualTaken: 0, ...p,
  })
  it('keeps a note written with these checks', () => {
    expect(NoteCheck.show(r({ careNote: "Kopi's face looks relaxed in this photo." }), 'Kopi', 4)).toBe("Kopi's face looks relaxed in this photo.")
    const note = "Kopi's ears look flat in this photo. The photo also shows squinting. Call your vet if it stays."
    expect(NoteCheck.show(r({ painScore: 5, signs: ['squinting'], careNote: note }), 'Kopi', 4)).toBe(note)
  })
  it('rebuilds an older note from the facts', () => {
    const old = "Kopi's ears and eyes look tense in this photo. A vet visit is a good idea if this continues."
    expect(NoteCheck.show(r({ painScore: 6, careNote: old }), 'Kopi', 4)).toBe(
      "Kopi's face looks tense in this photo. Call your vet if it stays that way.")
    expect(NoteCheck.show(r({ painScore: 1, careNote: 'Dear owner, Kopi is fine.' }), 'Kopi', 4)).toBe(
      "Kopi's face shows no strong pain signs in this photo.")
  })
})
