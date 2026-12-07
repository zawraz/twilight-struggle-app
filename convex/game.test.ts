/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { newRoom, roomReducer, type RoomAction, type RoomState } from '../src/lib/room'
import { isRoomCode } from '../src/lib/roomCode'
import { api, internal } from './_generated/api'
import crons from './crons'
import { CLEANUP_BATCH, CODE_TRIES, ROOM_TTL_MS } from './game'
import schema from './schema'

const modules = import.meta.glob('./**/*.ts')
const setup = () => convexTest(schema, modules)
type T = ReturnType<typeof setup>

const nextTurn: RoomAction = { target: 'cards', action: { type: 'nextTurn' } }
const end: RoomAction = { target: 'game', action: { type: 'end' } }

/** A room put straight into the database, under a code the test chooses. */
const putRoom = (t: T, code: string, state: RoomState = newRoom(false), updatedAt = Date.now()) =>
  t.run((ctx) => ctx.db.insert('gameRooms', { code, ...state, updatedAt }))

const get = (t: T, code: string) => t.query(api.game.get, { code })
const dispatch = (t: T, code: string, action: RoomAction) => t.mutation(api.game.dispatch, { code, action })
const count = (t: T) => t.run(async (ctx) => (await ctx.db.query('gameRooms').collect()).length)

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('looking up a room', () => {
  it('finds the room with that exact code, and nothing for any other', async () => {
    const t = setup()
    await putRoom(t, 'AB#2', newRoom(true), 1234)
    expect(await get(t, 'AB#2')).toEqual({ state: newRoom(true), updatedAt: 1234 })
    expect(await get(t, 'AB#3')).toBeNull()
    // Phones send codes in capitals; the server doesn't guess.
    expect(await get(t, 'ab#2')).toBeNull()
    expect(await get(t, 'AB#2 ')).toBeNull()
  })
})

describe('opening a room', () => {
  it('starts a fresh game, with or without the promo cards, under a new code', async () => {
    const t = setup()
    const promo = await t.mutation(api.game.create, { vanilla: false })
    const vanilla = await t.mutation(api.game.create, { vanilla: true })
    expect(isRoomCode(promo)).toBe(true)
    expect(isRoomCode(vanilla)).toBe(true)
    expect((await get(t, promo))?.state).toEqual(newRoom(false))
    expect((await get(t, vanilla))?.state).toEqual(newRoom(true))
    expect((await get(t, promo))?.updatedAt).toBe(Date.now())
  })

  it('never hands out a code that is taken, and leaves that room alone', async () => {
    const t = setup()
    const taken = roomReducer(newRoom(false), nextTurn)
    await putRoom(t, 'AAAA', taken)
    // The first try draws AAAA, the next one BBBB.
    const draws = [...Array(4).fill(0), ...Array(4).fill(1 / 39)]
    vi.spyOn(Math, 'random').mockImplementation(() => draws.shift() ?? 0.5)
    expect(await t.mutation(api.game.create, { vanilla: false })).toBe('BBBB')
    expect((await get(t, 'AAAA'))?.state).toEqual(taken)
  })

  it(`gives up after ${CODE_TRIES} taken codes rather than overwrite one`, async () => {
    const t = setup()
    await putRoom(t, 'AAAA')
    vi.spyOn(Math, 'random').mockReturnValue(0)
    await expect(t.mutation(api.game.create, { vanilla: false })).rejects.toThrow('No free room code')
    expect(await count(t)).toBe(1)
  })
})

