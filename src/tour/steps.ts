import type { Messages } from '../i18n/pl'
import { cardState, type CardState } from '../lib/cardGame'
import { formatSigned, sum } from '../lib/stats'
import type { TableControls } from '../Table'
import {
  CIA_CREATED,
  DE_GAULLE,
  DECOLONIZATION,
  endOfTurnTwo,
  ARAB_ISRAELI_WAR,
  ARAB_ISRAELI_WAR_ROLL,
  lastTurn,
  NUCLEAR_TEST_BAN,
  OLYMPIC_GAMES,
  SOCIALIST_GOVERNMENTS,
  TRUMAN_DOCTRINE,
} from './script'

/** What the pointing hand shows: a tap, a swipe, a short or a long hold, or a drag down. */
export type Gesture = 'tap' | 'swipe-left' | 'swipe-right' | 'hold' | 'hold-long' | 'drag-down'

export const SECTIONS = ['start', 'cards', 'roll', 'hands', 'end', 'online'] as const
export type Section = (typeof SECTIONS)[number]

export interface Step {
  /** Its text: `tour.steps.<id>`. */
  id: keyof Messages['tour']['steps']
  section: Section
  /** What the cutout shows; none dims the whole screen. A function picks it from what is on screen. */
  target?: string | (() => string)
  /** Where the hand points, when not at the target. */
  point?: string | (() => string)
  gesture?: Gesture
  /** The card the text names, as {{card}}. */
  card?: number
  /** Whether the step is done: none, and it only explains, with a Next button. */
  done?: (ctx: TableControls) => boolean
  /** Any other change to the game or the hand marks is a mistake, taken back at once. */
  guard?: boolean
  /** What it opened was closed some other way: back to the step before. */
  lost?: (ctx: TableControls) => boolean
  /** Sets up the step: a fast-forward. */
  enter?: (ctx: TableControls) => void
  /** More values its text needs. */
  vars?: (ctx: TableControls) => Record<string, string>
  /** What went wrong, when a guarded step is taken back and something more useful than "try again" can be said. */
  hint?: (ctx: TableControls) => keyof Messages['tour']['hints'] | null
}

const $ = (selector: string) => document.querySelector(selector)
const exists = (selector: string) => $(selector) !== null
const is = (selector: string, attribute: string) => $(selector)?.getAttribute(attribute) === 'true'
const row = (id: number) => `[data-tour="list"] li[data-card="${id}"]`
const state = (ctx: TableControls, id: number): CardState => cardState(ctx.room.cards, id)
const expanded = (id: number) => is(`${row(id)} button[aria-expanded]`, 'aria-expanded')
const earlierShown = () => is('[data-tour="last-move"] h2 button', 'aria-expanded')
const sheetOpen = () => is('[data-tour="pressure-sheet"]', 'data-open')
const wheelValue = () => $('[data-tour="success"] [role="option"][aria-selected="true"]')?.getAttribute('data-value')
const pressureTab = () => {
  const tabs = [...document.querySelectorAll('[data-tour="pressure-sheet"] [role="tab"]')]
  return tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true') - Math.floor(tabs.length / 2)
}
const online = (ctx: TableControls) => ctx.room.sync?.mode === 'online' && !!ctx.room.sync.room && ctx.room.sync.live

