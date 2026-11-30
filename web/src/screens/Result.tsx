// Result (03-result-desktop, 13-result-phone). Shown after a scan, and again for any saved reading.

import { useApp } from '../app/context'
import { analysisGrimace, analysisPainScore, analysisUsualTaken, grimaceTotal, UNITS, type Analysis, type Cat, type Grimace, type Reading } from '../core/models'
import { NoteCheck } from '../core/noteCheck'
import { reasonLabel, triageAdvice, triageTitle, TriageStore, type OwnerQuestion, type Triage } from '../core/ownerCheck'
import { catSigns } from '../core/scorability'
import { traceFromBrains, traceRows, type TraceRow } from '../core/trace'
import { UsualFace } from '../core/usualFace'
import { verdict, verdictPastel, verdictTitle, verdictTone, type Verdict } from '../core/verdict'
import { unitWords } from '../core/faceWords'
import type { Brain } from '../core/models'
import { sampleCutout } from '../ui/art'
import { CatFace, coatFor } from '../ui/CatFace'
import { cap, moodIcon, moodLabel, urgencyTitle, when } from '../ui/format'
import { Icon, type IconName } from '../ui/Icon'
import { BrainBadge, Disclaimer, Fact, faceSum, SampleTag, TraceCard, UnitRow, useSavedPhoto, verdictIconName } from '../ui/kit'

export interface ResultData {
  cat: Cat | null
  name: string
  score: number
  faceTotal: number
  usualTaken: number
  usual: Grimace | null
  verdict: Verdict
  grimace: Grimace | null
  mood: string
  signs: string[]
  note: string
  noteBrain: Brain | null
  deep: { urgency?: string; summary?: string; findings: string[] } | null
  rows: TraceRow[]
  check: Analysis['check']
  triage: Triage | null
  photo: string | null
  createdAt: number | null
}

const noteBrainOf = (rows: TraceRow[]) => rows.find((r) => r.key === 'note')?.brain ?? null

export function fromAnalysis(a: Analysis, threshold: number, onDevice: boolean, photo: string | null, triage: Triage | null): ResultData {
  const g = analysisGrimace(a)
  const score = analysisPainScore(a)
  const usualTaken = analysisUsualTaken(a)
  const name = a.matchedCat?.name ?? 'your cat'
  const rows = traceRows(a.trace, { catName: a.matchedCat?.name, faceTotal: grimaceTotal(g), usualTaken, score, threshold, firstScore: a.firstScore, onDevice })
  return {
    cat: a.matchedCat, name, score, faceTotal: grimaceTotal(g), usualTaken, usual: a.usual,
    verdict: verdict(score, threshold, catSigns(a.quick), a.check), grimace: g, mood: a.quick.mood, signs: catSigns(a.quick),
    note: a.careNote, noteBrain: noteBrainOf(rows),
    deep: a.deep ? { urgency: a.deep.urgency, summary: a.deep.summary, findings: a.deep.findings } : null,
    rows, check: a.check, triage, photo, createdAt: null,
  }
}

export function fromReading(r: Reading, cat: Cat | null, threshold: number, onDevice: boolean, photo: string | null): ResultData {
  const name = cat?.name ?? 'your cat'
  const usual = r.usualTaken > 0 ? UsualFace.of(cat?.id) : null
  const rows = traceRows(traceFromBrains(r.brains), {
    catName: cat?.name, faceTotal: r.grimaceTotal, usualTaken: r.usualTaken, score: r.painScore, threshold, onDevice,
  }).map((row) => ({ ...row, millis: null })) // timings are not saved
  return {
    cat, name, score: r.painScore, faceTotal: r.grimaceTotal, usualTaken: r.usualTaken, usual,
    verdict: verdict(r.painScore, threshold, r.signs, r.check), grimace: r.grimace ?? null, mood: r.mood, signs: r.signs,
    note: NoteCheck.show(r, name, threshold), noteBrain: noteBrainOf(rows),
    deep: r.deepUrgency || r.deepSummary ? { urgency: r.deepUrgency, summary: r.deepSummary, findings: [] } : null,
    rows, check: r.check, triage: TriageStore.get(r.id), photo, createdAt: r.createdAt,
  }
}

/** The result of the scan that just finished. */
export function ResultView({ analysis }: { analysis: Analysis; live?: boolean }) {
  const { model, state } = useApp()
  const onDevice = state.chromeAI === 'ready'
  const data = fromAnalysis(analysis, model.threshold, onDevice, state.photo?.url ?? null, state.triage)
  return <Result data={data} live />
}

const triageIcon: Record<Triage['level'], IconName> = { now: 'alert', today: 'stethoscope', watch: 'eye', older: 'clock' }
const reasonIcon: Partial<Record<OwnerQuestion, IconName>> = {
  breathing: 'lungs', weak: 'bed', pee: 'drop', eating: 'fork', eye: 'eye', nose: 'drop', vomiting: 'stethoscope', quiet: 'moon',
}

