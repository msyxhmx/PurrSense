// The app model, its state as React sees it, and simple hash routing.

import { createContext, useContext, useEffect, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react'
import { AppModel, type AppState } from '../core/appModel'
import { SampleBrain, SampleStore, seedSampleUsualFaces } from '../core/sampleData'
import type { ChromeAI, ScanPhoto } from '../core/services'
import { memoryStorage, prefixed, browserStorage, setStorage } from '../core/storage'
import { isPhone, isSample } from '../services/env'
import { browserPhotos } from '../services/photos'
import { samplePhotoUrl } from '../ui/art'

/** Sample mode can show each Chrome AI state: `?ai=ready|download|cloud`. */
function sampleAI(): ChromeAI {
  const q = new URLSearchParams(location.search).get('ai')
  if (q === 'ready' || q === 'download' || q === 'cloud') return q
  return isPhone ? 'cloud' : 'ready'
}

function makeModel(): AppModel {
  if (isSample) {
    // Sample data lives under its own keys, so it never mixes with a real account's.
    let kv
    try { kv = prefixed(browserStorage(), 'sample.') } catch { kv = memoryStorage() }
    setStorage(kv)
    seedSampleUsualFaces()
    const ai = sampleAI()
    return new AppModel({
      isSample: true,
      store: new SampleStore(),
      makeBrain: (config) => new SampleBrain(config, ai === 'ready', undefined, ai),
      photos: browserPhotos,
    })
  }
  return new AppModel({
    isSample: false,
    store: { // loaded on first use, so sample builds never download Firebase
      ensureSignedIn: async () => (await live()).store.ensureSignedIn(),
      listCats: async (uid) => (await live()).store.listCats(uid),
      addCat: (...a) => liveNow().store.addCat(...a),
      saveReading: (...a) => liveNow().store.saveReading(...a),
      recentReadings: async (...a) => (await live()).store.recentReadings(...a),
    },
    loadConfig: async () => (await live()).loadConfig(),
    makeBrain: (config) => liveNow().brain(config),
    photos: browserPhotos,
  })
}

type Live = {
  store: import('../services/firebase').FirestoreStore
  loadConfig: () => Promise<import('../core/models').AppConfig>
  brain: (c: import('../core/models').AppConfig) => import('../core/services').BrainService
}
let liveMods: Live | null = null
async function live(): Promise<Live> {
  if (liveMods) return liveMods
  const [fb, lb] = await Promise.all([import('../services/firebase'), import('../services/liveBrain')])
  liveMods = { store: new fb.FirestoreStore(), loadConfig: fb.loadConfig, brain: (c) => new lb.LiveBrain(c) }
  import('../services/vision').then((v) => v.warmUp())
  return liveMods
}
function liveNow(): Live {
  if (!liveMods) throw new Error('Firebase is not loaded yet')
  return liveMods
}

// MARK: - Routing

export type Route =
  | { name: 'home' } | { name: 'scan' } | { name: 'history' } | { name: 'learn' } | { name: 'settings' }
  | { name: 'cat'; id: string } | { name: 'reading'; catId: string; id: string }

export function parseRoute(hash: string): Route {
  const [a, b, c] = hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent)
  switch (a) {
    case 'scan': case 'history': case 'learn': case 'settings': return { name: a }
    case 'cat': return b ? { name: 'cat', id: b } : { name: 'home' }
    case 'reading': return b && c ? { name: 'reading', catId: b, id: c } : { name: 'history' }
    default: return { name: 'home' }
  }
}

export function href(r: Route): string {
  switch (r.name) {
    case 'home': return '#/'
    case 'cat': return `#/cat/${encodeURIComponent(r.id)}`
    case 'reading': return `#/reading/${encodeURIComponent(r.catId)}/${encodeURIComponent(r.id)}`
    default: return `#/${r.name}`
  }
}

// MARK: - Context

export type Sheet = null | { kind: 'samples'; second?: boolean } | { kind: 'addCat' } | { kind: 'usual'; catId: string }

interface Ctx {
  model: AppModel
  state: AppState
  route: Route
  go: (r: Route) => void
  sheet: Sheet
  setSheet: (s: Sheet) => void
  toast: (text: string) => void
  /** Starts a scan from a file the owner chose (live mode) or a sample (sample mode). */
  scanFile: (f: File) => void
  scanSample: (id: string) => void
  secondFile: (f: File) => void
  secondSample: () => void
}

const started = new WeakSet<AppModel>()
const AppCtx = createContext<Ctx | null>(null)

export function useApp(): Ctx {
  const c = useContext(AppCtx)
  if (!c) throw new Error('useApp outside AppProvider')
  return c
}

const fileToPhoto = (f: File): ScanPhoto => ({ url: URL.createObjectURL(f), blob: f })

export function AppProvider({ children }: { children: ReactNode }) {
  const model = useMemo(makeModel, [])
  const state = useSyncExternalStore(model.subscribe, model.getState)
  const [route, setRoute] = useState(() => parseRoute(location.hash))
  const [sheet, setSheet] = useState<Sheet>(null)
  const [toastText, setToast] = useState<string | null>(null)

  useEffect(() => {
    if (started.has(model)) return
    started.add(model)
    void model.start()
  }, [model])
  useEffect(() => {
    const on = () => { setRoute(parseRoute(location.hash)); window.scrollTo(0, 0) }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  useEffect(() => {
    if (!toastText) return
    const t = setTimeout(() => setToast(null), 3200)
    return () => clearTimeout(t)
  }, [toastText])

  const ctx: Ctx = {
    model, state, route, sheet, setSheet,
    go: (r) => { location.hash = href(r) },
    toast: setToast,
    scanFile: (f) => {
      if (model.isSample) {
        // A made-up result must never look like a reading of a real photo.
        setToast('Sample mode plays back sample photos only.')
        setSheet({ kind: 'samples' })
        return
      }
      setSheet(null)
      model.scan(fileToPhoto(f))
      location.hash = '#/scan'
    },
    scanSample: (id) => {
      setSheet(null)
      model.scan({ url: samplePhotoUrl(id), blob: null, sample: id })
      location.hash = '#/scan'
    },
    secondFile: (f) => {
      if (model.isSample) { ctx.secondSample(); return }
      void model.secondPhoto(fileToPhoto(f))
    },
    secondSample: () => {
      const brain = model.brain as SampleBrain | null
      const id = brain?.current.id ?? 'kopi'
      setSheet(null)
      void model.secondPhoto({ url: samplePhotoUrl(id), blob: null, sample: id })
    },
  }

  return (
    <AppCtx.Provider value={ctx}>
      {children}
      {toastText && <div className="toast" role="status">{toastText}</div>}
    </AppCtx.Provider>
  )
}
