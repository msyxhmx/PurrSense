// Sheets over the page: the sample picker, adding a cat, and the usual face editor (07-usual-face).

import { useState } from 'react'
import { useApp } from '../app/context'
import { grimace, Limits, UNITS, type Grimace, type Unit } from '../core/models'
import { UsualFace } from '../core/usualFace'
import { unitName, unitShort, unitWords } from '../core/faceWords'
import { catPastel } from '../ui/art'
import { CatFace, coatFor } from '../ui/CatFace'
import { Icon } from '../ui/Icon'
import { Modal, Segmented, usePhotoInput } from '../ui/kit'
import { SamplePicker } from './Scan'

export function Sheets() {
  const { sheet, setSheet, scanSample, secondSample } = useApp()
  if (!sheet) return null
  const close = () => setSheet(null)
  switch (sheet.kind) {
    case 'samples':
      return (
        <Modal title="Sample photos" onClose={close}>
          <p className="t-sub ink2">Sample mode plays back made-up readings of these photos, so you can see every screen without a Firebase project.</p>
          <div className="mt16"><SamplePicker onPick={sheet.second ? () => secondSample() : scanSample} /></div>
        </Modal>
      )
    case 'addCat': return <AddCat onClose={close} />
    case 'usual': return <UsualFaceEditor catId={sheet.catId} onClose={close} />
  }
}

function AddCat({ onClose }: { onClose: () => void }) {
  const { model, go, toast } = useApp()
  const [name, setName] = useState('')
  const [appearance, setAppearance] = useState('')
  const [photo, setPhoto] = useState<File | null>(null)
  const [url, setUrl] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const pick = usePhotoInput((f) => { setPhoto(f); setUrl(URL.createObjectURL(f)); setProblem(null) })
  const canSave = name.trim().length > 0 && !busy

  const save = async () => {
    setBusy(true)
    let embedding: number[] = []
    if (photo && !model.isSample) {
      // On this computer: find the cat and keep only its embedding. The photo is never uploaded.
      try {
        const v = await import('../services/vision')
        const img = await v.bitmapOf(photo)
        const found = await v.findCat(img)
        if (!found.isCat) { setProblem('No cat found in this photo. Try one with the whole cat in view.'); setBusy(false); return }
        embedding = await v.embed(img, found.box)
      } catch (e) {
        console.warn('[PurrSense] Embedding failed:', e)
      }
    }
    const cat = model.saveCat(name, appearance, embedding, photo && url ? { url, blob: photo } : null)
    onClose()
    toast(`${cat.name} added`)
    go({ name: 'cat', id: cat.id })
  }

  return (
    <Modal small title="Add a cat" onClose={onClose} right={<button disabled={!canSave} onClick={() => void save()}>{busy ? 'Saving…' : 'Save'}</button>}>
      <button className="pastel-stone" onClick={pick.open} style={{ border: 0, width: '100%', height: 220, borderRadius: 24, overflow: 'hidden', display: 'grid', placeItems: 'center' }}>
        {url ? <img src={url} alt="The new cat" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="row g8 t-headline"><Icon name="image" />Choose a photo</span>}
      </button>
      {pick.input}
      {problem && <p className="t-headline c-pain row g8 mt12"><Icon name="info" />{problem}</p>}
      <div className="field mt16">
        <label className="t-sub-strong ink2" htmlFor="cat-name">Name</label>
        <input id="cat-name" value={name} maxLength={Limits.name} autoComplete="off" autoCorrect="off" spellCheck={false} onChange={(e) => setName(e.target.value)} />
      </div>
      <div className="field mt16">
        <label className="t-sub-strong ink2" htmlFor="cat-look">Coat and marks</label>
        <textarea id="cat-look" rows={2} value={appearance} maxLength={Limits.appearance} placeholder="White left paw, notch in right ear" onChange={(e) => setAppearance(e.target.value)} />
      </div>
      <p className="t-foot ink2 row g8 mt12"><Icon name="lock" size={16} />
        {model.isSample ? 'Sample mode: kept in this browser only.' : 'The photo stays in this browser. Only a number pattern from it (the embedding) is saved, to recognise the cat.'}
      </p>
    </Modal>
  )
}

function UsualFaceEditor({ catId, onClose }: { catId: string; onClose: () => void }) {
  const { model, state, toast } = useApp()
  const cat = model.cat(catId)
  const [g, setG] = useState<Grimace>(() => UsualFace.of(catId) ?? grimace())
  if (!cat) return null
  const last = model.latest(cat)
  const set = (u: Unit, v: number) => setG({ ...g, [u]: v })
  const save = () => { model.setUsualFace(catId, g); onClose(); toast('Usual face saved') }
  return (
    <Modal title="Usual face" onClose={onClose} right={<button onClick={save}>Save</button>}>
      <div className="usual-grid">
        <div className="preview">
          <div className="face-box" style={{ height: 'auto', aspectRatio: '1', background: `var(--color-pastel-${catPastel(cat, state.cats)})` }}>
            <CatFace g={g} coat={coatFor(cat.id, cat.appearance)} title={`${cat.name} on a good day`} />
          </div>
          <p className="t-foot ink2 mt12">{cat.name} on a good day. The drawing follows your choices.</p>
        </div>
        <div>
          <h2 className="t-lead">How does {cat.name} look on a good day?</h2>
          <button className="btn quiet block mt16" disabled={!last?.grimace} onClick={() => last?.grimace && setG({ ...last.grimace })}>
            <Icon name="image" />Start from the last photo
          </button>
          {UNITS.map((u) => (
            <div key={u} className="mt20" style={{ marginTop: 20 }}>
              <div className="t-headline">{unitName[u]}</div>
              <div className="mt8"><Segmented label={unitName[u]} value={g[u]} onChange={(v) => set(u, v)} options={[0, 1, 2].map((s) => [s, unitShort[u][s]] as [number, string])} /></div>
              <p className="t-foot ink2 mt8">{unitWords[u][g[u]]}</p>
            </div>
          ))}
          <p className="t-foot ink2 row g8 mt24" style={{ alignItems: 'flex-start' }}><Icon name="info" size={18} />
            Set this only from how {cat.name} looks when well. Anything beyond it still counts, and signs like discharge always do.
          </p>
          <button className="text-btn c-pain mt16" style={{ fontSize: 17 }} onClick={() => { model.setUsualFace(catId, null); onClose(); toast('Usual face cleared') }}>Clear usual face</button>
        </div>
      </div>
    </Modal>
  )
}
