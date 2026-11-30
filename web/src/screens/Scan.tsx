// The Scan tab: choosing a photo, then the scan itself (02, 04a-d, 08) and its result (03, 13).

import { useState } from 'react'
import { useApp } from '../app/context'
import { analysisPainScore, type Analysis, type Brain, type TraceStep } from '../core/models'
import {
  answerChoices, answerLabel, isUrgent, questionHint, questionText, badAnswer,
  type Answers, type OwnerQuestion,
} from '../core/ownerCheck'
import { NOT_SCORED, notScoredAdvice, notScoredTitle, type NotScored } from '../core/scorability'
import { SampleScans } from '../core/sampleData'
import { mascot, samplePhotoUrl } from '../ui/art'
import { Icon, type IconName } from '../ui/Icon'
import { BrainBadge, Disclaimer, DropZone, Fact, usePhotoInput } from '../ui/kit'
import { formatMillis } from '../core/trace'
import { ResultView } from './Result'

export function ScanPage() {
  const { state } = useApp()
  if (!state.scanning) return <ScanStart />
  const p = state.phase
  switch (p.kind) {
    case 'reading': return <Reading />
    case 'needSecond': return <SecondPhoto analysis={p.analysis} note={p.note} />
    case 'asking': return <AskOwner questions={p.questions} name={p.name} />
    case 'done': return <ResultView analysis={p.analysis} live />
    case 'notScored': return <NotScoredView reason={p.reason} signs={p.signs} onDevice={p.onDevice} />
    case 'failed': return <Failed message={p.message} reason={p.reason} trace={p.trace} />
  }
}

const TIPS: [IconName, string][] = [['camera', 'Hold it at eye level'], ['scan', 'Move in close'], ['eye', 'Wait until both eyes look at you']]

function Tips() {
  return <div className="row g8 wrap">{TIPS.map(([i, t]) => <Fact key={t} icon={i} variant="outline">{t}</Fact>)}</div>
}

/** Sample mode: the sample photos to play back, as iOS's "Try a sample scan". */
export function SamplePicker({ onPick }: { onPick: (id: string) => void }) {
  return (
    <div className="sample-pick">
      {SampleScans.map((s) => (
        <button key={s.id} onClick={() => onPick(s.id)}>
          <img src={samplePhotoUrl(s.id)} alt="" style={s.photo === 'mascot' ? { objectFit: 'contain' } : undefined} />
          {s.label}
        </button>
      ))}
    </div>
  )
}

function ScanStart() {
  const { model, state, scanFile, scanSample, setSheet } = useApp()
  return (
    <div className="narrow mt32">
      <h1 className="t-display">Scan your cat</h1>
      <p className="t-sub ink2 mt8">One clear photo of the face. Each step shows where it ran: on this computer, or in the cloud.</p>
      <div className="mt24"><Tips /></div>
      {model.isSample ? (
        <div className="card mt24">
          <div className="row between wrap g8">
            <h2 className="t-section">Try a sample scan</h2>
            <span className="t-foot ink2">Sample mode plays back made-up readings of these photos.</span>
          </div>
          <div className="mt16"><SamplePicker onPick={scanSample} /></div>
        </div>
      ) : (
        <div className="drop-card mt24">
          <DropZone title="Drop a cat photo here" hint="Front-on, awake, both eyes in view" onFile={scanFile}
            onSample={() => setSheet({ kind: 'samples' })} sample={false} />
        </div>
      )}
      {!state.ready && <p className="t-foot ink2 mt12">Getting ready…</p>}
      <Disclaimer />
    </div>
  )
}

// MARK: - Reading the photo (02)

type LiveKey = 'cat' | 'see' | 'who' | 'note' | 'deep'

