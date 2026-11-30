// Port of ios/PurrSense/AI/ModelJSON.swift plus the lenient decoders in Models.swift.
// Models often write slightly off-format JSON: wrapped in prose or code fences, trailing commas,
// scores as 1.0 or "1", a single sign as a string.

import {
  emptyQuickRead, grimace, Mood,
  type DeepCheck, type Grimace, type IdMatch, type QuickRead,
} from './models'

/** The first balanced `{...}` in `text`, ignoring braces inside strings. */
export function extractObject(text: string | null | undefined): string | null {
  if (!text) return null
  const start = text.indexOf('{')
  if (start < 0) return null
  let depth = 0, inString = false, escaped = false
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') inString = false
    } else if (c === '"') inString = true
    else if (c === '{') depth++
    else if (c === '}') {
      depth--
      if (depth === 0) return text.slice(start, i + 1)
    }
  }
  return null
}

export const removeTrailingCommas = (s: string) => s.replace(/,\s*([}\]])/g, '$1')

type Obj = Record<string, unknown>

function parseObject(text: string | null | undefined): Obj | null {
  const raw = extractObject(text)
  if (!raw) return null
  try {
    const v = JSON.parse(removeTrailingCommas(raw))
    return v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null
  } catch {
    return null
  }
}

class Unreadable extends Error {}

/** Swift's trimmingCharacters(in: .whitespaces): spaces and tabs, not line breaks. */
const trimSpaces = (s: string) => s.replace(/^[\t\p{Zs}]+|[\t\p{Zs}]+$/gu, '')

/** Swift's Double(String): a decimal or hex number, or inf / nan. null when it is neither. */
function swiftDouble(s: string): number | null {
  if (/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)) return Number(s)
  if (/^[+-]?0[xX]/.test(s)) return Number.NaN // hex floats: rare enough to count as unreadable
  if (/^[+-]?(inf|infinity|nan)$/i.test(s)) return Number.NaN
  return null
}

/**
 * 1, 1.0, "1" and "1.4" all read as 1, and a missing score reads as 0. Anything else ("unclear",
 * null, "high", NaN) throws: reading it as 0 would hide pain, so the whole answer is unreadable.
 */
export function lenientScore(o: Obj, key: string): number {
  if (!(key in o)) return 0
  const v = o[key]
  let d: number | null = null
  if (typeof v === 'number') d = v
  else if (typeof v === 'string') d = swiftDouble(trimSpaces(v))
  if (d === null || !Number.isFinite(d)) throw new Unreadable(`Unreadable grimace score: ${key}`)
  // Swift's .rounded() rounds half away from zero.
  return Math.sign(d) * Math.round(Math.abs(d))
}

export function lenientDouble(o: Obj, key: string, fallback = 0): number {
  const v = o[key]
  if (typeof v === 'number' && Number.isFinite(v)) return v
  if (typeof v === 'string') {
    const d = swiftDouble(trimSpaces(v))
    if (d !== null && !Number.isNaN(d)) return d
  }
  return fallback
}

/** true, 1, "yes" and "true" read as true. */
export function lenientFlag(o: Obj, key: string): boolean {
  const v = o[key]
  if (typeof v === 'boolean') return v
  if (typeof v === 'number') return v === 1
  if (typeof v === 'string') return ['yes', 'y', 'true', '1'].includes(trimSpaces(v).toLowerCase())
  return false
}

const noneWords = new Set(['', 'none', 'no', 'n/a', 'na', 'null', '[]'])

/** A list of strings; a single string becomes a one-item list, and "none" becomes empty. */
export function lenientList(o: Obj, key: string): string[] {
  const keep = (s: string) => !noneWords.has(trimSpaces(s).toLowerCase())
  const v = o[key]
  if (Array.isArray(v)) {
    if (!v.every((x) => x === null || typeof x === 'string')) return []
    return (v.filter((x) => typeof x === 'string') as string[]).filter(keep)
  }
  if (typeof v === 'string' && keep(v)) return [v]
  return []
}

const str = (o: Obj, key: string, fallback: string) => (typeof o[key] === 'string' ? (o[key] as string) : fallback)

function decodeGrimace(v: unknown): Grimace {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Unreadable('fgs is not an object')
  const o = v as Obj
  return grimace(
    lenientScore(o, 'ears'), lenientScore(o, 'eyes'), lenientScore(o, 'muzzle'),
    lenientScore(o, 'whiskers'), lenientScore(o, 'head'),
  )
}

/** The "See" answer, or null when it can't be read (the caller retries once). */
export function parseQuickRead(text: string | null | undefined): QuickRead | null {
  const o = parseObject(text)
  if (!o) return null
  try {
    const q = emptyQuickRead()
    q.cat = lenientFlag(o, 'cat')
    q.faceVisible = lenientFlag(o, 'face_visible')
    q.appearance = str(o, 'appearance', '')
    q.mood = Mood.normalize(str(o, 'mood', ''))
    q.moodConfidence = lenientDouble(o, 'mood_confidence')
    // An unreadable score fails the whole answer. With no cat the scores mean nothing.
    if (q.cat && 'fgs' in o) q.fgs = decodeGrimace(o.fgs)
    q.signs = lenientList(o, 'signs')
    q.state = str(o, 'state', 'awake').toLowerCase()
    q.covered = 'covered' in o && lenientFlag(o, 'covered')
    q.blurred = 'blurred' in o && lenientFlag(o, 'blurred')
    return q
  } catch (e) {
    if (e instanceof Unreadable) return null
    throw e
  }
}

export function parseIdMatch(text: string | null | undefined): IdMatch | null {
  const o = parseObject(text)
  if (!o) return null
  return { catId: str(o, 'cat_id', 'unknown'), confidence: lenientDouble(o, 'confidence') }
}

export function parseDeepCheck(text: string | null | undefined): DeepCheck | null {
  const o = parseObject(text)
  if (!o) return null
  try {
    return {
      urgency: str(o, 'urgency', 'monitor'),
      fgs: 'fgs' in o ? decodeGrimace(o.fgs) : grimace(),
      findings: lenientList(o, 'findings'),
      summary: str(o, 'summary', ''),
    }
  } catch (e) {
    if (e instanceof Unreadable) return null
    throw e
  }
}

/** Neither the first answer nor the retry could be read as JSON. */
export class UnreadableAnswerError extends Error {
  constructor() {
    super("The AI's answer couldn't be read. Please try the photo again.")
  }
}
