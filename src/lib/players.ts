export type PlayerId = 'ussr' | 'us'

export interface Player {
  id: PlayerId
}

// USSR on the left, US on the right everywhere in the app.
export const PLAYERS: readonly Player[] = [
  { id: 'ussr' },
  { id: 'us' },
]

export type PerPlayer<T> = Record<PlayerId, T>

export function perPlayer<T>(make: () => T): PerPlayer<T> {
  return { ussr: make(), us: make() }
}