function TriageCard({ t }: { t: Triage }) {
  const urgent = t.level === 'now' || t.level === 'today'
  const tone = urgent ? 'pain' : t.level === 'watch' ? 'sign' : null
  return (
    <section className={'card ' + (urgent ? 'tint-pain' : t.level === 'watch' ? 'tint-sign' : 'flat')}>
      <h2 className={'t-section row g8 ' + (tone ? 'c-' + tone : 'ink2')}><Icon name={triageIcon[t.level]} size={24} />{triageTitle[t.level]}</h2>
      <p className="t-lead mt8" style={{ fontSize: 17 }}>{triageAdvice[t.level]}</p>
      {t.reasons.length > 0 && (
        <div className="row g8 wrap mt12">{t.reasons.map((q) => <Fact key={q} icon={reasonIcon[q] ?? 'info'} tone={tone ?? undefined} variant="paper">{reasonLabel(q)}</Fact>)}</div>
      )}
    </section>
  )
}

function DeepCard({ deep }: { deep: NonNullable<ResultData['deep']> }) {
  const urgent = deep.urgency === 'vet_soon' || deep.urgency === 'vet_urgent'
  return (
    <section className={'card ' + (urgent ? 'tint-pain' : 'tint-sign')}>
      <div className="row between"><span className="t-sub ink2">Deep Check</span><BrainBadge brain="CLOUD" /></div>
      <h3 className={'t-section row g8 mt8 ' + (urgent ? 'c-pain' : 'c-sign')}><Icon name="stethoscope" size={22} />{urgencyTitle(deep.urgency)}</h3>
      {deep.summary && <p className="mt8">{deep.summary}</p>}
      {deep.findings.length > 0 && <ul className="bullets">{deep.findings.map((f) => <li key={f}>{f}</li>)}</ul>}
    </section>
  )
}

function FaceCard({ d }: { d: ResultData }) {
  if (!d.grimace) return null
  const usualParts = d.usual ? UNITS.filter((u) => d.usual![u] > 0) : []
  return (
    <section className="card lg">
      <h2 className="t-section">The face</h2>
      <div className="face-box mt16"><CatFace g={d.grimace} coat={coatFor(d.cat?.id, d.cat?.appearance)} title={`Drawing of ${d.name}'s face as scored`} /></div>
      <div className="mt12">
        {UNITS.map((u) => <UnitRow key={u} unit={u} score={d.grimace![u]} usual={d.usual?.[u]} catName={d.cat?.name} />)}
      </div>
      <div style={{ borderTop: '1px solid var(--color-line)' }} className="mt8">
        <p className="t-sub-strong mt12">{faceSum(d.faceTotal, d.usualTaken)}.</p>
        {d.usualTaken > 0 && usualParts.length > 0 && (
          <p className="t-foot ink2 mt12">
            Usual face, set by you: {d.name}'s {usualParts.map((u) => `${u} ${unitWords[u][d.usual![u]].toLowerCase()}`).join(', ')} on a good day, so {d.usualTaken} {d.usualTaken === 1 ? 'point is' : 'points are'} taken off.
          </p>
        )}
      </div>
    </section>
  )
}

