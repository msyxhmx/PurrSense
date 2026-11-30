// Live mode: Firebase app, App Check, anonymous sign-in, Firestore and Remote Config.
// Loaded only when the build has a Firebase config (see env.ts), so sample mode never touches Firebase.

import { initializeApp, type FirebaseApp } from 'firebase/app'
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check'
import { getAuth, signInAnonymously } from 'firebase/auth'
import {
  collection, doc, getDocs, initializeFirestore, limit, orderBy, persistentLocalCache, query, setDoc, type Firestore,
} from 'firebase/firestore'
import { fetchAndActivate, getRemoteConfig, getValue } from 'firebase/remote-config'
import { defaultConfig, type AppConfig, type Cat } from '../core/models'
import { catFromDoc, catToDoc, readingFromDoc, readingToDoc } from '../core/firestoreDoc'
import type { DataStore } from '../core/services'
import { firebaseConfig, recaptchaSiteKey } from './env'

declare global {
  // eslint-disable-next-line no-var
  var FIREBASE_APPCHECK_DEBUG_TOKEN: boolean | string | undefined
}

let app: FirebaseApp | null = null

export function firebaseApp(): FirebaseApp {
  if (app) return app
  app = initializeApp(firebaseConfig as Required<typeof firebaseConfig>)
  // AI Logic enforces App Check. On localhost (or with no site key) the SDK prints a debug token to the
  // console once; register it under App Check > Apps > Manage debug tokens. The token itself is never logged here.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname)
  if (local || !recaptchaSiteKey) self.FIREBASE_APPCHECK_DEBUG_TOKEN = true
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(recaptchaSiteKey || 'debug-only'),
    isTokenAutoRefreshEnabled: true,
  })
  return app
}

/** Remote Config with the same defaults and limits as RemoteConfigService on iOS. */
export async function loadConfig(): Promise<AppConfig> {
  const c = defaultConfig()
  const rc = getRemoteConfig(firebaseApp())
  rc.settings.minimumFetchIntervalMillis = 600_000
  rc.defaultConfig = {
    cloud_quick_model: c.cloudQuickModel,
    cloud_deep_model: c.cloudDeepModel,
    grimace_alert_threshold: c.grimaceThreshold,
    gemini_pain_offset: c.painOffset,
    cat_id_min_similarity: c.catIdMinSimilarity,
  }
  await fetchAndActivate(rc).catch(() => false) // offline: defaults or the last values
  const quick = getValue(rc, 'cloud_quick_model').asString()
  if (quick) c.cloudQuickModel = quick
  const deep = getValue(rc, 'cloud_deep_model').asString()
  if (deep) c.cloudDeepModel = deep
  const t = Math.trunc(getValue(rc, 'grimace_alert_threshold').asNumber())
  if (t >= 1 && t <= 10) c.grimaceThreshold = t
  const o = Math.trunc(getValue(rc, 'gemini_pain_offset').asNumber())
  if (o >= 0 && o <= 5) c.painOffset = o
  const s = getValue(rc, 'cat_id_min_similarity').asNumber()
  if (s >= 0 && s <= 1) c.catIdMinSimilarity = s
  return c
}

/**
 * Firestore, as Repository.swift: users/{uid}/cats/{catId}/readings/{readingId}. Writes are not awaited
 * (the local cache has them at once and syncs later). Every write goes through firestoreDoc.ts,
 * which keeps the shape firebase/firestore.rules asks for.
 */
export class FirestoreStore implements DataStore {
  private db: Firestore
  constructor() {
    this.db = initializeFirestore(firebaseApp(), { localCache: persistentLocalCache() })
  }
  private cats(uid: string) { return collection(this.db, 'users', uid, 'cats') }

  async ensureSignedIn(): Promise<string> {
    const auth = getAuth(firebaseApp())
    await auth.authStateReady()
    return auth.currentUser?.uid ?? (await signInAnonymously(auth)).user.uid
  }

  async listCats(uid: string): Promise<Cat[]> {
    const snap = await getDocs(query(this.cats(uid), orderBy('createdAt')))
    return snap.docs.map((d) => catFromDoc(d.id, d.data()))
  }

  addCat(uid: string, name: string, appearance: string, embedding: number[]): Cat {
    const ref = doc(this.cats(uid))
    const data = catToDoc(name, appearance, embedding, Date.now())
    setDoc(ref, data).catch((e) => console.warn('[PurrSense] Saving the cat failed:', e))
    return { id: ref.id, ...data }
  }

  saveReading(uid: string, catId: string, a: Parameters<typeof readingToDoc>[0]): string {
    const ref = doc(collection(this.db, 'users', uid, 'cats', catId, 'readings'))
    setDoc(ref, readingToDoc(a, Date.now())).catch((e) => console.warn('[PurrSense] Saving the reading failed:', e))
    return ref.id
  }

  async recentReadings(uid: string, catId: string, n: number) {
    const snap = await getDocs(query(collection(this.db, 'users', uid, 'cats', catId, 'readings'), orderBy('createdAt', 'desc'), limit(n)))
    return snap.docs.map((d) => readingFromDoc(d.id, catId, d.data()))
  }
}
