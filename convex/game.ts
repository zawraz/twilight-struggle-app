import { isRoomState, newRoom, roomReducer, startsNewGame, type RoomState } from '../src/lib/room'
import { isRoomCode, makeRoomCode } from '../src/lib/roomCode'
import { v } from 'convex/values'
import { internal } from './_generated/api'
import { internalMutation, mutation, query, type QueryCtx } from './_generated/server'
import { roomAction } from './validators'

/** Rooms with no change for this long are cleared. */
export const ROOM_TTL_MS = 30 * 24 * 60 * 60 * 1000
/** How many old rooms one cleanup run deletes before handing over to the next. */
export const CLEANUP_BATCH = 100
/** Tries at a free code before giving up: with ~2.3 million codes, only a full server misses. */
export const CODE_TRIES = 20

/** The room with this code, or null. */
const byCode = (ctx: QueryCtx, code: string) =>
  ctx.db
    .query('gameRooms')
    .withIndex('by_code', (q) => q.eq('code', code))
    .unique()

/** The room's game and when it last changed, or null when there is no room with that code. */
export const get = query({
  args: { code: v.string() },
  handler: async (ctx, { code }): Promise<{ state: RoomState; updatedAt: number } | null> => {
    if (!isRoomCode(code)) return null
    const doc = await byCode(ctx, code)
    return doc && { state: { game: doc.game, cards: doc.cards, moves: doc.moves }, updatedAt: doc.updatedAt }
  },
})

/** Opens a new room with a fresh game, built here: a phone never sends a whole game. Returns its code. */
export const create = mutation({
  args: { vanilla: v.boolean() },
  handler: async (ctx, { vanilla }): Promise<string> => {
    for (let i = 0; i < CODE_TRIES; i++) {
      const code = makeRoomCode()
      if (await byCode(ctx, code)) continue
      await ctx.db.insert('gameRooms', { code, ...newRoom(vanilla), updatedAt: Date.now() })
      return code
    }
    throw new Error('No free room code')
  },
})

/**
 * Applies one action to a room's game. Actions run one at a time, so taps on two phones never clash.
 * A room holds one game from start to end: nothing starts or replaces it, and nothing changes it once ended.
 */
export const dispatch = mutation({
  args: { code: v.string(), action: roomAction },
  handler: async (ctx, { code, action }) => {
    const doc = await byCode(ctx, code)
    if (!doc) throw new Error('No such room')
    // A new game online is a new room; a phone never sends a whole game.
    if (startsNewGame(action)) throw new Error('Invalid action')
    if (doc.game.ended) throw new Error('Game has ended')
    const state: RoomState = { game: doc.game, cards: doc.cards, moves: doc.moves }
    let next: RoomState
    try {
      next = roomReducer(state, action)
    } catch {
      throw new Error('Invalid action')
    }
    // The validators check shapes; the app's own check also knows the cards, the turns and the rolls.
    if (!isRoomState(next)) throw new Error('Invalid action')
    // Nothing changed (an undo with nothing to take back…): the room's last change stays as it was.
    if (next === state) return
    await ctx.db.patch('gameRooms', doc._id, { game: next.game, cards: next.cards, moves: next.moves, updatedAt: Date.now() })
  },
})

/** Deletes rooms left alone for ROOM_TTL_MS, a batch at a time. */
export const clearOldRooms = internalMutation({
  args: {},
  handler: async (ctx) => {
    const old = await ctx.db
      .query('gameRooms')
      .withIndex('by_updatedAt', (q) => q.lt('updatedAt', Date.now() - ROOM_TTL_MS))
      .take(CLEANUP_BATCH)
    for (const doc of old) await ctx.db.delete('gameRooms', doc._id)
    if (old.length === CLEANUP_BATCH) await ctx.scheduler.runAfter(0, internal.game.clearOldRooms, {})
  },
})