export function Result({ data: d, live }: { data: ResultData; live?: boolean }) {
  const { model, state, go } = useApp()
  const cut = sampleCutout(d.cat?.id)
  const tone = verdictTone(d.verdict)
  const pastel = verdictPastel(d.verdict)
  const compared = live ? state.compared : null
  const close = () => { if (live) model.closeScan(); go({ name: 'home' }) }
  const again = () => { if (live) model.closeScan(); go({ name: 'scan' }) }
  const footer = d.rows.some((r) => r.key === 'note' && r.brain === 'CLOUD') && state.chromeAI !== 'ready'
    ? 'This browser has no on-device model, so notes use cloud AI. Photos stay in this browser.'
    : 'Photos stay in this browser. The cloud sees only the cropped cat.'

  const scoreBlock = (
    <>
      <div className="score"><b>{d.score}</b><span>/10</span></div>
      <p className={`t-headline row g8 mt8 c-${tone}`}><Icon name={verdictIconName(d.verdict)} />{verdictTitle[d.verdict]}</p>
      {d.usualTaken > 0 && <p className="t-sub ink2 mt8">{faceSum(d.faceTotal, d.usualTaken)}</p>}
    </>
  )

  const twoPhotos = d.check !== 'single' && (
    <div className="two-photos">
      <div className="row between g12">
        <span className="t-sub-strong">{d.check === 'agree' ? 'Two photos agree' : 'Two photos disagree'}</span>
        <BrainBadge brain="RULES" />
      </div>
      {compared && (
        <div className="pics">
          <figure style={{ margin: 0 }}><img src={compared.first.photo.url} alt="First photo" /><figcaption className="t-foot mt8">First photo · {compared.first.score}/10</figcaption></figure>
          <figure style={{ margin: 0 }}><img src={compared.second.photo.url} alt="Second photo" /><figcaption className="t-foot mt8">Second photo · {compared.second.score}/10</figcaption></figure>
        </div>
      )}
      <p className="t-foot ink2 mt12">
        {d.check === 'agree'
          ? `Both reached ${model.threshold}, so this is called possible pain. One high photo alone is not.`
          : `Only one photo reached ${model.threshold}, so this is not confirmed. Scan again later.`}
      </p>
    </div>
  )

  const facts = (
    <section className="card">
      <h2 className="t-sub-strong">In this photo</h2>
      <div className="row g8 wrap mt12">
        <Fact icon={moodIcon(d.mood)}>{moodLabel(d.mood)}</Fact>
        <Fact icon="stethoscope">Vets check again at {model.threshold}</Fact>
        {d.signs.map((s) => <Fact key={s} icon="eye" tone="sign">{cap(s)}</Fact>)}
      </div>
    </section>
  )

  const care = d.note && (
    <section className="card">
      <h2 className="t-sub-strong">Care note</h2>
      <p className="t-lead mt12">{d.note}</p>
      {d.noteBrain && (
        <div className="row g8 mt12">
          <BrainBadge brain={d.noteBrain} />
          <span className="t-foot ink2">{d.noteBrain === 'ON_DEVICE' ? 'Written by Gemini Nano in Chrome' : d.noteBrain === 'CLOUD' ? 'Written in the cloud' : 'Put together from the facts, no AI'}</span>
        </div>
      )}
    </section>
  )

  return (
    <>
      {/* Phone: colour top, white sheet (13-result-phone) */}
      <div className="phone-result-top">
        <div className={`pic pastel-${pastel}`}>
          {cut ? <img src={cut} alt="" /> : d.photo ? <img className="photo" src={d.photo} alt="The scanned photo" /> : null}
          <button className="round-icon" style={{ position: 'absolute', top: 16, left: 16 }} onClick={live ? close : () => history.back()} aria-label="Close"><Icon name="x" /></button>
          {model.isSample && live && <span style={{ position: 'absolute', top: 20, right: 16 }}><SampleTag /></span>}
        </div>
        <div className="sheet">
          <div className="row between">
            <h1 className="t-page">{cap(d.name)}</h1>
            <div className="score"><b>{d.score}</b><span>/10</span></div>
          </div>
          <p className={`t-headline row g8 mt8 c-${tone}`}><Icon name={verdictIconName(d.verdict)} />{verdictTitle[d.verdict]}</p>
          {d.createdAt && <p className="t-foot ink2 mt8">{when(d.createdAt)}</p>}
        </div>
      </div>

      {/* Desktop: pastel banner with the score and the two-photo check */}
      <section className={`result-hero pastel-${pastel}`}>
        <div style={{ position: 'relative', zIndex: 1 }}>
          <h1 className="t-display">{cap(d.name)}</h1>
          {d.createdAt && <p className="t-sub ink2">{when(d.createdAt)}</p>}
          <div className="mt12">{scoreBlock}</div>
        </div>
        <div>{twoPhotos}</div>
        {cut ? <img className="cutout" src={cut} alt="" /> : d.photo ? (
          <img src={d.photo} alt="The scanned photo" style={{ width: '100%', height: 220, objectFit: 'cover', borderRadius: 20, alignSelf: 'center' }} />
        ) : null}
      </section>

      <div className="result-cols">
        <div className="stack g20">
          {d.rows.length > 0 && <div className="phone-only"><TraceCard rows={d.rows} place="phone" footer={footer} compact /></div>}
          {d.triage && <TriageCard t={d.triage} />}
          {twoPhotos && <div className="phone-only">{twoPhotos}</div>}
          {facts}
          {care}
          {d.deep && <DeepCard deep={d.deep} />}
          <div className="phone-only"><FaceCard d={d} /></div>
        </div>
        <div className="stack g20 desktop-only">
          {d.rows.length > 0 && <TraceCard rows={d.rows} place="computer" footer={footer} />}
          <FaceCard d={d} />
        </div>
      </div>

      <div className="result-actions">
        <Disclaimer left />
        <div className="row">
          {live
            ? <button className="btn quiet" onClick={again}><Icon name="refresh" />Scan again</button>
            : d.cat && <button className="btn quiet" onClick={() => go({ name: 'cat', id: d.cat!.id })}>{d.cat.name}'s page</button>}
          <button className="btn primary" style={{ minWidth: 160 }} onClick={live ? close : () => history.back()}>{live ? 'Done' : 'Back'}</button>
        </div>
      </div>
    </>
  )
}

/** A saved reading, opened from a cat page or History. */
export function useReadingPhoto(id: string) {
  return useSavedPhoto('reading:' + id)
}
