import { newRoom, roomReducer } from './room'
import type { OnlineGame, SyncListener, SyncServer } from './syncServer'

/** The code of the room the tour opens: four signs any phone could have been given. */
export const TOUR_ROOM = 'K7#M'

/**
 * A sync server held in memory, for the tour: it opens and joins rooms as the real one does, always
 * connected and at once, and never reaches Convex.
 */
export function mockServer(): SyncServer {
  const rooms = new Map<string, OnlineGame>()
  const listeners = new Map<SyncListener, string>()
  const tell = (code: string) => {
    for (const [listener, watched] of listeners) if (watched === code) listener.onGame(rooms.get(code) ?? null)
  }
  return {
    watch(code, listener) {
      listeners.set(listener, code)
      listener.onConnected(true)
      listener.onGame(rooms.get(code) ?? null)
      return () => void listeners.delete(listener)
    },
    create(vanilla) {
      rooms.set(TOUR_ROOM, { state: newRoom(vanilla), updatedAt: Date.now() })
      return Promise.resolve(TOUR_ROOM)
    },
    dispatch(code, action) {
      const room = rooms.get(code)
      if (!room) return Promise.reject(new Error('No such room'))
      rooms.set(code, { state: roomReducer(room.state, action), updatedAt: Date.now() })
      tell(code)
      return Promise.resolve()
    },
  }
}
