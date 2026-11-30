// What a cat and a reading look like in Firestore, exactly as iOS and Android write them
// (Repository.swift / Repository.kt), within the limits in firebase/firestore.rules.
// Layout: users/{uid}/cats/{catId} and users/{uid}/cats/{catId}/readings/{readingId}.

import {
  analysisGrimace, analysisPainScore, grimace, grimaceTotal, Limits, Mood, UNITS,
  type Analysis, type Brain, type Cat, type Grimace, type Reading,
} from './models'
import { photoCheckFromSteps } from './photoCheck'
import { brainsMap } from './trace'
import { UsualFace } from './usualFace'

const clip = (s: string, n: number) => [...s].slice(0, n).join('')
const whole = (n: number, lo: number, hi: number) => Math.min(Math.max(Math.round(n), lo), hi)

export interface CatDoc {
  name: string
  appearance: string
  /** A vector of numbers, not the photo: the photo is never uploaded. */
  embedding: number[]
  /** Epoch milliseconds, as a number. */
  createdAt: number
}

export function catToDoc(name: string, appearance: string, embedding: number[], createdAt: number): CatDoc {
  return {
    name: clip(name.trim(), Limits.name),
    appearance: clip(appearance.trim(), Limits.appearance),
    embedding: embedding.slice(0, Limits.embedding).map(Number),
    createdAt: Math.round(createdAt),
  }
}

export function catFromDoc(id: string, d: Record<string, unknown>): Cat {
  return {
    id,
    name: typeof d.name === 'string' ? d.name : '',
    appearance: typeof d.appearance === 'string' ? d.appearance : '',
    embedding: Array.isArray(d.embedding) ? d.embedding.filter((x): x is number => typeof x === 'number') : [],
    createdAt: typeof d.createdAt === 'number' ? d.createdAt : 0,
  }
}

export interface ReadingDoc {
  mood: string
  moodConfidence: number
  grimaceTotal: number
  painScore: number
  grimace: Record<string, number>
  signs: string[]
  careNote: string
  brains: Record<string, Brain>
  createdAt: number
  deepUrgency?: string
  deepSummary?: string
}

/**
 * Whole numbers stay whole (the JS SDK writes a safe integer as an integer), so the rules' `is int`
 * checks pass. Deep Check fields are left out when there was none, as on iOS.
 */
export function readingToDoc(a: Analysis, createdAt: number): ReadingDoc {
  const g = analysisGrimace(a)
  const scores = Object.fromEntries(UNITS.map((u) => [u, whole(g[u], 0, 2)]))
  const doc: ReadingDoc = {
    mood: clip(a.quick.mood, Limits.mood),
    moodConfidence: Math.min(Math.max(Number.isFinite(a.quick.moodConfidence) ? a.quick.moodConfidence : 0, 0), 1),
    grimaceTotal: whole(grimaceTotal(g), 0, 10),
    painScore: whole(analysisPainScore(a), 0, 10),
    grimace: scores,
    signs: a.quick.signs.slice(0, Limits.signs),
    careNote: clip(a.careNote, Limits.careNote),
    brains: brainsMap(a.trace, Limits.brains),
    createdAt: Math.round(createdAt),
  }
  if (a.deep) {
    doc.deepUrgency = clip(a.deep.urgency, 20)
    doc.deepSummary = clip(a.deep.summary, Limits.deepText)
  }
  return doc
}

function grimaceFrom(raw: unknown): Grimace | undefined {
  if (!raw || typeof raw !== 'object' || Object.keys(raw).length === 0) return undefined
  const m = raw as Record<string, unknown>
  const g = grimace()
  for (const u of UNITS) g[u] = typeof m[u] === 'number' ? Math.trunc(m[u] as number) : 0
  return g
}

export function readingFromDoc(id: string, catId: string, d: Record<string, unknown>): Reading {
  const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined)
  const brains = (d.brains && typeof d.brains === 'object' ? d.brains : {}) as Record<string, Brain>
  const steps = Object.keys(brains)
  const total = num(d.grimaceTotal) ?? 0
  return {
    id, catId,
    mood: Mood.normalize(typeof d.mood === 'string' ? d.mood : ''),
    moodConfidence: num(d.moodConfidence) ?? 0,
    grimaceTotal: Math.trunc(total),
    // Readings saved before the offset existed have no painScore: use the raw total.
    painScore: Math.trunc(num(d.painScore) ?? total),
    signs: Array.isArray(d.signs) ? d.signs.filter((s): s is string => typeof s === 'string') : [],
    careNote: typeof d.careNote === 'string' ? d.careNote : '',
    deepUrgency: typeof d.deepUrgency === 'string' ? d.deepUrgency : undefined,
    deepSummary: typeof d.deepSummary === 'string' ? d.deepSummary : undefined,
    createdAt: num(d.createdAt) ?? 0,
    grimace: grimaceFrom(d.grimace),
    check: photoCheckFromSteps(steps),
    usualTaken: UsualFace.taken(steps),
    brains,
  }
}
