import { describe, expect, it } from 'vitest'
import { availableIds, cardState, cardsReducer, discardedIds, isInHand, pickableIds } from '../lib/cardGame'
import { newGame } from '../lib/game'
import { roomReducer } from '../lib/room'
import { CIA_CREATED, DE_GAULLE, endOfTurnTwo, lastTurn, SOCIALIST_GOVERNMENTS } from './script'
import { STEPS } from './steps'

describe('the tour’s fast-forwards', () => {
  const turnTwo = endOfTurnTwo(newGame())

  it('ends turn 2 as a game usually does: 10 Early War cards left, 8 of them in the deck', () => {
    expect(turnTwo.cards.turn).toBe(2)
    expect(availableIds(turnTwo.cards)).toHaveLength(10)
    expect(turnTwo.cards.deck).toBe(8)
    expect(discardedIds(turnTwo.cards)).toHaveLength(14)
    // Nuclear Test Ban and Red Scare/Purge for the USSR, Marshall Plan for the US.
    expect(turnTwo.game.fourOps).toEqual({ ussr: 2, us: 1 })
    for (const id of [CIA_CREATED, DE_GAULLE]) expect(cardState(turnTwo.cards, id)).toBe('available')
  })

  it('reshuffles entering turn 3, marking the 10 cards left as in hand', () => {
    const three = roomReducer(turnTwo, { target: 'cards', action: { type: 'nextTurn' } })
    expect(three.cards.turn).toBe(3)
    expect(three.cards.inHand).toHaveLength(10)
    expect(isInHand(three.cards, CIA_CREATED)).toBe(true)
    expect(three.cards.deck).toBe(8)
    // CIA Created's revealed hand offers the reshuffled cards: Socialist Governments among them.
    const cia = cardsReducer(three.cards, { type: 'setCardState', id: CIA_CREATED, state: 'removed' })
    expect(cia.pending).toBe(CIA_CREATED)
    expect(pickableIds(cia)).toContain(SOCIALIST_GOVERNMENTS)
  })

  it('goes on to turn 10 with every roll logged, keeping the rolls made so far', () => {
    const played = { ...turnTwo, game: { ...turnTwo.game, rolls: { ...turnTwo.game.rolls, success: { ussr: [3], us: [] } } } }
    const end = lastTurn(played)
    expect(end.cards.turn).toBe(10)
    expect(end.game.rolls.success.ussr[0]).toBe(3)
    expect(end.game.rolls.success.us.length).toBeGreaterThan(0)
    expect(end.game.ended).toBe(false)
  })
})

describe('the tour’s steps', () => {
  it('each has its own name', () => {
    expect(new Set(STEPS.map((step) => step.id)).size).toBe(STEPS.length)
  })

  it('end on one that only explains, to finish on', () => {
    expect(STEPS.at(-1)?.done).toBeUndefined()
  })
})
