// Turns the raw TwoBrain trace (the steps saved in a reading's `brains` map) into the rows the
// result shows: one row per stage, with a badge for where it ran and the time it took.

import type { Brain, TraceStep } from './models'
import { AGREE_STEP, DISAGREE_STEP } from './photoCheck'

export interface TraceRow {
  key: 'cat' | 'see' | 'who' | 'rules' | 'note' | 'deep' | 'other'
  title: string
  detail: string
  brain: Brain
  /** null for fixed rules, which take no measurable time. */
  millis: number | null
}

export interface TraceContext {
  catName?: string
  /** Face total before the usual face, and what was taken off. */
  faceTotal?: number
  usualTaken?: number
  score?: number
  threshold: number
  firstScore?: number
  onDevice: boolean
}

const kind = (step: string): TraceRow['key'] => {
  if (step.startsWith('Cat check')) return 'cat'
  if (step.startsWith('See')) return 'see'
  if (step.startsWith('Who') || step.startsWith('Photo embedding')) return 'who'
  if (step.startsWith('Usual face') || step === AGREE_STEP || step === DISAGREE_STEP || step.startsWith('Escalate')) return 'rules'
  if (step.startsWith('Care note')) return 'note'
  if (step.startsWith('Deep Check')) return 'deep'
  return 'other'
}

const ORDER: TraceRow['key'][] = ['cat', 'see', 'who', 'rules', 'note', 'deep', 'other']

export function traceRows(trace: TraceStep[], ctx: TraceContext): TraceRow[] {
  const groups = new Map<TraceRow['key'], TraceStep[]>()
  for (const t of trace) {
    const k = kind(t.step)
    groups.set(k, [...(groups.get(k) ?? []), t])
  }
  const rows: TraceRow[] = []
  for (const key of ORDER) {
    const steps = groups.get(key)
    if (!steps) continue
    const millis = steps.reduce((s, t) => s + t.millis, 0)
    // The brain that decided: the last step (Who after its embedding, See after a retry).
    const brain = steps[steps.length - 1].brain
    switch (key) {
      case 'cat':
        rows.push({ key, title: 'Cat check + crop', detail: 'Finds the cat and cuts out its face', brain, millis })
        break
      case 'see': {
        const retried = steps.length > 1 ? ', asked twice' : ''
        rows.push({ key, title: 'Read the face', detail: `Mood and five face areas, from the crop only${retried}`, brain, millis })
        break
      }
      case 'who': {
        const who = steps.find((t) => t.step.startsWith('Who'))
        const how = !who ? 'Same cat as the first photo' : who.step.includes('single cat') ? 'Your only cat' : who.step.includes('identify') ? 'Matched by description' : 'Photo match'
        const whoBrain = who?.brain ?? brain
        rows.push({ key, title: 'Who is it', detail: ctx.catName ? `${how}: ${ctx.catName}` : `${how}: not one of your cats`, brain: whoBrain, millis: whoBrain === 'RULES' ? null : millis })
        break
      }
      case 'rules': {
        const names = steps.map((t) => t.step)
        const usual = names.some((n) => n.startsWith('Usual face'))
        const two = names.find((n) => n === AGREE_STEP || n === DISAGREE_STEP)
        const parts: string[] = []
        if (usual && ctx.faceTotal != null && ctx.usualTaken) parts.push(`${ctx.faceTotal} − ${ctx.usualTaken} = ${ctx.faceTotal - ctx.usualTaken}`)
        if (two === AGREE_STEP) parts.push(`both photos reached ${ctx.threshold}`)
        if (two === DISAGREE_STEP) parts.push(`the photos disagree`)
        const escalated = names.some((n) => n.startsWith('Escalate'))
        if (escalated && parts.length === 0) parts.push(`score ${ctx.score ?? ''} or signs: a closer look`)
        const title = usual && two ? 'Usual face + two-photo check' : usual ? 'Usual face' : two ? 'Two-photo check' : 'Escalation rule'
        rows.push({ key, title, detail: `No AI: ${parts.join(', and ')}`, brain: 'RULES', millis: null })
        break
      }
      case 'note':
        rows.push({
          key, title: 'Care note', brain, millis: brain === 'RULES' ? null : millis,
          detail: brain === 'ON_DEVICE' ? 'Gemini Nano, in Chrome' : brain === 'CLOUD' ? (ctx.onDevice ? 'Cloud fallback' : 'Cloud: no on-device model here') : 'Built from the facts: no AI note passed the checks',
        })
        break
      case 'deep':
        rows.push({ key, title: 'Deep Check', detail: `A closer look, because the score is ${ctx.threshold} or more, or signs were seen`, brain, millis })
        break
      default:
        for (const t of steps) rows.push({ key, title: t.step, detail: '', brain: t.brain, millis: t.millis })
    }
  }
  return rows
}

/** Steps that ran on this computer, fixed rules included (they need no AI at all). */
export const localCount = (rows: TraceRow[]) => rows.filter((r) => r.brain !== 'CLOUD').length

/** "84 ms", "1,420 ms"; whole seconds once past 10 s. */
export function formatMillis(ms: number | null): string {
  if (ms == null) return ''
  if (ms >= 10_000) return `${(ms / 1000).toFixed(1)} s`
  return `${ms.toLocaleString('en-US')} ms`
}

/** The `brains` map saved with a reading: step name to where it ran. The rules allow 10 entries. */
export function brainsMap(trace: TraceStep[], max = 10): Record<string, Brain> {
  const m = new Map<string, Brain>()
  for (const t of trace) {
    m.delete(t.step) // the last time a step ran wins, and moves to the end
    m.set(t.step, t.brain)
  }
  let entries = [...m.entries()]
  if (entries.length > max) {
    // Keep the steps that explain the score (usual face, two-photo check) and drop the oldest others.
    const keep = (s: string) => s.startsWith('Usual face') || s === AGREE_STEP || s === DISAGREE_STEP
    const kept = entries.filter(([s]) => keep(s))
    const rest = entries.filter(([s]) => !keep(s))
    entries = [...rest.slice(rest.length - (max - kept.length)), ...kept]
  }
  return Object.fromEntries(entries)
}

/** The trace again, from a saved reading's `brains` map (no timings are saved). */
export function traceFromBrains(brains: Record<string, Brain> | undefined): TraceStep[] {
  return Object.entries(brains ?? {}).map(([step, brain]) => ({ step, brain, millis: 0 }))
}