export const STEPS: readonly Step[] = [
  // 1. Starting a game.
  { id: 'welcome', section: 'start' },
  { id: 'startNew', section: 'start', target: '[data-tour="game-action"]', gesture: 'tap', done: () => exists('[data-tour="new-offline"]') },
  {
    id: 'pickOffline',
    section: 'start',
    target: '[data-tour="new-offline"]',
    gesture: 'tap',
    done: (ctx) => !ctx.room.game.ended && ctx.room.sync?.mode !== 'online',
    lost: (ctx) => ctx.room.game.ended && !exists('[data-tour="new-offline"]'),
  },

  // 2. The Karty tab, turn 1.
  { id: 'turnDeck', section: 'cards', target: '[data-tour="turn"]' },
  { id: 'openSettings', section: 'cards', target: '[data-tour="settings"]', gesture: 'tap', done: () => is('[data-tour="settings"]', 'aria-pressed') },
  {
    id: 'closeSettings',
    section: 'cards',
    target: '[data-tour="turn"]',
    point: '[data-tour="settings"]',
    gesture: 'tap',
    done: () => !is('[data-tour="settings"]', 'aria-pressed'),
  },
  { id: 'counts', section: 'cards', target: '[data-tour="counts"]' },
  { id: 'tapCard', section: 'cards', target: row(DECOLONIZATION), gesture: 'tap', card: DECOLONIZATION, guard: true, done: () => expanded(DECOLONIZATION) },
  {
    id: 'discardCard',
    section: 'cards',
    target: row(DECOLONIZATION),
    point: `${row(DECOLONIZATION)} [data-tour="discard"]`,
    gesture: 'tap',
    guard: true,
    done: (ctx) => state(ctx, DECOLONIZATION) === 'discarded',
    lost: (ctx) => !expanded(DECOLONIZATION) && state(ctx, DECOLONIZATION) === 'available',
  },
  {
    id: 'swipeRemove',
    section: 'cards',
    target: row(TRUMAN_DOCTRINE),
    gesture: 'swipe-right',
    card: TRUMAN_DOCTRINE,
    guard: true,
    done: (ctx) => state(ctx, TRUMAN_DOCTRINE) === 'removed',
  },
  {
    id: 'swipeFour',
    section: 'cards',
    target: row(NUCLEAR_TEST_BAN),
    gesture: 'swipe-left',
    card: NUCLEAR_TEST_BAN,
    guard: true,
    done: () => exists('[data-tour="who-played"]'),
  },
  {
    id: 'whoPlayed',
    section: 'cards',
    target: '[data-tour="who-played"]',
    point: '[data-tour="who-ussr"]',
    gesture: 'tap',
    guard: true,
    done: (ctx) => state(ctx, NUCLEAR_TEST_BAN) === 'discarded' && ctx.room.game.fourOps.ussr === 1,
    lost: (ctx) => !exists('[data-tour="who-played"]') && state(ctx, NUCLEAR_TEST_BAN) === 'available',
  },
  {
    id: 'swipeMistake',
    section: 'cards',
    target: row(OLYMPIC_GAMES),
    gesture: 'swipe-left',
    card: OLYMPIC_GAMES,
    guard: true,
    done: (ctx) => state(ctx, OLYMPIC_GAMES) === 'discarded',
  },
  {
    id: 'undo',
    section: 'cards',
    target: '[data-tour="last-move"]',
    point: '[data-tour="undo"]',
    gesture: 'tap',
    guard: true,
    done: (ctx) => state(ctx, OLYMPIC_GAMES) === 'available',
  },
  {
    id: 'earlierClose',
    section: 'cards',
    target: '[data-tour="last-move"]',
    point: '[data-tour="last-move"] h2 button',
    gesture: 'tap',
    guard: true,
    done: () => !earlierShown(),
  },
  {
    id: 'earlierOpen',
    section: 'cards',
    target: '[data-tour="last-move"]',
    point: '[data-tour="last-move"] h2 button',
    gesture: 'tap',
    guard: true,
    done: earlierShown,
  },
  {
    id: 'footerPlayed',
    section: 'cards',
    target: '[data-tour="footer"]',
    point: '#pile-tab-played',
    gesture: 'tap',
    done: () => is('#pile-tab-played', 'aria-selected'),
  },
  {
    id: 'footerBack',
    section: 'cards',
    target: '[data-tour="footer"]',
    point: '#pile-tab-available',
    gesture: 'tap',
    done: () => is('#pile-tab-available', 'aria-selected'),
  },

  // 3. A card with a success roll, and the Dziennik.
  {
    id: 'arabIsraeliWar',
    section: 'roll',
    target: row(ARAB_ISRAELI_WAR),
    gesture: 'swipe-left',
    card: ARAB_ISRAELI_WAR,
    guard: true,
    done: (ctx) => state(ctx, ARAB_ISRAELI_WAR) === 'discarded',
  },
  { id: 'logTab', section: 'roll', target: '#view-tab-log', gesture: 'tap', card: ARAB_ISRAELI_WAR, done: (ctx) => ctx.tab === 'log' },
  {
    id: 'spin',
    section: 'roll',
    target: '[data-tour="success"]',
    point: '[data-tour="success"] [role="listbox"]',
    gesture: 'drag-down',
    card: ARAB_ISRAELI_WAR,
    guard: true,
    done: () => wheelValue() === String(ARAB_ISRAELI_WAR_ROLL),
  },
  {
    id: 'confirmRoll',
    section: 'roll',
    target: '[data-tour="success"]',
    point: '[data-tour="success-submit-ussr"]',
    gesture: 'tap',
    guard: true,
    done: (ctx) => ctx.room.game.rolls.success.ussr.at(-1) === ARAB_ISRAELI_WAR_ROLL && ctx.room.game.rolls.success.us.length === 0,
  },
  { id: 'rollSum', section: 'roll', target: '[data-tour="success"]' },
  { id: 'fourOps', section: 'roll', target: '[data-tour="four-ops"]', card: NUCLEAR_TEST_BAN },
  { id: 'openSheet', section: 'roll', target: '[data-tour="pressure-open"]', gesture: 'tap', done: sheetOpen },
  {
    id: 'sheetSwipe',
    section: 'roll',
    target: '[data-tour="pressure-sheet"]',
    point: '[data-tour="pressure-pages"]',
    gesture: 'swipe-left',
    done: () => pressureTab() > 0,
    lost: () => !sheetOpen(),
  },
  {
    id: 'sheetClose',
    section: 'roll',
    target: '[data-tour="pressure-sheet"]',
    point: '[data-tour="pressure-grip"]',
    gesture: 'drag-down',
    done: () => !sheetOpen(),
  },

  // 4. Turn 3: the reshuffle, and the cards in hands.
  {
    id: 'turnTwo',
    section: 'hands',
    target: '[data-tour="turn"]',
    enter: (ctx) => {
      ctx.room.replace(endOfTurnTwo(ctx.room.game))
      ctx.myHand.restore({ mine: [], theirs: [] })
      ctx.setTab('cards')
    },
  },
  {
    id: 'nextTurn',
    section: 'hands',
    target: '[data-tour="turn"]',
    point: '[data-tour="next-turn"]',
    gesture: 'tap',
    guard: true,
    done: (ctx) => ctx.room.cards.turn === 3,
  },
  { id: 'reshuffled', section: 'hands', target: '[data-tour="list"]' },
  { id: 'openHand', section: 'hands', target: '[data-tour="footer"]', point: '[data-tour="hand"]', gesture: 'tap', done: () => is('[data-tour="hand"]', 'aria-pressed') },
  {
    id: 'markTheirs',
    section: 'hands',
    // Shown, not done: its gold hand is already the mark a short hold would give it.
    target: row(DE_GAULLE),
    card: DE_GAULLE,
  },
  {
    id: 'markMine',
    section: 'hands',
    target: row(CIA_CREATED),
    gesture: 'hold-long',
    card: CIA_CREATED,
    guard: true,
    done: (ctx) => ctx.myHand.has(CIA_CREATED),
    hint: (ctx) => (ctx.myHand.theirs(CIA_CREATED) ? 'tooShort' : null),
  },
  {
    id: 'playCia',
    section: 'hands',
    target: row(CIA_CREATED),
    gesture: 'swipe-right',
    card: CIA_CREATED,
    guard: true,
    done: (ctx) => ctx.room.cards.pending === CIA_CREATED,
  },
  {
    id: 'tickReveal',
    section: 'hands',
    target: row(SOCIALIST_GOVERNMENTS),
    gesture: 'tap',
    card: SOCIALIST_GOVERNMENTS,
    guard: true,
    done: () => is(`${row(SOCIALIST_GOVERNMENTS)} [role="checkbox"]`, 'aria-checked'),
  },
  {
    id: 'revealOk',
    section: 'hands',
    target: '[data-tour="event-picker"]',
    point: '[data-tour="event-ok"]',
    gesture: 'tap',
    guard: true,
    done: (ctx) => ctx.room.cards.pending === null && ctx.room.cards.inHand.includes(SOCIALIST_GOVERNMENTS),
  },
  { id: 'revealed', section: 'hands', target: '[data-tour="list"]', card: SOCIALIST_GOVERNMENTS },

  // 5. The end of the game, and what the Dziennik's results are for.
  {
    id: 'lastTurn',
    section: 'end',
    target: '[data-tour="turn"]',
    enter: (ctx) => {
      ctx.room.replace(lastTurn({ game: ctx.room.game, cards: ctx.room.cards, moves: ctx.room.moves }))
      ctx.setTab('cards')
    },
  },
  { id: 'endGame', section: 'end', target: '[data-tour="game-action"]', gesture: 'tap', done: (ctx) => ctx.room.game.ended },
  {
    id: 'results',
    section: 'end',
    target: '[data-tour="success"]',
    vars: (ctx) => ({
      ussr: formatSigned(sum(ctx.room.game.rolls.success.ussr)),
      us: formatSigned(sum(ctx.room.game.rolls.success.us)),
    }),
  },
  { id: 'houseRule', section: 'end', target: '[data-tour="success"]' },

  // 6. Playing on two phones, against the mock server.
  { id: 'onlineNew', section: 'online', target: '[data-tour="game-action"]', gesture: 'tap', done: () => exists('[data-tour="new-online"]') },
  {
    id: 'onlinePick',
    section: 'online',
    target: '[data-tour="new-online"]',
    gesture: 'tap',
    done: online,
    lost: (ctx) => ctx.room.game.ended && !exists('[data-tour="new-online"]'),
  },
  { id: 'onlineDot', section: 'online', target: '[data-tour="sync"]' },
  { id: 'openPanel', section: 'online', target: '[data-tour="sync"]', gesture: 'tap', done: () => exists('[data-tour="sync-panel"]') },
  { id: 'panelCode', section: 'online', target: '[data-tour="sync-panel"]' },
  {
    // This phone plays the other one: out of the room, so the open panel turns into the way in, the code
    // already filled in. Closed, the panel is opened again from the people button.
    id: 'join',
    section: 'online',
    enter: (ctx) => ctx.room.sync?.leave(),
    target: () => (exists('[data-tour="sync-panel"]') ? '[data-tour="sync-panel"]' : '[data-tour="sync"]'),
    point: () => (exists('[data-tour="sync-panel"]') ? '[data-tour="sync-join"]' : '[data-tour="sync"]'),
    gesture: 'tap',
    done: online,
  },
  { id: 'finish', section: 'online' },
]
