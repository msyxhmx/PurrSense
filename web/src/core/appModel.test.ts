import { beforeEach, describe, expect, it } from 'vitest'
import { AppModel, type ScanPhase } from './appModel'
import { analysisPainScore } from './models'
import { AGREE_STEP } from './photoCheck'
import { SampleBrain, SampleStore } from './sampleData'
import type { ScanPhoto } from './services'
import { memoryStorage, setStorage } from './storage'
import { TriageStore } from './ownerCheck'

const noWait = async () => {}
const photo = (sample: string): ScanPhoto => ({ url: '', blob: null, sample })

async function until(app: AppModel, kind: ScanPhase['kind']) {
  for (let i = 0; i < 200 && app.state.phase.kind !== kind; i++) await new Promise((r) => setTimeout(r, 0))
  expect(app.state.phase.kind).toBe(kind)
  return app.state.phase
}

let store: SampleStore
let app: AppModel

beforeEach(async () => {
  setStorage(memoryStorage())
  store = new SampleStore(noWait)
  app = new AppModel({ isSample: true, store, makeBrain: (c) => new SampleBrain(c, true, noWait), log: () => {} })
  await app.start()
  expect(app.state.ready).toBe(true)
})

describe('AppModel scan flow (sample mode)', () => {
  it('a calm scan ends in done, with no questions', async () => {
    app.scan(photo('oyen'))
    const p = await until(app, 'done')
    if (p.kind !== 'done') throw new Error()
    expect(analysisPainScore(p.analysis)).toBe(0)
    expect(p.analysis.check).toBe('single')
    expect(p.analysis.matchedCat?.id).toBe('oyen')
    expect(p.analysis.deep).toBeNull()
  })

  it("Kopi's high score needs a second photo, then asks the owner, then agrees", async () => {
    app.scan(photo('kopi'))
    const first = await until(app, 'needSecond')
    if (first.kind !== 'needSecond') throw new Error()
    expect(analysisPainScore(first.analysis)).toBeGreaterThanOrEqual(app.threshold)
    expect(first.note).toBeNull()
    expect(first.analysis.deep).toBeNull() // no Deep Check before a second photo

    await app.secondPhoto(photo('kopi'))
    const asking = await until(app, 'asking')
    if (asking.kind !== 'asking') throw new Error()
    expect(asking.name).toBe('Kopi')
    expect(asking.questions).toContain('eye') // squinting

    app.answered({ now: 'yes', breathing: 'no', weak: 'no', pee: 'no', eating: 'yes', eye: 'no', vomiting: 'no', quiet: 'no' })
    const done = await until(app, 'done')
    if (done.kind !== 'done') throw new Error()
    expect(done.analysis.check).toBe('agree')
    expect(done.analysis.firstScore).toBe(analysisPainScore(first.analysis))
    expect(done.analysis.deep?.urgency).toBe('vet_soon')
    expect(done.analysis.trace.map((t) => t.step)).toContain(AGREE_STEP)
    // Two photos agreed: pain is confirmed, so the call is today.
    expect(app.state.triage).toEqual({ level: 'today', reasons: [] })

    // Both photos are saved with the same outcome, newest first.
    const saved = (await store.recentReadings('sample', 'kopi', 60)).filter((r) => !r.id.startsWith('kopi-'))
    expect(saved).toHaveLength(2)
    expect(saved.every((r) => r.check === 'agree' && r.brains![AGREE_STEP] === 'RULES')).toBe(true)
    expect(saved.every((r) => TriageStore.get(r.id)?.level === 'today')).toBe(true)
  })

  it('no cat in the photo fails with noCat', async () => {
    app.scan(photo('nocat'))
    const p = await until(app, 'failed')
    if (p.kind !== 'failed') throw new Error()
    expect(p.reason).toBe('noCat')
    expect(p.message).toBe('No cat face found. Try a clear photo from the front.')
  })

  it('an asleep cat is not scored', async () => {
    app.scan(photo('asleep'))
    const p = await until(app, 'notScored')
    if (p.kind !== 'notScored') throw new Error()
    expect(p.reason).toBe('asleep')
    expect(p.signs).toEqual([])
  })
})
