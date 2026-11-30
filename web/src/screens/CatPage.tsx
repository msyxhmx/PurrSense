// A cat's page (05-cat-page): last reading, pain trend, this week, readings, usual face.

import { useEffect, useState } from 'react'
import { useApp } from '../app/context'
import { UNITS, type Reading } from '../core/models'
import { notScoredTitle } from '../core/scorability'
import { UsualFace } from '../core/usualFace'
import { readingVerdict } from '../core/verdict'
import { unitName, unitWords } from '../core/faceWords'
import { SampleCats } from '../core/sampleData'
import { catPastel, samplePhotoUrl } from '../ui/art'
import { PainChart } from '../ui/charts'
import { cap, moodIcon, moodLabel, when } from '../ui/format'
import { Icon } from '../ui/Icon'
import { BrainBadge, CatPicture, Disclaimer, Fact, usePhotoInput, useSavedPhoto, VerdictTag, verdictIconName } from '../ui/kit'
import { verdictShort } from '../core/verdict'

const isSampleCat = (id: string) => SampleCats.some((c) => c.id === id)

/** A reading's picture: its photo from this browser, or the sample cat's photo. */
export function useReadingPicture(readingId: string, catId: string): string | null {
  const saved = useSavedPhoto('reading:' + readingId)
  const cat = useSavedPhoto(isSampleCat(catId) ? null : 'cat:' + catId)
  return saved ?? (isSampleCat(catId) ? samplePhotoUrl(catId) : cat)
}

export function ReadingThumb({ readingId, catId, size }: { readingId: string; catId: string; size?: number }) {
  const url = useReadingPicture(readingId, catId)
  return (
    <span className="thumb" style={size ? { width: size, height: size } : undefined}>
      {url ? <img src={url} alt="" /> : <Icon name={catId === 'unknown' ? 'question' : 'paw'} />}
    </span>
  )
}

export function ReadingRow({ r, title, sub }: { r: Reading; title: string; sub: string }) {
  const { model, go } = useApp()
  const v = readingVerdict(r, model.threshold)
  return (
    <button className="list-row" onClick={() => go({ name: 'reading', catId: r.catId, id: r.id })}>
      <ReadingThumb readingId={r.id} catId={r.catId} />
      <div className="grow">
        <div className="t-headline">{title}</div>
        <div className="t-sub ink2">{sub}</div>
      </div>
      {r.notScored ? (
        <div style={{ textAlign: 'right' }}><div className="t-sub ink2">Not scored</div><div className="t-caption ink2">{notScoredTitle[r.notScored]}</div></div>
      ) : (
        <span className="score-num">{r.painScore}/10</span>
      )}
      {r.notScored ? <span /> : <VerdictTag v={v} />}
      <Icon name="chevron-right" className="ink2" />
    </button>
  )
}

