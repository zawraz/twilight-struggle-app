/// <reference types="vite/client" />
import { convexTest } from 'convex-test'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { newRoom } from '../src/lib/room'
import { isRoomCode } from '../src/lib/roomCode'
import { api, internal } from './_generated/api'
import { ROOM_TTL_MS } from './game'
import schema from './schema'

const modules = import.meta.glob('./**/*.ts')
const setup = () => convexTest(schema, modules)
const nextTurn = { target: 'cards', action: { type: 'nextTurn' } } as const

afterEach(() => {
  vi.useRealTimers()
})

describe('rooms', () => {
  it('finds no room for an unknown or malformed code', async () => {
    const t = setup()
    expect(await t.query(api.game.get, { code: 'ABCD' })).toBeNull()
    expect(await t.query(api.game.get, { code: 'too long' })).toBeNull()
  })

  it('opens a room with a fresh game under a new four-sign code', async () => {
    const t = setup()
    const code = await t.mutation(api.game.create, { vanilla: false })
    expect(isRoomCode(code)).toBe(true)
    expect((await t.query(api.game.get, { code }))?.state).toEqual(newRoom(false))
    const vanilla = await t.mutation(api.game.create, { vanilla: true })
    expect(vanilla).not.toBe(code)
    expect((await t.query(api.game.get, { code: vanilla }))?.state).toEqual(newRoom(true))
  })

  it('keeps each room its own game', async () => {
    const t = setup()
    const a = await t.mutation(api.game.create, { vanilla: false })
    const b = await t.mutation(api.game.create, { vanilla: false })
    await t.mutation(api.game.dispatch, { code: a, action: nextTurn })
    expect((await t.query(api.game.get, { code: a }))?.state.cards.turn).toBe(2)
    expect((await t.query(api.game.get, { code: b }))?.state.cards.turn).toBe(1)
  })

  it('restarts a room with a fresh game under the same code', async () => {
    const t = setup()
    const code = await t.mutation(api.game.create, { vanilla: false })
    await t.mutation(api.game.dispatch, { code, action: nextTurn })
    await t.mutation(api.game.restart, { code, vanilla: true })
    expect((await t.query(api.game.get, { code }))?.state).toEqual(newRoom(true))
  })

  it('applies an action through the app reducer and marks when it changed', async () => {
    const t = setup()
    const code = await t.mutation(api.game.create, { vanilla: false })
    const before = (await t.query(api.game.get, { code }))!.updatedAt
    await new Promise((resolve) => setTimeout(resolve, 2))
    await t.mutation(api.game.dispatch, { code, action: nextTurn })
    const after = (await t.query(api.game.get, { code }))!
    expect(after.state.cards.turn).toBe(2)
    expect(after.state.moves.at(-1)).toMatchObject({ type: 'turn', turn: 2 })
    expect(after.updatedAt).toBeGreaterThan(before)
  })

  it('refuses a change or a restart in a room that does not exist', async () => {
    const t = setup()
    await expect(t.mutation(api.game.dispatch, { code: 'ABCD', action: { target: 'undoLast' } })).rejects.toThrow('No such room')
    await expect(t.mutation(api.game.restart, { code: 'ABCD', vanilla: false })).rejects.toThrow('No such room')
  })

  it('refuses a malformed action before running it', async () => {
    const t = setup()
    const code = await t.mutation(api.game.create, { vanilla: false })
    await expect(
      t.mutation(api.game.dispatch, { code, action: { target: 'cards', action: { type: 'teleport' } } } as never),
    ).rejects.toThrow(/Validator/)
  })

  it('stores only games that match the schema', async () => {
    const t = setup()
    await expect(
      t.run((ctx) => ctx.db.insert('gameRooms', { code: 'ABCD', game: 1, cards: {}, moves: 'x', updatedAt: 0 } as never)),
    ).rejects.toThrow()
  })

  it('clears rooms left alone too long, and keeps the rest', async () => {
    vi.useFakeTimers()
    const t = setup()
    const old = await t.mutation(api.game.create, { vanilla: false })
    vi.advanceTimersByTime(ROOM_TTL_MS)
    const recent = await t.mutation(api.game.create, { vanilla: false })
    vi.advanceTimersByTime(1000)
    await t.mutation(internal.game.clearOldRooms, {})
    expect(await t.query(api.game.get, { code: old })).toBeNull()
    expect(await t.query(api.game.get, { code: recent })).not.toBeNull()
  })
})