function Reading() {
  const { model, state, go } = useApp()
  const t = state.liveTrace
  const has = (p: string) => t.filter((s) => s.step.startsWith(p))
  const last = (steps: TraceStep[]) => steps[steps.length - 1]
  const noteBrain: Brain = state.chromeAI === 'ready' ? 'ON_DEVICE' : 'CLOUD'
  const t4 = model.threshold

  const rows: { key: LiveKey; title: string; done: TraceStep | undefined; expect: Brain; detail: string; skip?: boolean }[] = [
    { key: 'cat', title: "Checking it's a cat", done: last(has('Cat check')), expect: 'ON_DEVICE', detail: has('Cat check').length ? 'Found a cat and cropped to its face' : 'On this computer, before anything is sent' },
    { key: 'see', title: 'Reading the face', done: last(has('See')), expect: 'CLOUD', detail: 'Mood and the five face areas. Only the cat crop is sent' },
    { key: 'who', title: 'Finding out who it is', done: last(has('Who')), expect: 'ON_DEVICE', detail: 'By photo, on this computer' },
    { key: 'note', title: 'Writing a care note', done: last(has('Care note')), expect: noteBrain, detail: noteBrain === 'ON_DEVICE' ? 'Gemini Nano, in Chrome' : 'Cloud: no on-device model here' },
    { key: 'deep', title: 'Deep Check', done: last(has('Deep Check')), expect: 'CLOUD', detail: `Runs because the face scored ${t4} or more, or signs were seen`, skip: state.deepExpected === false },
  ]
  // Who is done once the step after it has started (a second photo skips it).
  const whoRow = rows[2]
  if (!whoRow.done && (state.step === 'note' || state.step === 'deep')) whoRow.skip = true
  const order: LiveKey[] = ['cat', 'see', 'who', 'note', 'deep']
  const activeIndex = rows.findIndex((r) => !r.done && !r.skip)
  const doneCount = rows.filter((r) => r.done).length
  const shown = rows.filter((r) => !(r.key === 'deep' && r.skip))

  return (
    <>
      <div className="row between wrap g16 mt32">
        <div>
          <h1 className="t-display">Reading the photo</h1>
          <p className="t-sub ink2 mt8">Each step shows where it ran: on this computer, or in the cloud.</p>
        </div>
        <button className="btn quiet" onClick={() => { model.closeScan(); go({ name: 'home' }) }}><Icon name="x" />Cancel</button>
      </div>
      <div className="scan-grid mt24">
        <div className="scan-photo">{state.photo && <img src={state.photo.url} alt="The photo being read" />}</div>
        <div className="stack g16">
          <section className="card lg" aria-live="polite">
            <div className="row between">
              <h2 className="t-section">TwoBrain, live</h2>
              <span className="t-sub ink2">{doneCount} of {shown.length} done</span>
            </div>
            <div className="stack mt12">
              {shown.map((r) => {
                const i = order.indexOf(r.key)
                const now = i === activeIndex
                const state_ = r.done ? 'done' : r.skip ? 'skip' : now ? 'now' : 'next'
                return (
                  <div key={r.key} className={'live-row' + (now ? ' now' : '') + (state_ === 'next' ? ' next' : '')}>
                    {state_ === 'done' ? <Icon name="check-circle" className="step-mark" />
                      : now ? <Icon name="dot-circle" className="step-mark spin" />
                        : <Icon name="circle" className="step-mark todo" />}
                    <div>
                      <div className="title" style={{ fontWeight: now ? 600 : 400 }}>{r.title}</div>
                      <div className="t-foot ink2">{r.skip ? 'Not needed: same cat as the first photo' : r.detail}</div>
                    </div>
                    <BrainBadge brain={r.done?.brain ?? r.expect} faded={!r.done && !now} />
                    <div className={'when' + (now ? ' now' : '')}>{r.done ? formatMillis(r.done.millis) : now ? 'Now' : r.skip ? '' : 'Next'}</div>
                  </div>
                )
              })}
            </div>
            <TraceBarLive rows={shown.map((r) => ({ brain: r.done?.brain ?? null, now: order.indexOf(r.key) === activeIndex }))} />
          </section>
          <div className="stack g12" aria-hidden="true">
            <div className="skel" style={{ height: 36, width: 168, borderRadius: 12 }} />
            <div className="skel" style={{ height: 16 }} />
            <div className="skel" style={{ height: 16, width: '68%' }} />
          </div>
        </div>
      </div>
    </>
  )
}

function TraceBarLive({ rows }: { rows: { brain: Brain | null; now: boolean }[] }) {
  return (
    <div className="bar mt16" aria-hidden="true">
      {rows.map((r, i) => <i key={i} className={r.brain ?? (r.now ? 'pending' : '')} />)}
    </div>
  )
}

// MARK: - One more photo (04a)

