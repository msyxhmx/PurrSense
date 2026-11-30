// Shared pieces from the mockup's Components page: BrainBadge, VerdictTag, Fact, Chip, Disclaimer,
// SampleNote, ChromeAIBanner, TraceCard, UnitRow and the drop zone.

import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { Brain, Cat, Grimace, Unit } from '../core/models'
import type { ChromeAI } from '../core/services'
import { formatMillis, localCount, type TraceRow } from '../core/trace'
import { verdictShort, verdictTone, type Verdict } from '../core/verdict'
import { unitName, unitWords } from '../core/faceWords'
import { Icon, type IconName } from './Icon'
import { photoUrl, onPhotosChange } from '../services/photos'
import { sampleCutout } from './art'

export const DISCLAIMER = "A screening aid, not a diagnosis. If you're worried, call your vet."

export function Disclaimer({ left }: { left?: boolean }) {
  return <p className={'disclaimer' + (left ? ' left' : '')}>{DISCLAIMER}</p>
}

export function SampleTag() {
  return <span className="sample-tag" title="Made-up cats and readings: this build has no Firebase config">Sample data</span>
}

const brainText: Record<Brain, string> = { ON_DEVICE: 'On-device', CLOUD: 'Cloud', RULES: 'Fixed rule' }
const brainIcon: Record<Brain, IconName> = { ON_DEVICE: 'laptop', CLOUD: 'cloud', RULES: 'rule' }
const brainClass: Record<Brain, string> = { ON_DEVICE: 'on-device', CLOUD: 'cloud', RULES: 'rules' }

export function BrainBadge({ brain, faded }: { brain: Brain; faded?: boolean }) {
  return (
    <span className={`badge ${brainClass[brain]}${faded ? ' faded' : ''}`}>
      <Icon name={brainIcon[brain]} />
      {brainText[brain]}
    </span>
  )
}

const verdictIcon: Record<Verdict, IconName> = { calm: 'check', signs: 'eye', unsure: 'question', pain: 'alert' }

export function VerdictTag({ v }: { v: Verdict }) {
  return (
    <span className={`vtag ${verdictTone(v)}`}>
      <Icon name={verdictIcon[v]} />
      {verdictShort[v]}
    </span>
  )
}

export const verdictIconName = (v: Verdict) => verdictIcon[v]

export function Fact({ icon, children, tone, variant }: { icon?: IconName; children: ReactNode; tone?: 'calm' | 'sign' | 'pain'; variant?: 'paper' | 'outline' }) {
  return (
    <span className={'fact' + (variant ? ' ' + variant : '')}>
      {icon && <Icon name={icon} className={tone ? 'c-' + tone : ''} />}
      <span>{children}</span>
    </span>
  )
}

export function Chips<T extends string>({ value, options, onChange, sunk }: { value: T; options: [T, string][]; onChange: (v: T) => void; sunk?: boolean }) {
  return (
    <div className="row g8 wrap" role="tablist">
      {options.map(([v, label]) => (
        <button key={v} role="tab" aria-selected={v === value} className={'chip' + (sunk ? ' sunk' : '') + (v === value ? ' on' : '')} onClick={() => onChange(v)}>
          {label}
        </button>
      ))}
    </div>
  )
}

export function Segmented<T extends string | number>({ value, options, onChange, label }: { value: T; options: [T, string][]; onChange: (v: T) => void; label: string }) {
  return (
    <div className="seg" role="radiogroup" aria-label={label}>
      {options.map(([v, l]) => (
        <button key={String(v)} role="radio" aria-checked={v === value} className={v === value ? 'on' : ''} onClick={() => onChange(v)}>{l}</button>
      ))}
    </div>
  )
}

// MARK: - Chrome AI

