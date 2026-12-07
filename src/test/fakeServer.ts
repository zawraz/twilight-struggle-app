import { newRoom, roomReducer, type RoomAction } from '../lib/room'
import type { OnlineGame, SyncListener, SyncServer } from '../lib/syncServer'

export interface FakeServer extends SyncServer {
  /** The rooms, by code. */
  rooms: Map<string, OnlineGame>
  /** Some listener is watching: the connection is open. */
  open: boolean
  /** How many times the connection went from closed to open. */
  opens: number
  /** How many rooms were opened. */
  created: number
  setConnected: (up: boolean) => void
  /** What another phone would do: replaces a room's game, or deletes the room. */
  replace: (code: string, game: OnlineGame | null) => void
  /** Lets held listeners hear their rooms. */
  release: () => void
  /** Answers a held `create`. */
  answerCreate: () => void
}

interface Options {
  /** Listeners hear nothing until `release`. */
  held?: boolean
  /** `create` waits for `answerCreate`. */
  holdCreate?: boolean
  /** The codes `create` hands out, in order. */
  codes?: string[]
}

/**
 * An in-memory sync server that behaves as the Convex client does: changes show at once; while
 * disconnected they wait, reach the room on reconnect, and are dropped once the last watcher stops.
 */
export function fakeServer(initial: Record<string, OnlineGame> = {}, options: Options = {}): FakeServer {
  const listeners = new Map<SyncListener, string>()
  let held = options.held ?? false
  let connected = true
  let waiting: { code: string; action: RoomAction; sent: () => void }[] = []
  const codes = [...(options.codes ?? ['N3W#', 'N3W@', 'N3W&'])]
  const creates: (() => void)[] = []

  /** A room as this phone sees it: the server's, with the changes still waiting on top. */
  const shown = (code: string): OnlineGame | null => {
    const game = fake.rooms.get(code)
    const mine = waiting.filter((w) => w.code === code).map((w) => w.action)
    return game && mine.length > 0 ? { state: mine.reduce(roomReducer, game.state), updatedAt: game.updatedAt } : (game ?? null)
  }

  const tell = (code: string) => {
    if (held) return
    for (const [l, c] of listeners) if (c === code) l.onGame(shown(code))
  }

  const fake: FakeServer = {
    rooms: new Map(Object.entries(initial)),
    open: false,
    opens: 0,
    created: 0,
    watch(code, listener) {
      if (listeners.size === 0) {
        fake.open = true
        fake.opens++
      }
      listeners.set(listener, code)
      listener.onConnected(connected)
      if (!held) listener.onGame(shown(code))
      return () => {
        if (!listeners.delete(listener) || listeners.size > 0) return
        fake.open = false
        waiting = []
      }
    },
    create(vanilla) {
      const make = () => {
        const code = codes.shift()!
        fake.created++
        fake.rooms.set(code, { state: newRoom(vanilla), updatedAt: Date.now() })
        return code
      }
      if (!options.holdCreate) return Promise.resolve(make())
      return new Promise((resolve) => creates.push(() => resolve(make())))
    },
    dispatch(code, action) {
      const game = fake.rooms.get(code)
      if (!game) return Promise.reject(new Error('No such room'))
      if (connected) {
        fake.rooms.set(code, { state: roomReducer(game.state, action), updatedAt: Date.now() })
        tell(code)
        return Promise.resolve()
      }
      // As Convex does: the change shows at once, and resolves once the server has it.
      return new Promise<void>((sent) => {
        waiting.push({ code, action, sent })
        tell(code)
      })
    },
    setConnected(up) {
      connected = up
      if (up && waiting.length > 0) {
        const sent = waiting
        waiting = []
        for (const { code, action } of sent) {
          const game = fake.rooms.get(code)
          if (game) fake.rooms.set(code, { state: roomReducer(game.state, action), updatedAt: Date.now() })
        }
        new Set(sent.map((w) => w.code)).forEach(tell)
        sent.forEach((w) => w.sent())
      }
      for (const l of listeners.keys()) l.onConnected(up)
    },
    replace(code, game) {
      if (game) fake.rooms.set(code, game)
      else fake.rooms.delete(code)
      tell(code)
    },
    release() {
      held = false
      new Set(listeners.values()).forEach(tell)
    },
    answerCreate() {
      creates.shift()?.()
    },
  }
  return fake
}
