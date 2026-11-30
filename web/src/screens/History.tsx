// History (06-history): readings by day, and a 2-week trend line per cat.

import { useState } from 'react'
import { useApp } from '../app/context'
import { Limits, type Reading } from '../core/models'
import { readingVerdict, verdictTone } from '../core/verdict'
import { Sparkline } from '../ui/charts'
import { dayName, time } from '../ui/format'
import { Chips, Disclaimer } from '../ui/kit'
import { ReadingRow } from './CatPage'

const DAY = 86_400_000

/** "2 → 6, now 4", "Steady, 2–3" or "Steady, eye to watch". */
export function twoWeekSummary(list: Reading[]): string {
  const scores = list.map((r) => r.painScore)
  if (scores.length === 0) return 'No scores'
  const lo = Math.min(...scores), hi = Math.max(...scores)
  const oldest = scores[scores.length - 1], newest = scores[0]
  if (hi - lo <= 1) {
    const sign = list.flatMap((r) => r.signs)[0]
    return sign ? `Steady, ${sign.split(' ')[0].toLowerCase()} to watch` : lo === hi ? `Steady, ${lo}` : `Steady, ${lo}–${hi}`
  }
  return newest === hi ? `${oldest} → ${hi}` : `${oldest} → ${hi}, now ${newest}`
}

export function History() {
  const { model, state } = useApp()
  const [only, setOnly] = useState<string>('all')
  const all = model.everyReading()
  const shown = all.filter((r) => only === 'all' || r.catId === only)
  const groups: [string, Reading[]][] = []
  for (const r of shown) {
    const d = dayName(r.createdAt)
    const g = groups[groups.length - 1]
    if (g && g[0] === d) g[1].push(r)
    else groups.push([d, [r]])
  }
  const hasUnknown = (state.readings[Limits.unknownCat] ?? []).length > 0
  const options: [string, string][] = [['all', 'All'], ...state.cats.map((c) => [c.id, c.name] as [string, string]), ...(hasUnknown ? [[Limits.unknownCat, 'Unmatched'] as [string, string]] : [])]
  const now = Date.now()

  return (
    <>
      <h1 className="t-display mt32">History</h1>
      <div className="mt16"><Chips value={only} onChange={setOnly} options={options} /></div>
      <div className="history-grid mt24">
        <div className="stack g24">
          {!state.readingsLoaded && <div className="skel" style={{ height: 240, borderRadius: 20 }} />}
          {state.readingsLoaded && groups.length === 0 && (
            <p className="t-headline ink3">{state.historyProblem ? 'History could not be loaded.' : 'No readings yet'}</p>
          )}
          {groups.map(([day, list]) => (
            <section key={day}>
              <h2 className="t-section">{day}</h2>
              <div className="list mt12">
                {list.map((r) => {
                  const cat = model.cat(r.catId)
                  const extra = r.catId === Limits.unknownCat ? ' · not one of your cats'
                    : r.check === 'agree' || r.check === 'disagree' ? ' · two photos'
                      : r.signs.length ? ` · ${r.signs[0].toLowerCase()} seen` : ''
                  return <ReadingRow key={r.id} r={r} title={cat?.name ?? 'Unmatched cat'} sub={time(r.createdAt) + extra} />
                })}
              </div>
            </section>
          ))}
        </div>
        <aside>
          <h2 className="t-section">Last 2 weeks</h2>
          <div className="stack g12 mt12">
            {state.cats.map((cat) => {
              const list = model.scored(cat.id).filter((r) => r.createdAt >= now - 14 * DAY)
              if (list.length === 0) return null
              const tone = verdictTone(readingVerdict(list[0], model.threshold))
              return (
                <div key={cat.id} className="card">
                  <div className="row between">
                    <span className="t-headline">{cat.name}</span>
                    <span className={`t-sub-strong c-${tone}`}>{twoWeekSummary(list)}</span>
                  </div>
                  <div className="mt12"><Sparkline readings={list} threshold={model.threshold} tone={tone} /></div>
                </div>
              )
            })}
          </div>
          <p className="t-foot ink2 mt12">Dashed line: vets check again at {model.threshold}.</p>
        </aside>
      </div>
      <Disclaimer />
    </>
  )
}