function SecondPhoto({ analysis, note }: { analysis: Analysis; note: string | null }) {
  const { model, state, secondFile, secondSample } = useApp()
  return (
    <div className="scan-grid mt32">
      <div className="scan-photo tall">{state.photo && <img src={state.photo.url} alt="The first photo" />}</div>
      <div className="side-card">
        <h1 className="t-display">One more photo</h1>
        <p className="t-headline c-sign row g8 mt8"><Icon name="photos" />This one scored {analysisPainScore(analysis)}/10</p>
        {note && <p className="t-headline c-sign row g8 mt12"><Icon name="info" />{note}</p>}
        <p className="t-lead mt16">One photo can mislead. Take another to check.</p>
        <div className="mt16"><Tips /></div>
        <div className="mt24">
          {model.isSample ? (
            <div className="drop sunk">
              <div className="t-headline">Sample mode</div>
              <div className="t-sub ink2">The second sample photo is another reading of the same cat.</div>
              <div className="row g12"><button className="btn primary" onClick={secondSample}><Icon name="image" />Try a sample photo</button></div>
            </div>
          ) : (
            <DropZone title="Drop the second photo here" onFile={secondFile} onSample={secondSample} sample={false} sunk />
          )}
        </div>
        <button className="text-btn mt24 ink2" style={{ alignSelf: 'flex-start' }} onClick={() => model.skipSecond()}>I can't right now</button>
        <div className="grow" />
        <div className="mt32"><Disclaimer left /></div>
      </div>
    </div>
  )
}

// MARK: - Not scored (04b)

const reasonIcon: Record<NotScored, IconName> = {
  faceHidden: 'question', turned: 'refresh', asleep: 'moon', busy: 'clock', covered: 'eye-off', blurred: 'blur',
}

function NotScoredView({ reason, signs, onDevice }: { reason: NotScored; signs: string[]; onDevice: boolean }) {
  const { scanFile, setSheet, model, go } = useApp()
  const pick = usePhotoInput(scanFile)
  const camera = usePhotoInput(scanFile, true)
  const others = NOT_SCORED.filter((r) => r !== reason)
  const choose = () => (model.isSample ? setSheet({ kind: 'samples' }) : pick.open())
  return (
    <div className="scan-grid mt32">
      <div className="scan-photo tall fit pastel-stone"><img src={mascot} alt="" /></div>
      <div className="side-card">
        <h1 className="t-display">Not scored</h1>
        <p className="t-headline ink2 row g8 mt8"><Icon name={reasonIcon[reason]} />{notScoredTitle[reason]}</p>
        <p className="t-lead mt16">{notScoredAdvice[reason]}</p>
        {signs.length > 0 && <p className="t-sub mt12"><b>Seen all the same:</b> {signs.join(', ')}. Call your vet if it stays.</p>}
        <div className="why-box mt20" style={{ marginTop: 20 }}>
          <p className="t-sub-strong">PurrSense only scores a clear, awake face. It also stops for:</p>
          <div className="row g8 wrap mt12">
            {others.map((r) => <Fact key={r} icon={reasonIcon[r]} variant="paper">{notScoredTitle[r]}</Fact>)}
          </div>
        </div>
        <div className="row g8 mt20" style={{ marginTop: 20 }}>
          <BrainBadge brain={onDevice ? 'ON_DEVICE' : 'RULES'} />
          <span className="t-foot ink2">{onDevice ? 'Checked on this computer, so this photo was not sent anywhere.' : 'Checked first, so an unclear photo never gets a pain score.'}</span>
        </div>
        <div className="row g12 wrap mt24">
          <button className="btn primary" onClick={choose}><Icon name="upload" />Choose another photo</button>
          <button className="btn quiet" onClick={model.isSample ? choose : camera.open}><Icon name="camera" />Use camera</button>
          <button className="linkish" onClick={() => { model.closeScan(); go({ name: 'home' }) }}>Done</button>
        </div>
        {pick.input}{camera.input}
        <div className="grow" />
        <div className="mt32"><Disclaimer left /></div>
      </div>
    </div>
  )
}

// MARK: - No cat / busy (04c, 04d)

