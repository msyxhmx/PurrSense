// How cats show pain (09-learn): one face part at a time, then all five at a glance.

import { useState } from 'react'
import { useApp } from '../app/context'
import { grimace, UNITS, type Unit } from '../core/models'
import { unitName, unitShort, unitWords } from '../core/faceWords'
import { CatFace } from '../ui/CatFace'
import { Icon } from '../ui/Icon'
import { Chips, Disclaimer, Segmented } from '../ui/kit'

const only = (u: Unit, s: number) => ({ ...grimace(), [u]: s })
const shade = ['pastel-sage', 'pastel-peach', 'tint-pain']

export function Learn() {
  const { model } = useApp()
  const [unit, setUnit] = useState<Unit>('ears')
  const [score, setScore] = useState(2)
  return (
    <>
      <div className="learn-grid mt32">
        <div className="learn-hero pastel-peach">
          {[[60, 150], [500, 110], [480, 330], [40, 370]].map(([x, y], i) => (
            <span key={i} style={{ position: 'absolute', left: `${(x / 560) * 100}%`, top: `${(y / 480) * 100}%`, color: '#fff' }}><Icon name="sparkle" size={i % 2 ? 22 : 28} /></span>
          ))}
          <CatFace className="face" g={only(unit, score)} coat="orange" title={`${unitName[unit]} at ${score}: ${unitWords[unit][score]}`} />
        </div>
        <div className="side-card">
          <h1 className="t-display">How cats show pain</h1>
          <p className="t-headline ink2 mt8">{unitName[unit]} at {score}: {unitWords[unit][score].toLowerCase()}</p>
          <div className="mt24"><Chips value={unit} onChange={setUnit} sunk options={UNITS.map((u) => [u, unitName[u]] as [Unit, string])} /></div>
          <div className="mt16"><Segmented label="Score" value={score} onChange={setScore} options={[[0, '0'], [1, '1'], [2, '2']]} /></div>
          <div className="why-box mt24">
            <p className="t-sub-strong">Five parts, 0 to 2 each</p>
            <p className="mt8">Vets check a cat again at {model.threshold} or more out of 10.</p>
            <p className="t-foot ink2 mt8">Feline Grimace Scale, Evangelista et al., Scientific Reports, 2019. The face is a drawing, not a reference picture.</p>
          </div>
        </div>
      </div>
      <section className="card lg mt24">
        <h2 className="t-section">All five at a glance</h2>
        <div className="glance mt16">
          {UNITS.map((u) => (
            <div key={u}>
              <div className="t-headline">{unitName[u]}</div>
              <div className="faces mt8">
                {[0, 1, 2].map((s) => (
                  <button key={s} className={shade[s]} style={{ border: 0, padding: 0, borderRadius: 12, overflow: 'hidden', aspectRatio: '1' }}
                    onClick={() => { setUnit(u); setScore(s); window.scrollTo({ top: 0, behavior: 'smooth' }) }} aria-label={`${unitName[u]} ${s}: ${unitWords[u][s]}`}>
                    <CatFace g={only(u, s)} coat="orange" />
                  </button>
                ))}
              </div>
              <p className="t-foot ink2 mt8">{unitShort[u].join(' · ')}</p>
            </div>
          ))}
        </div>
      </section>
      <Disclaimer />
    </>
  )
}
