import { defineSchema, defineTable } from 'convex/server'
import { v } from 'convex/values'
import { cardsState, gameState, moves } from './validators'

export default defineSchema({
  // One online game per room, found by its four-sign code; rooms left alone for long are cleared.
  gameRooms: defineTable({ code: v.string(), game: gameState, cards: cardsState, moves, updatedAt: v.number() })
    .index('by_code', ['code'])
    .index('by_updatedAt', ['updatedAt']),
})
