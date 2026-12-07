import { CARDS, isPromo, phaseStarted, type Card } from './cards'

/**
 * Available: in the draw deck or in either hand — the app can't tell which. In play: an event that
 * stays on the table after it is played, out of the deck and the discard pile until it is discarded.
 */
export type CardState = 'available' | 'in_play' | 'discarded' | 'removed'
/** The states the counts and the filters show; only Shuttle Diplomacy is ever in play. */
export const CARD_STATES: readonly CardState[] = ['available', 'discarded', 'removed']

export const FIRST_TURN = 1
export const LAST_TURN = 10

/** Both hands together, as dealt at the start of a turn. */
export const handSize = (turn: number): number => (turn <= 3 ? 16 : 18)

export const SALT = 43
export const ASK_NOT = 77
export const TEHRAN = 108
export const SHUTTLE_DIPLOMACY = 73
export const CIA_CREATED = 26
export const LONE_GUNMAN = 62
export const ALDRICH_AMES = 98
/** Played as an event, the card stays in play rather than going to the discard pile. */
export const staysInPlay = (id: number): boolean => id === SHUTTLE_DIPLOMACY
/** Events that show one player the other's hand: its picker marks the cards seen there as in hand. */
export type RevealCard = typeof CIA_CREATED | typeof LONE_GUNMAN | typeof ALDRICH_AMES
const REVEAL_CARDS: readonly number[] = [CIA_CREATED, LONE_GUNMAN, ALDRICH_AMES]
export const isReveal = (id: number | null): id is RevealCard => id !== null && REVEAL_CARDS.includes(id)
/** Cards whose event the app follows up with a picker. */
export type EventCard = typeof SALT | typeof ASK_NOT | typeof TEHRAN | RevealCard
export const EVENT_CARDS: readonly number[] = [SALT, ASK_NOT, TEHRAN, ...REVEAL_CARDS]
/** How many cards each event's picker takes at most; a revealed hand holds 9 at most. */
export const EVENT_PICKS: Record<EventCard, number> = {
  [SALT]: 1,
  [ASK_NOT]: 8,
  [TEHRAN]: 5,
  [CIA_CREATED]: 9,
  [LONE_GUNMAN]: 9,
  [ALDRICH_AMES]: 9,
}
/** Tehran draws 5: a deck this small is reshuffled first. */
const TEHRAN_DRAW = 5

/** What entering a turn did, so going back can take it back. */
export interface TurnEntry {
  /** The cards its reshuffle brought back. */
  returned: number[]
  /** The cards its reshuffle marked in hand. */
  marked: number[]
  /** The deck when the turn before was left; null in games saved before the deck was tracked. */
  deck: number | null
}

export interface CardsState {
  turn: number
  /** Only cards that aren't available; a missing id is available. */
  states: Record<number, Exclude<CardState, 'available'>>
  /** Available cards a reshuffle showed must be in one hand or the other. */
  inHand: number[]
  /** Cards in the draw deck. */
  deck: number
  /** An event card just played, waiting for its picker. */
  pending: EventCard | null
  /** What the waiting event's reshuffle brought back, for its toast. */
  eventReturned: number[]
  /** What entering each turn after the first did, oldest first (`history[t - 2]` is turn t). */
  history: TurnEntry[]
  /**
   * Played without the promo cards (Baghdad Pact, Martial Law): they never enter the deck. Missing
   * in games from before the choice, which were played with them.
   */
  vanilla?: boolean
}

export type CardsAction =
  | { type: 'setCardState'; id: number; state: CardState }
  | { type: 'nextTurn' }
  | { type: 'previousTurn' }
  /** Closes the waiting event's picker with what it picked. */
  | { type: 'resolveEvent'; picked: number[] }
  /** Puts a whole earlier state back: how an event is taken back. */
  | { type: 'restore'; state: CardsState }
  /** `vanilla` leaves the promo cards out; without it they are in. */
  | { type: 'newGame'; vanilla?: boolean }

export function newCards(vanilla = false): CardsState {
  const deck = cardsInPlay(FIRST_TURN, vanilla).length - handSize(FIRST_TURN)
  return { turn: FIRST_TURN, states: {}, inHand: [], deck, pending: null, eventReturned: [], history: [], vanilla }
}

export const cardState = (state: CardsState, id: number): CardState => state.states[id] ?? 'available'
export const isInHand = (state: CardsState, id: number): boolean => state.inHand.includes(id)

/** Whether the card is in this game at all: a vanilla game has no promo cards. */
const inGame = (vanilla: boolean | undefined, id: number): boolean => !(vanilla && isPromo(id))

/** The cards whose phase has started by this turn, in checklist order; without the promo cards in a vanilla game. */
export const cardsInPlay = (turn: number, vanilla = false): readonly Card[] =>
  CARDS.filter((card) => phaseStarted(card.phase, turn) && inGame(vanilla, card.id))