function Failed({ message, reason, trace }: { message: string; reason: 'noCat' | 'busy' | 'other'; trace: TraceStep[] }) {
  const { model, scanFile, setSheet, go } = useApp()
  const pick = usePhotoInput(scanFile)
  const camera = usePhotoInput(scanFile, true)
  const choose = () => (model.isSample ? setSheet({ kind: 'samples' }) : pick.open())
  const [first, ...rest] = message.split('. ')
  const catStep = trace.find((t) => t.step.startsWith('Cat check'))
  return (
    <>
      <div className="center-card">
        <div className={'bubble ' + (reason === 'noCat' ? 'pastel-lilac' : 'pastel-sky')}><img src={mascot} alt="" /></div>
        <p className="t-lead">{reason === 'noCat' ? <>{first}.<br />{rest.join('. ')}</> : message}</p>
        {reason === 'noCat' && catStep?.brain === 'ON_DEVICE' && (
          <div className="row g8 wrap" style={{ justifyContent: 'center' }}>
            <BrainBadge brain="ON_DEVICE" />
            <span className="t-foot ink2">Checked on this computer, so this photo was not sent anywhere.</span>
          </div>
        )}
        {reason !== 'noCat' && trace.length > 0 && (
          <div className="trace-mini">
            {catStep && (
              <div className="tr">
                <div><div className="t-sub-strong">Cat check + crop</div><div className="t-caption ink2">Done on this computer</div></div>
                <BrainBadge brain={catStep.brain} /><span className="ms">{formatMillis(catStep.millis)}</span>
              </div>
            )}
            <div className="tr">
              <div><div className="t-sub-strong">Read the face</div><div className="t-caption ink2">{reason === 'busy' ? 'The cloud model is busy right now (high demand)' : 'The answer did not arrive'}</div></div>
              <BrainBadge brain="CLOUD" /><span className="ms">{reason === 'busy' ? 'Busy' : 'Failed'}</span>
            </div>
          </div>
        )}
        <div className="stack g12" style={{ width: '100%' }}>
          {reason === 'noCat' ? (
            <>
              <button className="btn primary block" onClick={choose}><Icon name="upload" />Choose another photo</button>
              <button className="btn quiet block" onClick={model.isSample ? choose : camera.open}><Icon name="camera" />Use camera</button>
            </>
          ) : (
            <>
              <button className="btn primary block" onClick={() => model.scanAgain()}><Icon name="refresh" />Try this photo again</button>
              <button className="btn quiet block" onClick={choose}><Icon name="upload" />Choose another photo</button>
            </>
          )}
          <button className="linkish" onClick={() => { model.closeScan(); go({ name: 'home' }) }}>Back to Home</button>
        </div>
        {pick.input}{camera.input}
      </div>
      <Disclaimer />
    </>
  )
}

// MARK: - How is Kopi? (08)

const questionIcon: Record<OwnerQuestion, IconName> = {
  now: 'clock', breathing: 'lungs', weak: 'bed', pee: 'drop', eating: 'fork', eye: 'eye', nose: 'drop', vomiting: 'stethoscope', quiet: 'moon',
}

function AskOwner({ questions, name }: { questions: OwnerQuestion[]; name: string }) {
  const { model } = useApp()
  const [answers, setAnswers] = useState<Answers>({})
  const older = answers.now === 'no'
  const shown = older ? (['now'] as OwnerQuestion[]) : questions
  const ready = shown.every((q) => answers[q] != null)
  // Trouble that can't wait skips the rest of the questions.
  const urgent = questions.some((q) => isUrgent(q) && answers[q] === badAnswer(q))
  return (
    <>
      <h1 className="t-display mt32">How is {name}?</h1>
      <p className="t-headline ink2 mt8">The photo shows something to check. A few quick answers tell you how soon to see a vet.</p>
      <div className="q-grid mt24">
        {shown.map((q) => (
          <div key={q} className="card">
            <div className="row g12">
              <span className="q-icon"><Icon name={questionIcon[q]} /></span>
              <div>
                <div className="t-headline">{questionText(q, name)}</div>
                {questionHint(q) && <div className="t-foot ink2">{questionHint(q)}</div>}
              </div>
            </div>
            <div className="row g8 mt16" role="radiogroup" aria-label={questionText(q, name)}>
              {answerChoices(q).map((a) => (
                <button key={a} role="radio" aria-checked={answers[q] === a} className={'answer' + (answers[q] === a ? ' on' : '')}
                  onClick={() => setAnswers((prev) => ({ ...prev, [q]: a }))}>{answerLabel(a)}</button>
              ))}
            </div>
          </div>
        ))}
      </div>
      <div className="result-actions">
        <Disclaimer left />
        <button className="btn primary" style={{ minWidth: 320 }} disabled={!ready && !urgent}
          onClick={() => model.answered(older ? { now: 'no' } : answers)}>
          {urgent ? 'See what to do now' : 'See what to do'}
        </button>
      </div>
    </>
  )
}
