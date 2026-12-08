import { CIA_CREATED, type CardState } from '../lib/cardGame'
import type { GameState } from '../lib/game'
import type { PlayerId } from '../lib/players'
import { newRoom, roomReducer, type RoomState } from '../lib/room'

// The tour's game, played as the US: the cards it names, and the states it fast-forwards to. Built
// with the app's own reducers, so every count and deck number on screen is one a real game would show.

export const DECOLONIZATION = 30
export const TRUMAN_DOCTRINE = 19
export const NUCLEAR_TEST_BAN = 34
export const OLYMPIC_GAMES = 20
export const ARAB_ISRAELI_WAR = 13
export const DE_GAULLE = 17
export const SOCIALIST_GOVERNMENTS = 7
export { CIA_CREATED }

/** Arab-Israeli War succeeds on 4–6, less 1 as the US controls Israel: so on 5–6. The USSR rolls a 6: four faces would have failed. */
export const ARAB_ISRAELI_WAR_ROLL = 4

type Play = [id: number, state: CardState, by?: PlayerId]
const D = 'discarded'
const R = 'removed'

/**
 * A turn of the Early War plays 14 cards: two headlines and six action rounds a side, each player
 * keeping the eighth card dealt. Events with an asterisk are removed, the rest discarded.
 * Turn 1 opens with the moves the tour has the player make.
 */
const TURN_1: Play[] = [
  [DECOLONIZATION, D],
  [TRUMAN_DOCTRINE, R],
  [NUCLEAR_TEST_BAN, D, 'ussr'],
  [OLYMPIC_GAMES, D],
  [ARAB_ISRAELI_WAR, D],
  [3, D],
  [12, R],
  [15, R],
  [18, R],
  [9, R],
  [2, D],
  [8, R],
  [104, D],
  [105, D],
]
const TURN_2: Play[] = [
  [22, R],
  [35, R],
  [103, D],
  [33, R],
  [28, R],
  [29, D],
  [14, R],
  [SOCIALIST_GOVERNMENTS, D],
  [31, D, 'ussr'],
  [23, R, 'us'],
  [5, D],
  [10, R],
  [11, R],
  [24, D],
]

const play = (state: RoomState, plays: readonly Play[]) =>
  plays.reduce((s, [id, cardState, by]) => roomReducer(s, { target: 'play', id, state: cardState, by: by ?? null }), state)
const nextTurn = (state: RoomState) => roomReducer(state, { target: 'cards', action: { type: 'nextTurn' } })

/**
 * The end of turn 2, in a game without the promo cards: 28 of the 38 Early War cards played, leaving
 * 10 (8 in the deck, 1 in each hand), so entering turn 3 reshuffles. The rolls are the tour's own so far.
 */
export function endOfTurnTwo(game: GameState): RoomState {
  const played = play(nextTurn(play(newRoom(true), TURN_1)), TURN_2)
  return { ...played, game: { ...game, fourOps: played.game.fourOps } }
}

const LATER_SUCCESS: Record<PlayerId, number[]> = { ussr: [2, -1, 1, -4, 3, 2, -2], us: [-3, 1, -5, 2, -1, 2, -2] }
const DICE: Record<PlayerId, number[]> = { ussr: [4, 5, 3, 6, 2, 5, 4], us: [2, 3, 4, 1, 3, 5, 2] }

/** Turn 10, every roll of the game logged: what the tour ends. */
export function lastTurn(state: RoomState): RoomState {
  let s = state
  while (s.cards.turn < 10) s = nextTurn(s)
  const success = state.game.rolls.success
  return {
    ...s,
    game: {
      ...s.game,
      fourOps: { ussr: 5, us: 4 },
      rolls: {
        success: { ussr: [...success.ussr, ...LATER_SUCCESS.ussr], us: [...success.us, ...LATER_SUCCESS.us] },
        dice: DICE,
      },
    },
  }
}