const idsIn = (state: CardsState, wanted: CardState): number[] =>
  cardsInPlay(state.turn, state.vanilla)
    .filter((card) => cardState(state, card.id) === wanted)
    .map((card) => card.id)

/** The cards a reshuffle would bring back now. */
export const discardedIds = (state: CardsState): number[] => idsIn(state, 'discarded')
export const availableIds = (state: CardsState): number[] => idsIn(state, 'available')

/** The deck a turn starts with: what's available once both hands are dealt. */
const dealtDeck = (state: CardsState): number => Math.max(0, availableIds(state).length - handSize(state.turn))

/** Whether entering the next turn finds a deck that can't cover the deal. */
export function entersWithReshuffle(state: CardsState): boolean {
  if (state.turn >= LAST_TURN) return false
  const entered = { ...state, turn: state.turn + 1 }
  return availableIds(entered).length <= handSize(entered.turn)
}

/**
 * Cards that leave the hands — discarded or removed — lose their in-hand mark, and the turn that
 * gave it forgets it: a mark given again later isn't that turn's to take back.
 */
function withStates(state: CardsState, ids: readonly number[], next: CardState): CardsState {
  const states = { ...state.states }
  for (const id of ids) {
    if (next === 'available') delete states[id]
    else states[id] = next
  }
  if (next === 'available') return { ...state, states }
  const kept = (id: number) => !ids.includes(id)
  return {
    ...state,
    states,
    inHand: state.inHand.filter(kept),
    history: state.history.map((entry) => ({ ...entry, marked: entry.marked.filter(kept) })),
  }
}

/** Back to the discard pile — but only cards still available, so a change made since wins. */
function unshuffle(state: CardsState, ids: readonly number[]): CardsState {
  return withStates(
    state,
    ids.filter((id) => cardState(state, id) === 'available'),
    'discarded',
  )
}

const isPermanent = (id: number) => CARDS.find((card) => card.id === id)?.isPermanent ?? false
const valueOf = (id: number) => CARDS.find((card) => card.id === id)?.value ?? 0

/**
 * What the waiting event's picker may tick: Tehran's discards come from the deck, so not cards
 * known to be in hand; Ask Not discards from the US hand; SALT takes a non-scoring discard; a
 * revealed hand shows available cards, less those already known to be in hand.
 */
export function pickableIds(state: CardsState): number[] {
  if (isReveal(state.pending)) return availableIds(state).filter((id) => !isInHand(state, id))
  switch (state.pending) {
    case TEHRAN:
      return availableIds(state).filter((id) => !isInHand(state, id))
    case ASK_NOT:
      return availableIds(state)
    case SALT:
      return discardedIds(state).filter((id) => valueOf(id) > 0)
    case null:
      return []
  }
}

/** The discard pile goes back into the deck. */
function reshuffle(state: CardsState): CardsState {
  const returned = discardedIds(state)
  return { ...withStates(state, returned, 'available'), deck: state.deck + returned.length }
}

/** An event card has just been played: Tehran reshuffles a deck too small for its draw. */
function playEvent(state: CardsState, id: EventCard): CardsState {
  const played = { ...withStates(state, [id], 'removed'), pending: id }
  if (id !== TEHRAN || played.deck > TEHRAN_DRAW) return played
  return { ...reshuffle(played), eventReturned: discardedIds(played) }
}

function resolveEvent(state: CardsState, picked: readonly number[]): CardsState {
  const allowed = pickableIds(state)
  const picks = picked.filter((id) => allowed.includes(id)).slice(0, EVENT_PICKS[state.pending!])
  const done = { ...state, pending: null, eventReturned: [] }
  switch (state.pending) {
    case TEHRAN: {
      const after = withStates(done, picks, 'discarded')
      return { ...after, deck: Math.max(0, after.deck - picks.length) }
    }
    case ASK_NOT: {
      const after = withStates(done, picks, 'discarded')
      if (after.deck >= picks.length) return { ...after, deck: after.deck - picks.length }
      // The old deck and the other hand were already in hands; the reshuffled cards weren't.
      const marked = availableIds(after).filter((id) => !isInHand(after, id))
      const shuffled = reshuffle({ ...after, inHand: [...after.inHand, ...marked] })
      return { ...shuffled, deck: Math.max(0, shuffled.deck - picks.length) }
    }
    case SALT: {
      const after = withStates(done, picks, 'available')
      return { ...after, inHand: [...after.inHand, ...picks] }
    }
  }
  // A revealed hand: what was seen there is in hand.
  return { ...done, inHand: [...done.inHand, ...picks] }
}

