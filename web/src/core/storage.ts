/** Small key-value storage, so the rules can be tested without a browser. */
export interface KeyValue {
  get(key: string): string | null
  set(key: string, value: string): void
  remove(key: string): void
}

export function memoryStorage(): KeyValue {
  const m = new Map<string, string>()
  return {
    get: (k) => m.get(k) ?? null,
    set: (k, v) => void m.set(k, v),
    remove: (k) => void m.delete(k),
  }
}

/** localStorage when the browser allows it; otherwise memory (private windows, blocked storage). */
export function browserStorage(): KeyValue {
  const fallback = memoryStorage()
  const ls = (): Storage | null => {
    try {
      return typeof localStorage === 'undefined' ? null : localStorage
    } catch {
      return null
    }
  }
  return {
    get: (k) => {
      try { return ls()?.getItem(k) ?? fallback.get(k) } catch { return fallback.get(k) }
    },
    set: (k, v) => {
      try { ls() ? ls()!.setItem(k, v) : fallback.set(k, v) } catch { fallback.set(k, v) }
    },
    remove: (k) => {
      try { ls()?.removeItem(k) } catch { /* ignore */ }
      fallback.remove(k)
    },
  }
}

let current: KeyValue = browserStorage()
export const storage = (): KeyValue => current
/** Tests and sample mode swap the storage. */
export function setStorage(kv: KeyValue) {
  current = kv
}

/** Keys under a prefix, so sample mode never mixes with a real account's data. */
export function prefixed(kv: KeyValue, prefix: string): KeyValue {
  return {
    get: (k) => kv.get(prefix + k),
    set: (k, v) => kv.set(prefix + k, v),
    remove: (k) => kv.remove(prefix + k),
  }
}