export function CatPage({ id }: { id: string }) {
  const { model, state, go, setSheet, scanFile, scanSample } = useApp()
  const [all, setAll] = useState(false)
  const cat = model.cat(id)
  useEffect(() => { if (cat && state.readingsLoaded) void model.loadTrend(cat) }, [cat, state.readingsLoaded, model])
  const pick = usePhotoInput(scanFile)
  if (!state.ready) return <div className="skel mt48" style={{ height: 440, borderRadius: 24 }} />
  if (!cat) {
    return <div className="center-card"><p className="t-lead">This cat is not here.</p><button className="btn quiet" onClick={() => go({ name: 'home' })}>Home</button></div>
  }
  void state.usualVersion // re-read the usual face when it changes
  const readings = state.readings[cat.id] ?? []
  const last = model.latest(cat)
  const usual = UsualFace.of(cat.id)
  const trend = state.trends[cat.id]
  const shown = all ? readings : readings.slice(0, 5)
  const scan = () => (model.isSample ? (isSampleCat(cat.id) ? scanSample(cat.id) : setSheet({ kind: 'samples' })) : pick.open())

  return (
    <>
      <a href="#/" className="row g8 t-sub mt24" style={{ display: 'inline-flex' }}><Icon name="chevron-left" />Your cats</a>
      <div className="cat-grid mt16">
        <div className="stack g20">
          <div className={`cat-photo pastel-${catPastel(cat, state.cats)}`}><CatPicture cat={cat} /></div>
          <div>
            <h1 className="t-display">{cat.name}</h1>
            {cat.appearance && <p className="t-sub ink2 row g8 mt8"><Icon name="paw" size={16} />{cat.appearance}</p>}
          </div>
          <button className="btn primary block" onClick={scan}><Icon name="camera" />Scan {cat.name}</button>
          {pick.input}
          <section className="card">
            <h2 className="t-sub-strong">Usual face</h2>
            {usual ? (
              <>
                <div className="row g8 wrap mt12">
                  {UNITS.filter((u) => usual[u] > 0).map((u) => (
                    <Fact key={u} icon="check-circle">{unitName[u]}: {unitWords[u][usual[u]].toLowerCase()}</Fact>
                  ))}
                </div>
                <p className="t-foot ink2 mt12">Scans count only what goes beyond this.</p>
              </>
            ) : (
              <p className="t-foot ink2 mt8">Not set. If {cat.name}'s face always looks a certain way when well, set it so scans count only what goes beyond it.</p>
            )}
            <button className="btn quiet block mt16" onClick={() => setSheet({ kind: 'usual', catId: cat.id })}>{usual ? 'Change usual face' : 'Set usual face'}</button>
          </section>
        </div>

        <div className="stack g20">
          {last ? (
            <section className="card">
              <h2 className="t-sub-strong">Last reading · {when(last.createdAt)}</h2>
              <div className="row g8 wrap mt12">
                <Fact icon={verdictIconName(readingVerdict(last, model.threshold))} tone={readingVerdict(last, model.threshold) === 'pain' ? 'pain' : undefined}>
                  {verdictShort[readingVerdict(last, model.threshold)]}
                </Fact>
                <Fact icon="scan">Pain {last.painScore}/10</Fact>
                <Fact icon={moodIcon(last.mood)}>{moodLabel(last.mood)}</Fact>
                {last.signs.map((s) => <Fact key={s} icon="eye" tone="sign">{cap(s)}</Fact>)}
              </div>
            </section>
          ) : (
            <section className="card"><p className="t-sub ink2">{state.readingsLoaded ? `${cat.name} has not been scanned yet.` : 'Loading…'}</p></section>
          )}
          {model.scored(cat.id).length > 0 && (
            <section className="card lg">
              <div className="row between"><h2 className="t-section">Pain trend</h2><span className="t-sub ink2">Last 12 days</span></div>
              <div className="mt16"><PainChart readings={readings} threshold={model.threshold} /></div>
            </section>
          )}
          {model.scored(cat.id).length > 0 && (
            <section className="card">
              <h2 className="t-section">This week</h2>
              {trend ? (
                <>
                  <p className="mt8">{trend[0]}</p>
                  <div className="row g8 mt12">
                    <BrainBadge brain={trend[1]} />
                    <span className="t-foot ink2">{trend[1] === 'ON_DEVICE' ? 'Written on this computer' : trend[1] === 'CLOUD' ? 'Written in the cloud' : 'From the scores, no AI'}</span>
                  </div>
                </>
              ) : state.trendFailed[cat.id] ? (
                <p className="mt8 ink2">The summary could not be written. The chart above has the scores.</p>
              ) : (
                <div className="stack g8 mt12"><div className="skel" style={{ height: 16 }} /><div className="skel" style={{ height: 16, width: '60%' }} /></div>
              )}
            </section>
          )}
          {readings.length > 0 && (
            <section>
              <div className="row between">
                <h2 className="t-section">Readings</h2>
                {readings.length > 5 && <button className="linkish" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${readings.length}`}</button>}
              </div>
              <div className="list mt12">
                {shown.map((r) => (
                  <ReadingRow key={r.id} r={r} title={when(r.createdAt)}
                    sub={r.notScored ? 'Kept without a number' : moodLabel(r.mood) + (r.check === 'agree' ? ' · two photos agree' : r.check === 'disagree' ? ' · two photos disagree' : '')} />
                ))}
              </div>
            </section>
          )}
        </div>
      </div>
      <Disclaimer />
    </>
  )
}
