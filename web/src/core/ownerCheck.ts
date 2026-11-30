// Port of ios/PurrSense/Data/OwnerCheck.swift.
// Questions for the owner when a photo looks like a sick cat. Plain rules, no model: the same answers
// always give the same advice. They sort how soon to see a vet, and never name an illness.

import { storage } from './storage'

export const OWNER_QUESTIONS = ['now', 'breathing', 'weak', 'pee', 'eating', 'eye', 'nose', 'vomiting', 'quiet'] as const
export type OwnerQuestion = (typeof OWNER_QUESTIONS)[number]
export type OwnerAnswer = 'yes' | 'no' | 'unsure'
export type Answers = Partial<Record<OwnerQuestion, OwnerAnswer>>

/** The ones worth asking for these signs, most urgent first. */
export function askedQuestions(signs: string[]): OwnerQuestion[] {
  const text = signs.join(' ').toLowerCase()
  const list: OwnerQuestion[] = ['now', 'breathing', 'weak', 'pee', 'eating']
  if (['eye', 'squint', 'tear'].some((w) => text.includes(w))) list.push('eye')
  if (['nasal', 'nose', 'sneez'].some((w) => text.includes(w))) list.push('nose')
  return [...list, 'vomiting', 'quiet']
}

export function questionText(q: OwnerQuestion, name: string): string {
  switch (q) {
    case 'now': return `Is ${name} like this now?`
    case 'breathing': return 'Trouble breathing?'
    case 'weak': return 'Collapsed, or hard to wake?'
    case 'pee': return 'Straining to pee, or no pee today?'
    case 'eating': return 'Eating as usual?'
    case 'eye': return 'Eye held shut, cloudy or hurt?'
    case 'nose': return 'Sneezing or a blocked nose?'
    case 'vomiting': return 'Vomiting or diarrhoea today?'
    case 'quiet': return 'Hiding, limping or quieter than usual?'
  }
}

export function questionHint(q: OwnerQuestion): string | null {
  if (q === 'breathing') return 'Open mouth, fast or noisy'
  if (q === 'now') return "No means it's an older photo"
  return null
}

/** Short label for a reason chip on the result ("Eye", "Not eating as usual"). */
export function reasonLabel(q: OwnerQuestion, answer?: OwnerAnswer): string {
  const unsure = answer === 'unsure'
  switch (q) {
    case 'now': return 'Now'
    case 'breathing': return unsure ? 'Breathing: not sure' : 'Trouble breathing'
    case 'weak': return unsure ? 'Hard to wake: not sure' : 'Collapsed or hard to wake'
    case 'pee': return unsure ? 'Peeing: not sure' : 'Straining to pee'
    case 'eating': return 'Not eating as usual'
    case 'eye': return 'Eye'
    case 'nose': return 'Nose'
    case 'vomiting': return 'Vomiting or diarrhoea'
    case 'quiet': return 'Quieter than usual'
  }
}

/** The answer that means trouble. For `eating` it is "no". */
export const badAnswer = (q: OwnerQuestion): OwnerAnswer => (q === 'eating' ? 'no' : 'yes')
/** Trouble here cannot wait. */
export const isUrgent = (q: OwnerQuestion) => q === 'breathing' || q === 'weak' || q === 'pee'
/** "Is it like this now?" has no "Not sure". */
export const answerChoices = (q: OwnerQuestion): OwnerAnswer[] => (q === 'now' ? ['yes', 'no'] : ['yes', 'no', 'unsure'])
export const answerLabel = (a: OwnerAnswer) => (a === 'unsure' ? 'Not sure' : a === 'yes' ? 'Yes' : 'No')

export type TriageLevel = 'now' | 'today' | 'watch' | 'older'
export interface Triage {
  level: TriageLevel
  /** What the owner said that led here. */
  reasons: OwnerQuestion[]
}

/** confirmedPain: two photos agreed. */
export function triage(answers: Answers, confirmedPain: boolean): Triage {
  const bad = OWNER_QUESTIONS.filter((q) => q !== 'now' && answers[q] === badAnswer(q))
  const unsureUrgent = OWNER_QUESTIONS.filter((q) => isUrgent(q) && answers[q] === 'unsure')
  // Trouble the owner reports always counts, whatever they said about the photo's age.
  if (bad.some(isUrgent)) return { level: 'now', reasons: bad }
  if (answers.now === 'no' && bad.length === 0 && unsureUrgent.length === 0) return { level: 'older', reasons: [] }
  // Not being sure about an urgent sign is worth a call.
  const reasons = [...bad, ...unsureUrgent]
  return { level: confirmedPain || reasons.length > 0 ? 'today' : 'watch', reasons }
}

export const triageTitle: Record<TriageLevel, string> = {
  now: 'Go to a vet now',
  today: 'Call your vet today',
  watch: 'Keep watching',
  older: 'Older photo',
}

export const triageAdvice: Record<TriageLevel, string> = {
  now: "This can't wait. Call on the way if you can.",
  today: 'Tell them what you saw and show them the photo.',
  watch: "Scan again tomorrow. If it's still there, or a kitten stops eating, call your vet.",
  older: 'Scan again now if you want to know how your cat is today.',
}

/** The owner's answers, kept in this browser only: the database has no place for them. */
export const TriageStore = {
  key: (id: string) => `triage-${id}`,
  get(readingId: string): Triage | null {
    try {
      return JSON.parse(storage().get(this.key(readingId)) ?? 'null')
    } catch {
      return null
    }
  },
  save(t: Triage, readingId: string) {
    storage().set(this.key(readingId), JSON.stringify(t))
  },
}
