import { useEffect, useReducer, useRef, useState } from 'react'
import { loadCards, saveCards, type CardsAction, type CardsState } from './cardGame'
import { loadGame, saveGame, type GameAction, type GameState } from './game'
import { loadMoves, newRoom, roomReducer, saveMoves, type Move, type RoomAction, type RoomState } from './room'
import { isRoomCode } from './roomCode'
import type { OnlineGame, SyncServer } from './syncServer'

/**
 * Offline: the game lives on this phone alone. Online: it is the game of a room, shared with every
 * phone in it, until it ends: an ended game sends every phone back offline.
 */
export type SyncMode = 'online' | 'offline'

export const SYNC_MODE_KEY = 'ts-companion:sync-mode:v1'
/** The room this phone is in, or was in last: kept after leaving, to offer it again. */
export const ROOM_KEY = 'ts-companion:room:v1'

export interface RoomSync {
  mode: SyncMode
  /** Online: the room's code, null while the server is still opening it. */
  room: string | null
  /** The last room this phone was in, online or not. */
  lastRoom: string | null
  /** Online only: the room's game has loaded, so changes go through. Until then the last game seen is shown, read-only. */
  live: boolean
  /** Online only: reaching the server right now; while not, changes wait and go through once it is back. */
  connected: boolean
  /** Online only: the server answered that there is no room with this code (left alone too long). */
  missing: boolean
  /** A fresh game in this mode, `vanilla` without the promo cards. Online: in a new room. Offline: no room is touched. */
  newGame: (mode: SyncMode, vanilla: boolean) => void
  /** Replaces this phone's game with the room's, for good, and goes online in that room. */
  join: (code: string, game: OnlineGame) => void
  /** Leaves the room, keeping the game on screen to go on offline. */
  leave: () => void
  server: SyncServer
}

export interface Room {
  game: GameState
  dispatch: (action: GameAction) => void
  cards: CardsState
  dispatchCards: (action: CardsAction) => void
  /** The last moves, oldest first, with what taking them back needs. */
  moves: Move[]
  /** Plays a card, closes an event's picker or takes the last move back. */
  act: (action: RoomAction) => void
  /** Null when the app runs without a sync server: the game stays on this phone. */
  sync: RoomSync | null
}

function load(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function save(key: string, value: string | null): void {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    // Storage unavailable: it lasts until the app is closed.
  }
}

function loadLastRoom(): string | null {
  const code = load(ROOM_KEY)
  return code !== null && isRoomCode(code) ? code : null
}

/** Online only with a room to be in: a phone from before rooms, or closed while one was opening, starts offline. */
const loadMode = (): SyncMode => (load(SYNC_MODE_KEY) === 'online' && loadLastRoom() ? 'online' : 'offline')

/** The game kept on this phone: the whole game offline, the last one seen online. */
const loadRoom = (): RoomState => ({ game: loadGame(), cards: loadCards(), moves: loadMoves() })

function saveRoom(state: RoomState): void {
  saveGame(state.game)
  saveCards(state.cards)
  saveMoves(state.moves)
}

type LocalAction = RoomAction | { target: 'replace'; state: RoomState }

const localReducer = (state: RoomState, action: LocalAction): RoomState =>
  action.target === 'replace' ? action.state : roomReducer(state, action)

interface Place {
  mode: SyncMode
  /** Online: null while the room is being opened. */
  room: string | null
  lastRoom: string | null
}

/**
 * The game on screen and how to change it. One local game is always what is shown: offline it is
 * changed here; online every answer from the server replaces it, so leaving the room keeps it as is.
 */
export function useRoom(server: SyncServer | null): Room {
  const [state, local] = useReducer(localReducer, undefined, loadRoom)
  const [place, setPlace] = useState<Place>(() => {
    const lastRoom = loadLastRoom()
    const mode = loadMode()
    return { mode, room: mode === 'online' ? lastRoom : null, lastRoom }
  })
  const mode: SyncMode = server ? place.mode : 'offline'
  const room = mode === 'online' ? place.room : null
  const [live, setLive] = useState(false)
  const [missing, setMissing] = useState(false)
  const [connected, setConnected] = useState(false)
  // Which New Game → Online the server's answer is for: a later choice makes an earlier answer stale.
  const opening = useRef(0)
  // The room this phone is ending the game in: it stays until the server has the end, so the others hear it.
  const ending = useRef<string | null>(null)

  /** Takes this phone out of the room, if it is still in it, keeping the game on screen. */
  const leaveRoom = (code: string) => setPlace((p) => (p.mode === 'online' && p.room === code ? { ...p, mode: 'offline', room: null } : p))

  useEffect(() => saveRoom(state), [state])
  useEffect(() => {
    if (!server) return
    // While a room is being opened the phone is not in one yet: after a reload it starts offline.
    save(SYNC_MODE_KEY, place.mode === 'online' && place.room ? 'online' : 'offline')
    save(ROOM_KEY, place.lastRoom)
  }, [server, place])

  useEffect(() => {
    if (!server || !room) return
    const stop = server.watch(room, {
      onGame: (game) => {
        setLive(game !== null)
        setMissing(game === null)
        if (game) local({ target: 'replace', state: game.state })
        // An ended game is over for good: nothing is left to share, so the phone goes on offline.
        if (game?.state.game.ended && ending.current !== room) leaveRoom(room)
      },
      onConnected: setConnected,
    })
    return () => {
      stop()
      setLive(false)
      setMissing(false)
    }
  }, [server, room])

  const act = (action: RoomAction) => {
    if (!server || mode === 'offline') return local(action)
    if (!room || !live) return
    const ends = action.target === 'game' && action.action.type === 'end'
    if (ends) ending.current = room
    server.dispatch(room, action).then(
      () => {
        if (ends) leaveRoom(room)
      },
      (error: unknown) => console.error('Change not saved', error),
    )
  }

  function openRoom(sync: SyncServer, vanilla: boolean) {
    const attempt = ++opening.current
    setPlace((p) => ({ ...p, mode: 'online', room: null }))
    sync.create(vanilla).then(
      (code) => {
        if (attempt !== opening.current) return
        setPlace((p) => (p.mode === 'online' && p.room === null ? { mode: 'online', room: code, lastRoom: code } : p))
      },
      (error: unknown) => {
        console.error('Could not open a room', error)
        if (attempt !== opening.current) return
        // The game stays on screen, to go on with offline.
        setPlace((p) => (p.mode === 'online' && p.room === null ? { ...p, mode: 'offline' } : p))
      },
    )
  }

  return {
    game: state.game,
    dispatch: (action) => act({ target: 'game', action }),
    cards: state.cards,
    dispatchCards: (action) => act({ target: 'cards', action }),
    moves: state.moves,
    act,
    sync: server && {
      mode,
      room,
      lastRoom: place.lastRoom,
      live,
      connected,
      missing,
      newGame: (next, vanilla) => {
        local({ target: 'replace', state: newRoom(vanilla) })
        if (next === 'online') openRoom(server, vanilla)
        else {
          opening.current++
          setPlace((p) => ({ ...p, mode: 'offline', room: null }))
        }
      },
      join: (code, game) => {
        opening.current++
        local({ target: 'replace', state: game.state })
        setPlace({ mode: 'online', room: code, lastRoom: code })
      },
      leave: () => {
        opening.current++
        setPlace((p) => ({ ...p, mode: 'offline', room: null }))
      },
      server,
    },
  }
}
