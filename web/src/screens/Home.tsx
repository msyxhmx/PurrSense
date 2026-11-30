// Home (01-home-desktop, 12-home-phone): worry banner, drop-a-photo card, Chrome AI banner, your cats.

import { useState } from 'react'
import { useApp } from '../app/context'
import type { Cat } from '../core/models'
import { readingVerdict } from '../core/verdict'
import { catPastel, mascot, sampleCutout } from '../ui/art'
import { when } from '../ui/format'
import { Icon } from '../ui/Icon'
import { CatPicture, ChromeAIBanner, Chips, Disclaimer, DropZone, VerdictTag } from '../ui/kit'

type Filter = 'all' | 'check' | 'fine'

export function Home() {
  const { model, state, go, setSheet, scanFile } = useApp()
  const [only, setOnly] = useState<Filter>('all')

  if (state.startProblem) {
    return (
      <div className="center-card">
        <div className="bubble pastel-sky"><img src={mascot} alt="" /></div>
        <p className="t-lead">{state.startProblem}</p>
        <button className="btn primary" onClick={() => void model.start()}><Icon name="refresh" />Try again</button>
      </div>
    )
  }
  if (!state.ready) return <HomeSkeleton />

  const worry = model.worries()[0]
  const homeCat = state.cats[0]
  const shown = state.cats.filter((cat) => {
    if (only === 'all') return true
    const r = model.latest(cat)
    if (!r) return false
    return (readingVerdict(r, model.threshold) === 'calm') === (only === 'fine')
  })

  const drop = (
    <div className="drop-card">
      <DropZone title="Drop a cat photo here" hint="Front-on, awake, both eyes in view" onFile={scanFile}
        onSample={() => setSheet({ kind: 'samples' })} sample={model.isSample} />
    </div>
  )

  let banner
  if (state.cats.length === 0) {
    banner = (
      <button className="banner pastel-lilac welcome" style={{ border: 0, textAlign: 'left' }} onClick={() => setSheet({ kind: 'addCat' })}>
        <h2>Add your first cat</h2>
        <span className="btn black">Add a cat</span>
        <img className="mascot" src={mascot} alt="" />
      </button>
    )
  } else if (worry) {
    const cut = sampleCutout(worry.cat.id)
    banner = (
      <div className="banner pastel-pink">
        <h2>{worry.cat.name} may<br />be in pain</h2>
        <button className="btn black" onClick={() => go({ name: 'reading', catId: worry.cat.id, id: worry.reading.id })}>See {worry.reading.painScore}/10</button>
        {cut ? <img className="cutout" src={cut} alt="" /> : null}
      </div>
    )
  } else if (homeCat) {
    const cut = sampleCutout(homeCat.id)
    banner = (
      <div className="banner pastel-lilac">
        <h2>How is<br />{homeCat.name} today?</h2>
        <button className="btn black" onClick={() => go({ name: 'scan' })}>Scan now</button>
        {cut ? <img className="cutout" src={cut} alt="" /> : null}
      </div>
    )
  }

  return (
    <>
      <div className="home-top">
        {banner}
        {drop}
      </div>
      <div className="mt32 desktop-only">
        <ChromeAIBanner state={state.chromeAI} progress={state.downloadProgress} onDownload={() => void model.downloadOnDevice()} />
      </div>

      {state.cats.length > 0 && (
        <section className="mt32">
          <div className="row between">
            <h2 className="t-page">Your cats</h2>
            <a href="#/history" className="t-sub ink2">See history</a>
          </div>
          <div className="mt16">
            <Chips value={only} onChange={setOnly} options={[['all', 'All'], ['check', 'To check'], ['fine', 'Looks fine']]} />
          </div>
          <div className="cats mt16">
            {shown.map((cat) => <CatCard key={cat.id} cat={cat} />)}
            {shown.length === 0 && <p className="t-headline ink3" style={{ minHeight: 96 }}>None</p>}
            <button className="add-tile" onClick={() => setSheet({ kind: 'addCat' })}>
              <span className="plus"><Icon name="plus" /></span>Add a cat
            </button>
          </div>
        </section>
      )}

      <div className="phone-only mt24">
        <ChromeAIBanner state={state.chromeAI} progress={state.downloadProgress} onDownload={() => void model.downloadOnDevice()} />
      </div>
      <Disclaimer />
    </>
  )
}

function CatCard({ cat }: { cat: Cat }) {
  const { model, state, go } = useApp()
  const r = model.latest(cat)
  const v = r ? readingVerdict(r, model.threshold) : null
  return (
    <button className="cat-card" onClick={() => go({ name: 'cat', id: cat.id })} aria-label={`${cat.name}${r ? `, pain ${r.painScore} out of 10` : ''}`}>
      <div className={`pic pastel-${catPastel(cat, state.cats)}${v === 'pain' ? ' tall' : ''}`}>
        <CatPicture cat={cat} />
      </div>
      <div className="body">
        <div className="t-headline">{cat.name}</div>
        {r && v ? (
          <>
            <div className="t-sub"><span className="ink2">Pain </span><b>{r.painScore}/10</b></div>
            <VerdictTag v={v} />
            <div className="t-foot ink2">{when(r.createdAt)}</div>
          </>
        ) : state.readingsLoaded ? (
          <div className="t-sub ink3">Not scanned yet</div>
        ) : (
          <><div className="skel" style={{ width: 72, height: 16 }} /><div className="skel" style={{ width: 104, height: 32, borderRadius: 16 }} /></>
        )}
      </div>
    </button>
  )
}

function HomeSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading">
      <div className="home-top">
        <div className="skel" style={{ height: 232, borderRadius: 24 }} />
        <div className="skel desktop-only" style={{ height: 232, borderRadius: 24 }} />
      </div>
      <div className="cats mt48">
        {[0, 1, 2].map((i) => <div key={i} className="skel" style={{ height: 300, borderRadius: 20 }} />)}
      </div>
    </div>
  )
}