const aiCopy: Record<Exclude<ChromeAI, 'checking'>, { icon: IconName; cls: string; title: string; text: string }> = {
  ready: { icon: 'laptop', cls: 'ready', title: 'On-device AI is ready', text: 'Gemini Nano runs on this computer. Cloud AI steps in only when it has to.' },
  download: { icon: 'download', cls: 'download', title: 'On-device AI can be added', text: 'Chrome can download Gemini Nano once. Until then, cloud AI reads every step.' },
  downloading: { icon: 'download', cls: 'download', title: 'Adding on-device AI', text: 'Chrome is downloading Gemini Nano. Cloud AI reads every step until it is done.' },
  cloud: { icon: 'cloud', cls: 'cloud', title: 'Using cloud AI', text: "This browser can't run AI on this device, so every step runs in the cloud." },
}

export function ChromeAIBanner({ state, progress, onDownload, demo }: { state: ChromeAI; progress?: number | null; onDownload?: () => void; demo?: boolean }) {
  if (state === 'checking') {
    return (
      <div className="brain-banner" aria-busy="true">
        <div className="icon skel" />
        <div className="grow stack g8"><div className="skel" style={{ height: 14, width: 120 }} /><div className="skel" style={{ height: 18, width: '60%' }} /></div>
      </div>
    )
  }
  const c = aiCopy[state]
  return (
    <div className="brain-banner">
      <div className={'icon ' + c.cls}><Icon name={c.icon} /></div>
      <div className="grow">
        <div className="t-foot ink2" style={{ fontWeight: 600 }}>TwoBrain · Chrome</div>
        <div className="t-headline">{c.title}</div>
        <div className="t-sub ink2">{c.text}</div>
        {state === 'downloading' && progress != null && (
          <div className="progress" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100}><i style={{ width: `${progress * 100}%` }} /></div>
        )}
      </div>
      {state === 'ready' && <BrainBadge brain="ON_DEVICE" />}
      {state === 'cloud' && <BrainBadge brain="CLOUD" />}
      {state === 'download' && demo && <span className="btn black">Download</span>}
      {state === 'download' && onDownload && !demo && <button className="btn black show-phone" onClick={onDownload}>Download</button>}
    </div>
  )
}

// MARK: - Trace

export function TraceBar({ brains, pending = 0 }: { brains: Brain[]; pending?: number }) {
  return (
    <div className="bar" aria-hidden="true">
      {brains.map((b, i) => <i key={i} className={b} />)}
      {Array.from({ length: pending }, (_, i) => <i key={'p' + i} />)}
    </div>
  )
}

export function TraceCard({ rows, place, footer, compact }: { rows: TraceRow[]; place: 'computer' | 'phone'; footer: string; compact?: boolean }) {
  const local = localCount(rows)
  return (
    <section className="trace-card" aria-label="TwoBrain trace">
      <div className="row between wrap g12">
        <h2 className="t-section">TwoBrain trace</h2>
        {!compact && <div className="row g8 wrap"><BrainBadge brain="ON_DEVICE" /><BrainBadge brain="CLOUD" /><BrainBadge brain="RULES" /></div>}
      </div>
      {compact && <TraceBar brains={rows.map((r) => r.brain)} />}
      <p className="t-headline mt12">{local} of {rows.length} steps on this {place}</p>
      {!compact && <TraceBar brains={rows.map((r) => r.brain)} />}
      <div className="mt12">
        {rows.map((r, i) => (
          <div className="trace-row" key={r.key + i}>
            <div>
              <div className="t-sub-strong">{r.title}</div>
              <div className="t-caption ink2">{r.detail}</div>
            </div>
            <BrainBadge brain={r.brain} />
            <div className="ms">{formatMillis(r.millis)}</div>
          </div>
        ))}
      </div>
      <p className="t-foot ink2 mt12">{footer}</p>
    </section>
  )
}

// MARK: - Face

