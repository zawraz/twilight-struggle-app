import { createContext, useContext } from 'react'

/**
 * Where the app keeps what it saves. The phone's own `localStorage` unless a provider says otherwise:
 * the tour runs its scripted game on a storage of its own, so the real game is never touched.
 */
export const StorageContext = createContext<Storage | null>(null)

/** The storage the app saves to here: the provider's, or the phone's own. */
export function useAppStorage(): Storage | undefined {
  return useContext(StorageContext) ?? globalThis.localStorage
}

/** A storage held in memory only: gone once the page closes or nothing refers to it. */
export function memoryStorage(initial: Record<string, string> = {}): Storage {
  const items = new Map(Object.entries(initial))
  return {
    get length() {
      return items.size
    },
    clear: () => items.clear(),
    getItem: (key) => items.get(key) ?? null,
    key: (index) => [...items.keys()][index] ?? null,
    removeItem: (key) => void items.delete(key),
    setItem: (key, value) => void items.set(key, String(value)),
  }
}
