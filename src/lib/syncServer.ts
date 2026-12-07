import type { RoomAction, RoomState } from './room'

/** A room's game, and when it last changed. */
export interface OnlineGame {
  state: RoomState
  updatedAt: number
}

export interface SyncListener {
  /** The room's game, or null when there is no room with that code; called on every change. */
  onGame: (game: OnlineGame | null) => void
  /** Whether the connection is up right now. */
  onConnected: (connected: boolean) => void
}

/**
 * The sync server, as the app sees it: rooms of one online game each, found by a four-sign code.
 * Nothing connects until something watches or changes a game, and the connection closes once the
 * last watcher stops: an offline phone never talks to it.
 */
export interface SyncServer {
  /** Starts listening to a room, opening the connection if it is closed. Returns stop. */
  watch: (code: string, listener: SyncListener) => () => void
  /** Opens a new room with a fresh game, `vanilla` without the promo cards. Resolves to its code. */
  create: (vanilla: boolean) => Promise<string>
  /** Starts a fresh game in a room; shown to its watchers at once. */
  restart: (code: string, vanilla: boolean) => Promise<void>
  /** Applies one action to a room's game; shown to its watchers at once. */
  dispatch: (code: string, action: RoomAction) => Promise<void>
}