export function UnitRow({ unit, score, usual, catName }: { unit: Unit; score: number; usual?: number; catName?: string }) {
  const s = Math.min(Math.max(score, 0), 2)
  return (
    <div className="unit-row">
      <div>
        <div className="t-sub-strong">{unitName[unit]}</div>
        <div className="t-foot ink2">
          {unitWords[unit][s]}
          {usual ? <span className="desktop-only"> · usual for {catName ?? 'this cat'}: {usual}</span> : null}
          {usual ? <span className="phone-only"> (usual: {usual})</span> : null}
        </div>
      </div>
      <div className={'pips' + (s === 2 ? ' two' : '')} aria-hidden="true"><i className={s >= 1 ? 'on' : ''} /><i className={s >= 2 ? 'on' : ''} /></div>
      <b aria-label={`${unitName[unit]} ${s} of 2`}>{s}</b>
    </div>
  )
}

export const faceSum = (total: number, taken: number) => (taken > 0 ? `Face ${total} − ${taken} usual face = ${total - taken}` : `Face ${total} of 10`)

// MARK: - Photos

/** A saved photo from this browser, by key ("reading:id" or "cat:id"). */
export function useSavedPhoto(key: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null)
  const [tick, setTick] = useState(0)
  useEffect(() => onPhotosChange(() => setTick((t) => t + 1)), [])
  useEffect(() => {
    let live = true
    if (!key) { setUrl(null); return }
    photoUrl(key).then((u) => { if (live) setUrl(u) })
    return () => { live = false }
  }, [key, tick])
  return url
}

/** The cat's cut-out (sample cats) or the photo it was added with. */
export function CatPicture({ cat, className }: { cat: Cat; className?: string }) {
  const cut = sampleCutout(cat.id)
  const photo = useSavedPhoto(cut ? null : 'cat:' + cat.id)
  if (cut) return <img src={cut} alt="" className={(className ?? '') + (cat.id === 'kopi' ? ' edge' : '')} />
  if (photo) return <img src={photo} alt="" className={'photo ' + (className ?? '')} />
  return <Icon name="paw" size={56} className="ink3" />
}

// MARK: - Choosing a photo

export function usePhotoInput(onFile: (f: File) => void, capture = false) {
  const ref = useRef<HTMLInputElement>(null)
  const input = (
    <input ref={ref} type="file" accept="image/*" {...(capture ? { capture: 'environment' as const } : {})} className="sr-only" tabIndex={-1}
      onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); e.target.value = '' }} />
  )
  return { open: () => ref.current?.click(), input }
}

export function DropZone({ title, hint, onFile, onSample, sample, sunk }: {
  title: string; hint?: string; onFile: (f: File) => void; onSample: () => void; sample: boolean; sunk?: boolean
}) {
  const [over, setOver] = useState(false)
  const choose = usePhotoInput(onFile)
  const camera = usePhotoInput(onFile, true)
  const pick = sample ? onSample : choose.open
  return (
    <div
      className={'drop' + (over ? ' over' : '') + (sunk ? ' sunk' : '')}
      onDragOver={(e) => { e.preventDefault(); setOver(true) }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => {
        e.preventDefault(); setOver(false)
        const f = [...e.dataTransfer.files].find((x) => x.type.startsWith('image/'))
        if (f) onFile(f)
      }}
    >
      <div className="t-headline">{title}</div>
      {hint && <div className="t-sub ink2">{hint}</div>}
      <div className="row g12">
        <button className="btn primary" onClick={pick}><Icon name="upload" />Choose a photo</button>
        <button className="btn quiet" onClick={sample ? onSample : camera.open}><Icon name="camera" />Use camera</button>
      </div>
      {choose.input}{camera.input}
    </div>
  )
}

export function Modal({ title, onClose, right, children, small }: { title: string; onClose: () => void; right?: ReactNode; children: ReactNode; small?: boolean }) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = '' }
  }, [onClose])
  return (
    <div className="modal-back" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div className={'modal' + (small ? ' small' : '')} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <button onClick={onClose} className="ink2" style={{ justifySelf: 'start' }}>Cancel</button>
          <div className="t-headline">{title}</div>
          <div className="right">{right}</div>
        </div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  )
}

export type { Grimace }
