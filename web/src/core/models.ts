// Port of ios/PurrSense/Data/Models.swift. Keep the rules identical on every platform.

import type { PhotoCheck } from './photoCheck'
import type { NotScored } from './scorability'

/** Where a pipeline step actually ran. Shown as a badge in the TwoBrain trace. */
export type Brain = 'ON_DEVICE' | 'CLOUD' | 'RULES'

export interface TraceStep {
  step: string
  brain: Brain
  millis: number
}

/**
 * `embedding` is an image embedding of the enrolment photo, used to recognise the cat. It is empty
 * for cats registered before photo matching existed, which fall back to matching `appearance` text.
 */
export interface Cat {
  id: string
  name: string
  appearance: string
  embedding: number[]
  /** Epoch milliseconds. */
  createdAt: number
}

/** Feline Grimace Scale (Evangelista et al., 2019): five action units scored 0-2, total /10. */
export interface Grimace {
  ears: number
  eyes: number
  muzzle: number
  whiskers: number
  head: number
}

export const UNITS = ['ears', 'eyes', 'muzzle', 'whiskers', 'head'] as const
export type Unit = (typeof UNITS)[number]

export function grimace(ears = 0, eyes = 0, muzzle = 0, whiskers = 0, head = 0): Grimace {
  return { ears, eyes, muzzle, whiskers, head }
}

const clampUnit = (v: number) => Math.min(Math.max(v, 0), 2)

export function grimaceTotal(g: Grimace): number {
  return UNITS.reduce((sum, u) => sum + clampUnit(g[u]), 0)
}

/** Pain score used for the alert: the raw total plus the Remote Config offset, kept within 0-10. */
export function painScore(g: Grimace, offset: number): number {
  return Math.min(Math.max(grimaceTotal(g) + offset, 0), 10)
}

/** Each score less the cat's usual one, never below 0. */
export function beyond(g: Grimace, usual: Grimace | null | undefined): Grimace {
  if (!usual) return { ...g }
  return {
    ears: Math.max(g.ears - usual.ears, 0),
    eyes: Math.max(g.eyes - usual.eyes, 0),
    muzzle: Math.max(g.muzzle - usual.muzzle, 0),
    whiskers: Math.max(g.whiskers - usual.whiskers, 0),
    head: Math.max(g.head - usual.head, 0),
  }
}

/** Mood is positive / neutral / negative: the research found no basis for finer cat mood labels. */
export const Mood = {
  positiveWords: new Set(['positive', 'relaxed', 'playful', 'content', 'happy', 'comfortable', 'affectionate']),
  neutralWords: new Set(['neutral', 'alert', 'sleepy', 'calm', 'curious', 'resting', 'neutral-ish']),
  negativeWords: new Set([
    'negative', 'anxious', 'fearful', 'irritated', 'uncomfortable', 'stressed',
    'scared', 'afraid', 'angry', 'aggressive', 'agitated', 'tense', 'pain', 'painful', 'distressed',
  ]),

  /** Maps a model's mood word onto the 3 classes. Any negative word wins. */
  normalize(raw: string): 'positive' | 'neutral' | 'negative' | 'unknown' {
    const words = raw.toLowerCase().split(/[^a-z-]+/).filter(Boolean)
    const has = (set: Set<string>) => words.some((w) => set.has(w))
    if (has(Mood.negativeWords)) return 'negative'
    if (has(Mood.positiveWords)) return 'positive'
    if (has(Mood.neutralWords)) return 'neutral'
    return 'unknown'
  },
}

/** Output of the "See" step. */
export interface QuickRead {
  cat: boolean
  faceVisible: boolean
  appearance: string
  mood: string
  moodConfidence: number
  fgs: Grimace
  signs: string[]
  /** "awake", "asleep", "grooming" or "eating". */
  state: string
  covered: boolean
  blurred: boolean
  /** On-device embedding of the cat crop; not part of the model's JSON. */
  embedding: number[]
}

export function emptyQuickRead(): QuickRead {
  return {
    cat: false, faceVisible: false, appearance: '', mood: 'unknown', moodConfidence: 0,
    fgs: grimace(), signs: [], state: 'awake', covered: false, blurred: false, embedding: [],
  }
}

export interface IdMatch {
  catId: string
  confidence: number
}

export interface DeepCheck {
  /** none | monitor | vet_soon | vet_urgent */
  urgency: string
  fgs: Grimace
  findings: string[]
  summary: string
}

/** Rule-based escalation: no model involved, fully explainable. */
export const Escalation = {
  needsDeepCheck(read: QuickRead, threshold: number, painOffset: number): boolean {
    return read.cat && (painScore(read.fgs, painOffset) >= threshold || read.signs.length > 0)
  },
}

/** Stored in Firestore. The photo itself is never uploaded or stored. */
export interface Reading {
  id: string
  catId: string
  mood: string
  moodConfidence: number
  /** Raw model total. */
  grimaceTotal: number
  /** What the alert uses: the total beyond the usual face, plus the pain offset. */
  painScore: number
  signs: string[]
  careNote: string
  deepUrgency?: string
  deepSummary?: string
  createdAt: number
  grimace?: Grimace
  /** Set in this browser when the photo should not have been scored. */
  notScored?: NotScored
  check: PhotoCheck
  /** Points taken off for the cat's usual face. */
  usualTaken: number
  /** The steps and where they ran, as saved. */
  brains?: Record<string, Brain>
}

export interface Analysis {
  quick: QuickRead
  matchedCat: Cat | null
  careNote: string
  deep: DeepCheck | null
  trace: TraceStep[]
  alertThreshold: number
  painOffset: number
  check: PhotoCheck
  firstScore?: number
  usual: Grimace | null
}

/** The Deep Check's scores win when it ran. */
export const analysisGrimace = (a: Analysis): Grimace => a.deep?.fgs ?? a.quick.fgs
export const analysisCounted = (a: Analysis): Grimace => beyond(analysisGrimace(a), a.usual)
export const analysisUsualTaken = (a: Analysis): number =>
  grimaceTotal(analysisGrimace(a)) - grimaceTotal(analysisCounted(a))
export const analysisPainScore = (a: Analysis): number => painScore(analysisCounted(a), a.painOffset)

export interface AppConfig {
  cloudQuickModel: string
  cloudDeepModel: string
  grimaceThreshold: number
  /** Points added to Gemini's grimace total before the alert check. 0 since 30 Nov 2026. */
  painOffset: number
  /** Minimum cosine similarity for a photo match; below it the cat counts as unknown. */
  catIdMinSimilarity: number
}

export const defaultConfig = (): AppConfig => ({
  cloudQuickModel: 'gemini-3.5-flash-lite',
  cloudDeepModel: 'gemini-3.5-flash-lite',
  grimaceThreshold: 4,
  painOffset: 0,
  catIdMinSimilarity: 0.6,
})

/** The limits in firebase/firestore.rules. */
export const Limits = {
  name: 50,
  appearance: 500,
  mood: 20,
  signs: 20,
  careNote: 2000,
  deepText: 2000,
  brains: 10,
  embedding: 2048,
  /** The catId that readings of unmatched cats are saved under. */
  unknownCat: 'unknown',
} as const

/** Cosine similarity in [-1, 1]; 0 when the vectors can't be compared. */
export function cosine(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0
  let dot = 0, na = 0, nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]; na += a[i] * a[i]; nb += b[i] * b[i]
  }
  return na === 0 || nb === 0 ? 0 : dot / (Math.sqrt(na) * Math.sqrt(nb))
}
