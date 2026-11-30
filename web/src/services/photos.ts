// Cat and reading photos, kept in this browser only (IndexedDB). They are never uploaded.

import { get, set, createStore, type UseStore } from 'idb-keyval'
import type { PhotoKeeper, ScanPhoto } from '../core/services'
import { samplePhotoUrl } from '../ui/art'

let db: UseStore | null = null
const store = () => (db ??= createStore('purrsense', 'photos'))

/** Sample pictures are kept by name, real ones as the file. */
type Saved = { sample: string } | { blob: Blob }

const urls = new Map<string, string>()
const listeners = new Set<() => void>()
export const onPhotosChange = (fn: () => void) => { listeners.add(fn); return () => { listeners.delete(fn) } }

function keep(key: string, photo: ScanPhoto) {
  const value: Saved | null = photo.blob ? { blob: photo.blob } : photo.sample ? { sample: photo.sample } : null
  if (!value) return
  urls.set(key, photo.url)
  listeners.forEach((l) => l())
  set(key, value, store()).catch(() => { /* private window: the photo just isn't kept */ })
}

export async function photoUrl(key: string): Promise<string | null> {
  const known = urls.get(key)
  if (known) return known
  try {
    const v = (await get(key, store())) as Saved | undefined
    if (!v) return null
    const url = 'blob' in v ? URL.createObjectURL(v.blob) : samplePhotoUrl(v.sample)
    urls.set(key, url)
    return url
  } catch {
    return null
  }
}

export const browserPhotos: PhotoKeeper = {
  saveReading: (id, photo) => keep('reading:' + id, photo),
  saveCat: (id, photo) => keep('cat:' + id, photo),
}
