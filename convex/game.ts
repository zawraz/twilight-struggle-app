import { isRoomState, newRoom, roomReducer, type RoomState } from '../src/lib/room'
import { v } from 'convex/values'
import { mutation, query, type QueryCtx } from './_generated/server'
import { roomAction } from './validators'

/** The one online game's document, or null before anyone has started one. */
const current = (ctx: QueryCtx) => ctx.db.query('games').unique()

/** The online game and when it last changed, or null when there is none. */
export const get = query({
  args: {},
  handler: async (ctx): Promise<{ state: RoomState; updatedAt: number } | null> => {
    const doc = await current(ctx)
    return doc && { state: { game: doc.game, cards: doc.cards, moves: doc.moves }, updatedAt: doc.updatedAt }
  },
})

/** Replaces the online game with a fresh one, built here: a phone never sends a whole game. */
export const start = mutation({
  // Without the promo cards when vanilla; a phone from before the choice sends nothing and gets them.
  args: { vanilla: v.optional(v.boolean()) },
  handler: async (ctx, { vanilla }) => {
    const fresh = { ...newRoom(vanilla ?? false), updatedAt: Date.now() }
    const doc = await current(ctx)
    if (doc) await ctx.db.replace('games', doc._id, fresh)
    else await ctx.db.insert('games', fresh)
  },
})

/** Applies one action to the online game. Actions run one at a time, so taps on two phones never clash. */
export const dispatch = mutation({
  args: { action: roomAction },
  handler: async (ctx, { action }) => {
    const doc = await current(ctx)
    if (!doc) throw new Error('No online game')
    let next: RoomState
    try {
      next = roomReducer({ game: doc.game, cards: doc.cards, moves: doc.moves }, action)
    } catch {
      throw new Error('Invalid action')
    }
    // The validators check shapes; the app's own check also knows the cards and the turns.
    if (!isRoomState(next)) throw new Error('Invalid action')
    await ctx.db.patch('games', doc._id, { game: next.game, cards: next.cards, moves: next.moves, updatedAt: Date.now() })
  },
})