describe("changing a room's game", () => {
  it('applies the action through the app reducer and marks when it changed', async () => {
    const t = setup()
    await putRoom(t, 'AB#2', newRoom(false), 1000)
    await dispatch(t, 'AB#2', nextTurn)
    const after = (await get(t, 'AB#2'))!
    expect(after.state).toEqual(roomReducer(newRoom(false), nextTurn))
    expect(after.state.moves.at(-1)).toMatchObject({ type: 'turn', turn: 2 })
    expect(after.updatedAt).toBe(Date.now())
  })

  it('changes only that room', async () => {
    const t = setup()
    await putRoom(t, 'AB#2')
    await putRoom(t, 'CD@3')
    await dispatch(t, 'AB#2', nextTurn)
    expect((await get(t, 'AB#2'))?.state.cards.turn).toBe(2)
    expect((await get(t, 'CD@3'))?.state).toEqual(newRoom(false))
  })

  it('leaves the last change as it was when an action changes nothing', async () => {
    const t = setup()
    await putRoom(t, 'AB#2', newRoom(false), 1000)
    await dispatch(t, 'AB#2', { target: 'undoLast' })
    expect((await get(t, 'AB#2'))?.updatedAt).toBe(1000)
  })

  it('refuses a change in a room that does not exist', async () => {
    const t = setup()
    await expect(dispatch(t, 'AB#2', nextTurn)).rejects.toThrow('No such room')
  })

  it('refuses a malformed action before running it', async () => {
    const t = setup()
    await putRoom(t, 'AB#2')
    await expect(dispatch(t, 'AB#2', { target: 'cards', action: { type: 'teleport' } } as never)).rejects.toThrow(/Validator/)
  })

  it.each([
    ['a die roll of 7', { target: 'game', action: { type: 'addRoll', track: 'dice', player: 'us', value: 7 } }],
    ['a success roll of 0', { target: 'game', action: { type: 'addRoll', track: 'success', player: 'ussr', value: 0 } }],
    ['a success roll of 6', { target: 'game', action: { type: 'addRoll', track: 'success', player: 'ussr', value: 6 } }],
  ] as [string, RoomAction][])('refuses a roll no wheel offers: %s', async (_, action) => {
    const t = setup()
    await putRoom(t, 'AB#2', newRoom(false), 1000)
    await expect(dispatch(t, 'AB#2', action)).rejects.toThrow('Invalid action')
    expect(await get(t, 'AB#2')).toEqual({ state: newRoom(false), updatedAt: 1000 })
  })

  it.each([
    ['a new game in the log', { target: 'game', action: { type: 'newGame' } }],
    ['a new deck', { target: 'cards', action: { type: 'newGame', vanilla: true } }],
    ['a whole card state sent from a phone', { target: 'cards', action: { type: 'restore', state: newRoom(true).cards } }],
  ] as [string, RoomAction][])('refuses starting over or replacing the game in a room: %s', async (_, action) => {
    const t = setup()
    const played = roomReducer(newRoom(false), nextTurn)
    await putRoom(t, 'AB#2', played, 1000)
    await expect(dispatch(t, 'AB#2', action)).rejects.toThrow('Invalid action')
    expect(await get(t, 'AB#2')).toEqual({ state: played, updatedAt: 1000 })
  })

  it('refuses every change once the game has ended, even a new game', async () => {
    const t = setup()
    await putRoom(t, 'AB#2')
    await dispatch(t, 'AB#2', end)
    const ended = (await get(t, 'AB#2'))!
    expect(ended.state.game.ended).toBe(true)
    vi.advanceTimersByTime(60_000)
    for (const action of [nextTurn, { target: 'undoLast' }, end, { target: 'game', action: { type: 'newGame' } }] as RoomAction[]) {
      await expect(dispatch(t, 'AB#2', action)).rejects.toThrow(/Game has ended|Invalid action/)
    }
    expect(await get(t, 'AB#2')).toEqual(ended)
  })

  it('stores only games that match the schema', async () => {
    const t = setup()
    await expect(
      t.run((ctx) => ctx.db.insert('gameRooms', { code: 'AB#2', game: 1, cards: {}, moves: 'x', updatedAt: 0 } as never)),
    ).rejects.toThrow()
  })
})

describe('clearing old rooms', () => {
  it('runs once a day', () => {
    const jobs = Object.values((crons as unknown as { crons: Record<string, { name: string; schedule: unknown }> }).crons)
    expect(jobs).toEqual([expect.objectContaining({ name: 'game:clearOldRooms', schedule: { type: 'interval', hours: 24 } })])
  })

  it(`deletes rooms with no change for ${ROOM_TTL_MS / 86_400_000} days, counting from the last change`, async () => {
    const t = setup()
    const start = Date.now()
    await putRoom(t, 'AGED', newRoom(false), start)
    await putRoom(t, 'BUSY', newRoom(false), start)
    vi.advanceTimersByTime(ROOM_TTL_MS - 1000)
    // Opened as long ago as AGED, but played since.
    await dispatch(t, 'BUSY', nextTurn)
    await putRoom(t, 'EDGE', newRoom(false), Date.now() + 2000 - ROOM_TTL_MS)
    vi.advanceTimersByTime(2000)
    await t.mutation(internal.game.clearOldRooms, {})
    expect(await get(t, 'AGED')).toBeNull()
    expect(await get(t, 'BUSY')).not.toBeNull()
    // Exactly at the limit: not yet.
    expect(await get(t, 'EDGE')).not.toBeNull()
  })

  it('works through more old rooms than one batch takes', async () => {
    const t = setup()
    // Times around the real clock's: convex-test runs the follow-up batches on it, not the faked one.
    const old = Date.now() - ROOM_TTL_MS - 1
    await t.run(async (ctx) => {
      for (let i = 0; i < CLEANUP_BATCH * 2 + 5; i++) await ctx.db.insert('gameRooms', { code: `X${i}`, ...newRoom(false), updatedAt: old })
    })
    await putRoom(t, 'KEEP')
    await t.mutation(internal.game.clearOldRooms, {})
    expect(await count(t)).toBe(CLEANUP_BATCH + 6)
    await t.finishAllScheduledFunctions(vi.runAllTimers)
    expect(await count(t)).toBe(1)
    expect(await get(t, 'KEEP')).not.toBeNull()
  })
})