export function cardsReducer(state: CardsState, action: CardsAction): CardsState {
  // A played event is finished before anything else moves.
  if (state.pending !== null && action.type !== 'resolveEvent' && action.type !== 'restore' && action.type !== 'newGame') {
    return state
  }
  switch (action.type) {
    case 'setCardState':
      // A card left out of this game can't be played.
      if (!inGame(state.vanilla, action.id)) return state
      // Only cards with an asterisk leave the game.
      if (action.state === 'removed' && !isPermanent(action.id)) return state
      if (action.state === 'in_play' && !staysInPlay(action.id)) return state
      if (action.state === 'removed' && EVENT_CARDS.includes(action.id) && cardState(state, action.id) !== 'removed') {
        return playEvent(state, action.id as EventCard)
      }
      return withStates(state, [action.id], action.state)
    case 'nextTurn': {
      if (state.turn >= LAST_TURN) return state
      const entered = { ...state, turn: state.turn + 1 }
      const reshuffles = entersWithReshuffle(state)
      const returned = reshuffles ? discardedIds(entered) : []
      // Everything available before the reshuffle gets dealt out before the new deck is touched.
      const marked = reshuffles ? availableIds(entered).filter((id) => !isInHand(state, id)) : []
      const after = withStates(entered, returned, 'available')
      return {
        ...after,
        inHand: [...after.inHand, ...marked],
        deck: dealtDeck(after),
        history: [...state.history, { returned, marked, deck: state.deck }],
      }
    }
    case 'previousTurn': {
      if (state.turn <= FIRST_TURN) return state
      const entry = state.history.at(-1)!
      const back = unshuffle({ ...state, turn: state.turn - 1 }, entry.returned)
      const left = { ...back, inHand: back.inHand.filter((id) => !entry.marked.includes(id)), history: state.history.slice(0, -1) }
      return { ...left, deck: entry.deck ?? dealtDeck(left) }
    }
    case 'resolveEvent':
      return state.pending === null ? state : resolveEvent(state, action.picked)
    case 'restore':
      return action.state
    case 'newGame':
      return newCards(action.vanilla ?? false)
  }
}

// ---- Persistence -----------------------------------------------------------

export const CARDS_STORAGE_KEY = 'ts-companion:cards:v1'

const KNOWN_IDS = new Set(CARDS.map((card) => card.id))
const isTurn = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= FIRST_TURN && (v as number) <= LAST_TURN
const isIdList = (v: unknown): v is number[] => Array.isArray(v) && v.every((id) => KNOWN_IDS.has(id))

const isStates = (v: unknown): v is CardsState['states'] =>
  typeof v === 'object' &&
  v !== null &&
  Object.entries(v).every(([id, state]) => KNOWN_IDS.has(Number(id)) && (state === 'discarded' || state === 'removed' || state === 'in_play'))
const isTurnEntry = (v: unknown): v is TurnEntry => {
  if (typeof v !== 'object' || v === null) return false
  const e = v as Record<string, unknown>
  return isIdList(e.returned) && isIdList(e.marked) && (e.deck === null || isCount(e.deck))
}
const isCount = (v: unknown): v is number => Number.isInteger(v) && (v as number) >= 0

export function isCardsState(value: unknown): value is CardsState {
  if (typeof value !== 'object' || value === null) return false
  const s = value as Record<string, unknown>
  return (
    isTurn(s.turn) &&
    isStates(s.states) &&
    isIdList(s.inHand) &&
    isCount(s.deck) &&
    (s.pending === null || EVENT_CARDS.includes(s.pending as number)) &&
    isIdList(s.eventReturned) &&
    (s.vanilla === undefined || typeof s.vanilla === 'boolean') &&
    Array.isArray(s.history) &&
    s.history.length === s.turn - 1 &&
    s.history.every(isTurnEntry)
  )
}

/** A game saved before the deck was tracked: history held only what each reshuffle brought back. */
function fromLegacy(value: unknown): CardsState | null {
  if (typeof value !== 'object' || value === null) return null
  const s = value as Record<string, unknown>
  if (!isTurn(s.turn) || !isStates(s.states) || !Array.isArray(s.history)) return null
  if (s.history.length !== s.turn - 1 || !s.history.every(isIdList)) return null
  const state: CardsState = {
    turn: s.turn,
    states: s.states,
    inHand: [],
    deck: 0,
    pending: null,
    eventReturned: [],
    history: s.history.map((returned) => ({ returned, marked: [], deck: null })),
  }
  return { ...state, deck: dealtDeck(state) }
}

/** The saved cards, or a fresh deck when nothing usable is stored or storage is unavailable. */
export function loadCards(storage: Storage | undefined = globalThis.localStorage): CardsState {
  try {
    const raw = storage?.getItem(CARDS_STORAGE_KEY)
    if (raw) {
      const stored: unknown = JSON.parse(raw)
      // Saves from before events remembered their reshuffle.
      const parsed = typeof stored === 'object' && stored !== null && 'deck' in stored ? { eventReturned: [], ...stored } : stored
      if (isCardsState(parsed)) return parsed
      const legacy = fromLegacy(parsed)
      if (legacy) return legacy
    }
  } catch {
    // Private mode, blocked storage or a corrupt entry: start fresh.
  }
  return newCards()
}

export function saveCards(state: CardsState, storage: Storage | undefined = globalThis.localStorage): void {
  try {
    storage?.setItem(CARDS_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Storage full or unavailable: keep playing in memory.
  }
}
