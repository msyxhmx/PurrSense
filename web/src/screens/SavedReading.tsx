// A saved reading, opened from a cat page or History: the same Result screen, from what was saved.

import { useApp } from '../app/context'
import { notScoredAdvice, notScoredTitle } from '../core/scorability'
import { Icon } from '../ui/Icon'
import { Disclaimer } from '../ui/kit'
import { fromReading, Result } from './Result'
import { ReadingThumb, useReadingPicture } from './CatPage'

export function SavedReading({ catId, id }: { catId: string; id: string }) {
  const { model, state, go } = useApp()
  const reading = (state.readings[catId] ?? []).find((r) => r.id === id)
  const photo = useReadingPicture(id, catId)
  if (!reading) {
    return state.readingsLoaded ? (
      <div className="center-card">
        <p className="t-lead">This reading is not here any more.</p>
        <button className="btn quiet" onClick={() => go({ name: 'history' })}>Go to History</button>
      </div>
    ) : <div className="skel mt48" style={{ height: 300, borderRadius: 24 }} />
  }
  const cat = model.cat(catId)
  if (reading.notScored) {
    return (
      <div className="center-card">
        <ReadingThumb readingId={reading.id} catId={catId} size={120} />
        <h1 className="t-page">Not scored</h1>
        <p className="t-headline ink2 row g8"><Icon name="moon" />{notScoredTitle[reading.notScored]}</p>
        <p className="t-lead">{notScoredAdvice[reading.notScored]}</p>
        <p className="t-foot ink2">Kept in the gallery without a number: a score for this photo would be made up.</p>
        <button className="btn quiet" onClick={() => history.back()}>Back</button>
        <Disclaimer />
      </div>
    )
  }
  return <Result data={fromReading(reading, cat, model.threshold, state.chromeAI === 'ready', photo)} />
}
