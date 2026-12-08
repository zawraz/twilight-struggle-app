import { act, fireEvent, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { LONG_PRESS_MS, MINE_PRESS_MS, SWIPE_COMMIT_PX } from './components/CardRow'
import { TAP_LOCK_MS } from './lib/useCooldown'
import { t } from './test/t'
import { CARDS_STORAGE_KEY, cardsInPlay, type CardsState } from './lib/cardGame'
import { CARDS } from './lib/cards'
import { at, discarded } from './test/cardStates'
import { MY_HAND_KEY, THEIR_HAND_KEY } from './lib/useMyHand'
import { TOAST_MS } from './lib/useToast'

type User = ReturnType<typeof userEvent.setup>

const list = () => screen.getByRole('list', { name: t('cards.list') })
const rows = () => within(list()).getAllByRole('listitem')
const row = (name: string) => rows().find((li) => within(li).queryByText(name, { exact: true }))!
const rowButton = (name: string) => within(row(name)).getAllByRole('button')[0]
const turn = () => screen.getByRole('status', { name: /^Tura \d+ z 10$/ })
const counts = (state: string) => screen.getByLabelText(new RegExp(`^${state}:`))
/** The header's last action, by what it says. */
const lastAction = (text: string) => screen.getByRole('status', { name: text })
const undoLast = () => screen.getByRole('button', { name: /^Cofnij: / })

const early = cardsInPlay(1).map((c) => c.id)
const nameOf = (id: number) => CARDS.find((c) => c.id === id)!.names.pl
const idOf = (name: string) => CARDS.find((c) => c.names.pl === name)!.id
const inHandIcon = (name: string) => within(row(name)).queryByRole('img', { name: t('cards.inHand') })
const myHandIcon = (name: string) => within(row(name)).queryByRole('img', { name: t('cards.myHand') })
const theirHandIcon = (name: string) => within(row(name)).queryByRole('img', { name: t('cards.theirHand') })

/** Opens the Karty tab as it first shows, on a saved game when given one. */
async function open(saved?: CardsState) {
  if (saved) localStorage.setItem(CARDS_STORAGE_KEY, JSON.stringify(saved))
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<App />)
  await user.click(screen.getByRole('tab', { name: 'Karty' }))
  return user
}

/** Puts the whole list together on one screen, which most of these are about. */
async function oneScreen(user: User) {
  await openFilters(user)
  await user.click(screen.getByRole('button', { name: t('cards.singleScreen') }))
  await openFilters(user)
}

/** Opens the Karty tab on one screen, on a saved game when given one. */
async function setup(saved?: CardsState) {
  const user = await open(saved)
  await oneScreen(user)
  return user
}

/** New Game, then Start in its dialog, ticking the promo cards unless asked for a vanilla game. */
async function startNewGame(user: User, deck: 'promo' | 'vanilla' = 'promo') {
  await user.click(screen.getByRole('button', { name: t('newGame') }))
  const dialog = screen.getByRole('dialog', { name: t('newGameDialog.title') })
  const promo = within(dialog).getByRole<HTMLInputElement>('checkbox', { name: t('newGameDialog.promo') })
  if (promo.checked !== (deck === 'promo')) await user.click(promo)
  await user.click(within(dialog).getByRole('button', { name: t('newGameDialog.start') }))
}

async function nextTurns(user: User, times: number) {
  for (let i = 0; i < times; i++) {
    await user.click(screen.getByRole('button', { name: t('cards.nextTurn') }))
    // Right after a new turn the button rests for a moment; wait that out.
    act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
  }
}

const openFilters = (user: User) => user.click(screen.getByRole('button', { name: t('cards.filters') }))

async function discard(user: User, name: string) {
  await user.click(rowButton(name))
  await user.click(screen.getByRole('button', { name: t('cards.discard', { name }) }))
}

function swipe(name: string, dx: number) {
  // Held on to: the swipe may move the card off the screen.
  const button = rowButton(name)
  const surface = button.parentElement!
  fireEvent.pointerDown(surface, { pointerId: 1, button: 0, clientX: 200, clientY: 10 })
  fireEvent.pointerMove(surface, { pointerId: 1, clientX: 200 + dx / 2, clientY: 10 })
  fireEvent.pointerMove(surface, { pointerId: 1, clientX: 200 + dx, clientY: 10 })
  fireEvent.pointerUp(surface, { pointerId: 1, clientX: 200 + dx, clientY: 10 })
  fireEvent.click(button)
}

/** Presses a row for `ms` and lets go where it started. */
function hold(name: string, ms: number) {
  const surface = rowButton(name).parentElement!
  fireEvent.pointerDown(surface, { pointerId: 1, button: 0, clientX: 100, clientY: 10 })
  act(() => vi.advanceTimersByTime(ms))
  fireEvent.pointerUp(surface, { pointerId: 1, clientX: 100, clientY: 10 })
  fireEvent.click(rowButton(name))
}

const longPress = (name: string) => hold(name, LONG_PRESS_MS)
/** The shorter hold: the card is in the other player's hand. */
const markTheirs = (name: string) => hold(name, LONG_PRESS_MS)
/** Held on past the first buzz: the card is in this player's hand. */
const markMine = (name: string) => hold(name, MINE_PRESS_MS)

const stateOf = (name: string) => row(name).getAttribute('data-state')

afterEach(() => {
  vi.useRealTimers()
})

describe('Karty: once the game has ended', () => {
  it('moves no card and no turn, and offers no undo, until a new game', async () => {
    const user = await setup()
    await discard(user, 'Blokada')
    await user.click(screen.getByRole('button', { name: t('end') }))
    await user.click(screen.getByRole('button', { name: t('end') }))
    await user.click(screen.getByRole('tab', { name: t('tabs.cards') }))

    expect(screen.getByRole('button', { name: t('cards.nextTurn') })).toBeDisabled()
    expect(screen.queryByRole('button', { name: /^Cofnij: / })).not.toBeInTheDocument()
    await user.click(rowButton('NATO'))
    expect(screen.queryByRole('button', { name: t('cards.discard', { name: 'NATO' }) })).not.toBeInTheDocument()
    swipe('Nasser', -SWIPE_COMMIT_PX - 10)
    expect(stateOf('Nasser')).toBe('available')
    longPress('Blokada')
    expect(screen.queryByRole('button', { name: t('cards.restore', { name: 'Blokada' }) })).not.toBeInTheDocument()
    expect(stateOf('Blokada')).toBe('discarded')
    markTheirs('Nasser')
    expect(theirHandIcon('Nasser')).not.toBeInTheDocument()

    await startNewGame(user)
    await user.click(screen.getByRole('button', { name: t('cards.nextTurn') }))
    expect(turn()).toHaveTextContent('2')
  })
})

describe('Karty: promo cards or vanilla', () => {
  it('asks at New Game, and a vanilla game leaves Baghdad Pact and Martial Law out of the deck', async () => {
    const user = await setup()
    expect(row('Pakt Bagdadzki')).toBeDefined()
    await user.click(screen.getByRole('button', { name: t('end') }))
    await user.click(screen.getByRole('button', { name: t('end') }))
    await startNewGame(user, 'vanilla')
    expect(rows()).toHaveLength(38)
    expect(row('Pakt Bagdadzki')).toBeUndefined()
    await nextTurns(user, 7)
    expect(row('Stan Wojenny')).toBeUndefined()
    expect(rows()).toHaveLength(109)
  })

  it('asks only for the promo cards on a phone without sync, unticked, and Cancel keeps the game', async () => {
    const user = await setup()
    await user.click(screen.getByRole('button', { name: t('end') }))
    await user.click(screen.getByRole('button', { name: t('end') }))
    await user.click(screen.getByRole('button', { name: t('newGame') }))
    const dialog = screen.getByRole('dialog', { name: t('newGameDialog.title') })
    expect(within(dialog).queryByRole('button', { name: /^Offline/ })).not.toBeInTheDocument()
    expect(within(dialog).getByRole('checkbox', { name: t('newGameDialog.promo') })).not.toBeChecked()
    await user.click(within(dialog).getByRole('button', { name: t('newGameDialog.cancel') }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: t('newGame') })).toBeInTheDocument()
  })
})

describe('Karty: turns', () => {
  it('starts on turn 1 with the 39 Early War cards by value and name', async () => {
    await setup()
    expect(turn()).toHaveTextContent('1')
    expect(rows()).toHaveLength(39)
    expect(rows()[0]).toHaveTextContent('Kulminacja napięć na Bliskim Wschodzie')
    expect(rows()[38]).toHaveTextContent('Zakaz prób jądrowych')
  })

  it('the next-turn button rests for a moment after a new turn, so a double tap skips nothing', async () => {
    const user = await setup()
    const next = () => screen.getByRole('button', { name: t('cards.nextTurn') })
    await user.click(next())
    expect(turn()).toHaveTextContent('2')
    expect(next()).toBeDisabled()
    await user.click(next())
    expect(turn()).toHaveTextContent('2')

    act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
    expect(next()).toBeEnabled()
  })

  it('brings in Mid War on turn 4 and Late War on turn 8', async () => {
    const user = await setup()
    await nextTurns(user, 3)
    expect(rows()).toHaveLength(87)
    // Sorted by value across phases, and alphabetically within a value, whatever the phase.
    const expected = [...cardsInPlay(4)].sort((a, b) => a.value - b.value || a.names.pl.localeCompare(b.names.pl, 'pl'))
    // One lookup of the rows: a role query walks the whole list, too slow to repeat for each card.
    const shown = rows()
    expected.forEach((card, i) => expect(shown[i]).toHaveTextContent(card.names.pl))
    expect(shown[0]).toHaveTextContent('Kulminacja napięć na Bliskim Wschodzie')
    expect(shown[7]).toHaveTextContent('Allende')
    await nextTurns(user, 4)
    expect(turn()).toHaveTextContent('8')
    expect(rows()).toHaveLength(111)
    await nextTurns(user, 5)
    expect(turn()).toHaveTextContent('10')
    expect(screen.getByRole('button', { name: t('cards.nextTurn') })).toBeDisabled()
  })

  it('shows the deck count and has no Przetasuj button', async () => {
    await setup()
    expect(screen.getByRole('status', { name: t('cards.deckCount', { count: 23 }) })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Przetasuj' })).not.toBeInTheDocument()
  })

  it('says the deck ran out when there is nothing to reshuffle', async () => {
    const removed = Object.fromEntries(early.slice(0, 23).map((id) => [id, 'removed' as const]))
    const user = await setup(at({ states: removed }))
    await nextTurns(user, 1)
    expect(screen.getByText(t('cards.deckRanOut'))).toBeInTheDocument()
    expect(screen.queryByText(t('cards.reshuffled', { count: 0 }))).not.toBeInTheDocument()
    expect(inHandIcon(nameOf(early[30]))).not.toBeNull()
  })

  it('reshuffles on a new turn only when the deck runs out, marking cards in hand', async () => {
    const user = await setup(at({ states: discarded(early.slice(0, 23)) }))
    const kept = nameOf(early[30])
    expect(inHandIcon(kept)).toBeNull()
    await nextTurns(user, 1)
    expect(screen.getByText(t('cards.reshuffled', { count: 23 }))).toBeInTheDocument()
    expect(stateOf(nameOf(early[0]))).toBe('available')
    expect(inHandIcon(kept)).not.toBeNull()
    expect(inHandIcon(nameOf(early[0]))).toBeNull()
    expect(screen.getByRole('status', { name: t('cards.deckCount', { count: 23 }) })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: t('undo') }))
    expect(turn()).toHaveTextContent('1')
    expect(stateOf(nameOf(early[0]))).toBe('discarded')
    expect(inHandIcon(kept)).toBeNull()
  })

  it('says nothing on a new turn the deck can cover', async () => {
    const user = await setup()
    await nextTurns(user, 1)
    expect(screen.queryByText(t('cards.reshuffled', { count: 0 }))).not.toBeInTheDocument()
    expect(screen.getByRole('status', { name: t('cards.deckCount', { count: 23 }) })).toBeInTheDocument()
  })
})

describe('Karty: changing a card', () => {
  it('a tap on an available card offers remove and discard', async () => {
    const user = await setup()
    await user.click(rowButton('Blokada'))
    expect(screen.getByRole('button', { name: t('cards.remove', { name: 'Blokada' }) })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: t('cards.discard', { name: 'Blokada' }) }))
    expect(stateOf('Blokada')).toBe('discarded')
    expect(screen.queryByRole('button', { name: t('cards.discard', { name: 'Blokada' }) })).not.toBeInTheDocument()

    await user.click(rowButton('Nasser'))
    await user.click(screen.getByRole('button', { name: t('cards.remove', { name: 'Nasser' }) }))
    expect(stateOf('Nasser')).toBe('removed')
  })

  it('swipes left to discard and right to remove', async () => {
    await setup()
    swipe('Blokada', -(SWIPE_COMMIT_PX + 10))
    expect(stateOf('Blokada')).toBe('discarded')
    swipe('Nasser', SWIPE_COMMIT_PX + 10)
    expect(stateOf('Nasser')).toBe('removed')
    // A short swipe springs back, and its release isn't a tap.
    swipe('Fidel', SWIPE_COMMIT_PX - 20)
    expect(stateOf('Fidel')).toBe('available')
    expect(screen.queryByRole('button', { name: t('cards.discard', { name: 'Fidel' }) })).not.toBeInTheDocument()
  })

  it('puts Shuttle Diplomacy in play with a right swipe, pinned above every other card', async () => {
    const name = 'Dyplomacja Wahadłowa'
    const user = await setup(at({ turn: 4 }))
    await discard(user, 'Blokada')
    expect(counts(t('cards.states.discarded'))).not.toHaveAccessibleName(/w grze/)
    swipe(name, SWIPE_COMMIT_PX + 10)
    expect(stateOf(name)).toBe('in_play')
    expect(counts(t('cards.states.discarded'))).toHaveAccessibleName(/w grze: Dyplomacja Wahadłowa$/)
    expect(rows()[0]).toHaveTextContent(name)
    // Still on top with Zagrane off.
    await openFilters(user)
    await user.click(screen.getByRole('button', { name: t('cards.playedLast') }))
    expect(rows()[0]).toHaveTextContent(name)
    // In play, a right swipe does nothing; a left one discards it.
    swipe(name, SWIPE_COMMIT_PX + 10)
    expect(stateOf(name)).toBe('in_play')
    swipe(name, -(SWIPE_COMMIT_PX + 10))
    expect(stateOf(name)).toBe('discarded')
  })

  it('a tap on Shuttle Diplomacy offers putting it in play', async () => {
    const name = 'Dyplomacja Wahadłowa'
    const user = await setup(at({ turn: 4 }))
    await user.click(rowButton(name))
    expect(screen.queryByRole('button', { name: t('cards.remove', { name }) })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: t('cards.putInPlay', { name }) }))
    expect(stateOf(name)).toBe('in_play')
    await discard(user, name)
    expect(stateOf(name)).toBe('discarded')
  })

  it('removes a discarded card with a right swipe, but cannot discard it again', async () => {
    const user = await setup()
    await discard(user, 'Blokada')
    swipe('Blokada', -(SWIPE_COMMIT_PX + 10))
    expect(stateOf('Blokada')).toBe('discarded')
    swipe('Blokada', SWIPE_COMMIT_PX + 10)
    expect(stateOf('Blokada')).toBe('removed')
  })

  it('restores a played card only after a long press', async () => {
    const user = await setup()
    await discard(user, 'Blokada')
    await user.click(rowButton('Blokada'))
    expect(screen.queryByRole('button', { name: t('cards.restore', { name: 'Blokada' }) })).not.toBeInTheDocument()

    longPress('Blokada')
    await user.click(screen.getByRole('button', { name: t('cards.restore', { name: 'Blokada' }) }))
    expect(stateOf('Blokada')).toBe('available')
  })

  it('opens a played card’s restore from the keyboard', async () => {
    const user = await setup()
    await discard(user, 'Blokada')
    act(() => rowButton('Blokada').focus())
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: t('cards.restore', { name: 'Blokada' }) })).toBeInTheDocument()
  })

  it('does not offer removing a card without an asterisk', async () => {
    const user = await setup()
    await user.click(rowButton('Interwencja ONZ'))
    expect(screen.queryByRole('button', { name: t('cards.remove', { name: 'Interwencja ONZ' }) })).not.toBeInTheDocument()
    swipe('Interwencja ONZ', SWIPE_COMMIT_PX + 20)
    expect(stateOf('Interwencja ONZ')).toBe('available')
  })

  it('marks the asterisk and important cards', async () => {
    await setup()
    expect(within(row('Blokada')).getByText(t('cards.permanent'))).toBeInTheDocument()
    expect(within(row('Blokada')).getByRole('img', { name: t('cards.important') })).toBeInTheDocument()
    expect(within(row('Interwencja ONZ')).queryByText(t('cards.permanent'))).not.toBeInTheDocument()
    expect(within(row('Interwencja ONZ')).queryByRole('img', { name: t('cards.important') })).not.toBeInTheDocument()
  })
})

describe('Karty: counts', () => {
  it('splits each state by side: ZSRR | USA | N', async () => {
    const user = await setup()
    expect(counts('Dostępne')).toHaveAccessibleName(t('cards.countFor', { state: 'Dostępne', ussr: 15, us: 15, neutral: 9 }))
    await discard(user, 'Blokada')
    expect(counts('Dostępne')).toHaveAccessibleName(t('cards.countFor', { state: 'Dostępne', ussr: 14, us: 15, neutral: 9 }))
    expect(counts('Odrzucone')).toHaveAccessibleName(t('cards.countFor', { state: 'Odrzucone', ussr: 1, us: 0, neutral: 0 }))
  })
})

describe('Karty: filters and order', () => {
  it('keeps Shuttle Diplomacy in play under Dostępne, which carries its pin', async () => {
    const user = await setup(at({ turn: 4, states: { [idOf('Dyplomacja Wahadłowa')]: 'in_play' } }))
    await openFilters(user)
    const available = within(screen.getByRole('group', { name: t('cards.filterGroups.state') })).getByRole('button', {
      name: new RegExp(`^${t('cards.states.available')}\s*${t('cards.withShuttle')}$`),
    })
    await user.click(available)
    expect(rows()[0]).toHaveTextContent('Dyplomacja Wahadłowa')
    expect(rows().every((li) => ['available', 'in_play'].includes(li.dataset.state!))).toBe(true)
  })

  it('shows the pin on Dostępne only while Shuttle Diplomacy is in play', async () => {
    const user = await setup(at({ turn: 4 }))
    await openFilters(user)
    const state = within(screen.getByRole('group', { name: t('cards.filterGroups.state') }))
    expect(state.getByRole('button', { name: t('cards.states.available') })).toBeInTheDocument()
    expect(state.queryByRole('img', { name: t('cards.withShuttle') })).not.toBeInTheDocument()
  })

  it('closes each ops value with a thicker line, among available cards only', async () => {
    await setup()
    // The three scoring cards, then the 1-ops cards from Blokada on.
    expect(rows()[1]).not.toHaveAttribute('data-divider')
    expect(rows()[2]).toHaveAttribute('data-divider', 'value')
    expect(rows()[3]).toHaveTextContent('Blokada')
    expect(rows().at(-1)).not.toHaveAttribute('data-divider')
  })

  it('closes a card in play on top with a thicker line', async () => {
    await setup(at({ turn: 4, states: { [idOf('Dyplomacja Wahadłowa')]: 'in_play' } }))
    expect(rows()[0]).toHaveTextContent('Dyplomacja Wahadłowa')
    expect(rows()[0]).toHaveAttribute('data-divider', 'value')
  })

  it('draws a fainter line between values among the played cards, and none within a value', async () => {
    const user = await setup()
    // Played last, by value: a scoring card, then Blokada and Nasser, both 1s.
    await discard(user, 'Kulminacja napięć w Azji')
    await discard(user, 'Blokada')
    await discard(user, 'Nasser')
    const played = rows().filter((li) => li.dataset.state === 'discarded')
    expect(played.map((li) => li.dataset.divider)).toEqual(['playedValue', undefined, undefined])
    expect(played[0].className).toContain('border-line-strong/25')
  })

  describe('with the order chip', () => {
    // A hand of three values, which takes its places like any card, and three played cards, each on a value's edge.
    const game = () =>
      at({
        inHand: [idOf('Nasser'), idOf('Fidel'), idOf('Zakaz prób jądrowych')],
        states: Object.fromEntries(['Kulminacja napięć w Azji', 'Blokada', 'Dekolonizacja'].map((n) => [idOf(n), 'discarded'])),
      })
    const dividers = () => rows().flatMap((li, i) => (li.dataset.divider ? [`${i}:${li.dataset.divider}`] : []))
    const names = (...indexes: number[]) => indexes.map((i) => rows()[i].textContent)
    const toggleOrder = async (user: User, ...names: string[]) => {
      await openFilters(user)
      for (const name of names) await user.click(screen.getByRole('button', { name }))
    }

    it('on: a line per value, then the red one, then fainter lines per played value', async () => {
      await setup(game())
      // Scoring 0–1, 1 ops 2–8, 2 ops 9–19, 3 ops 20–30, 4 ops 31–35, played 36–38.
      expect(dividers()).toEqual([
        '1:value', '8:value', '19:value', '30:value', '35:played', '36:playedValue', '37:playedValue',
      ])
      expect(names(36)).toEqual([expect.stringContaining('Kulminacja napięć w Azji')])
    })

    it('Zagrane off: no red lines, and a played card on a value’s edge still closes it', async () => {
      const user = await setup(game())
      await toggleOrder(user, t('cards.playedLast'))
      expect(dividers().filter((d) => d.endsWith('played'))).toEqual([])
      // The 0 → 1 edge falls between Kulminacja napięć w Europie and the discarded Blokada.
      const edge = rows().findIndex((li) => li.textContent!.includes('Blokada'))
      expect(rows()[edge - 1]).toHaveAttribute('data-divider', 'value')
      expect(rows()[edge]).not.toHaveAttribute('data-divider')
    })

    it('off: one line per value through the whole checklist', async () => {
      const user = await setup(game())
      await toggleOrder(user, t('cards.playedLast'))
      const values = rows().map((li) => CARDS.find((c) => li.textContent!.includes(c.names.pl))!.value)
      const edges = values.flatMap((v, i) => (i < values.length - 1 && values[i + 1] !== v ? [`${i}:value`] : []))
      expect(dividers()).toEqual(edges)
    })
  })

  it('draws a red line where the played cards begin', async () => {
    const user = await setup()
    await discard(user, 'Blokada')
    const last = rows().findLastIndex((li) => li.dataset.state === 'available')
    expect(rows()[last]).toHaveAttribute('data-divider', 'played')
    expect(rows()[last + 1]).toHaveTextContent('Blokada')
    expect(rows().filter((li) => li.dataset.divider === 'played')).toHaveLength(1)
  })

  it('combines groups: USA + Odrzucone shows only discarded US cards', async () => {
    const user = await setup(at({ states: { [idOf('NATO')]: 'discarded', [idOf('Blokada')]: 'discarded' } }))
    await openFilters(user)
    const side = within(screen.getByRole('group', { name: t('cards.filterGroups.player') }))
    await user.click(side.getByRole('button', { name: 'USA' }))
    await user.click(screen.getByRole('button', { name: t('cards.states.discarded') }))
    expect(rows().map((li) => li.textContent)).toEqual([expect.stringContaining('NATO')])
    // Within a group: either side.
    await user.click(side.getByRole('button', { name: 'ZSRR' }))
    expect(rows()).toHaveLength(2)

    await user.click(screen.getByRole('button', { name: t('cards.clearFilters') }))
    expect(rows()).toHaveLength(39)
  })

  it('can’t show the hand while no card is in it', async () => {
    await setup()
    expect(screen.getByRole('button', { name: t('cards.showHand') })).toBeDisabled()
  })

  it('shows only the cards in hand until pressed again, back to the whole list once the hand is empty', async () => {
    const user = await setup(at({ inHand: [idOf('Nasser'), idOf('Fidel')] }))
    const showHand = screen.getByRole('button', { name: t('cards.showHand') })
    // Filters that would hide the hand don't.
    await openFilters(user)
    await user.click(within(screen.getByRole('group', { name: t('cards.filterGroups.player') })).getByRole('button', { name: 'USA' }))
    await user.click(showHand)
    expect(showHand).toHaveAttribute('aria-pressed', 'true')
    expect(rows().map((li) => li.textContent)).toEqual([expect.stringContaining('Nasser'), expect.stringContaining('Fidel')])
    await user.click(showHand)
    expect(showHand).toHaveAttribute('aria-pressed', 'false')
    expect(rows().length).toBeGreaterThan(2)

    await user.click(showHand)
    await discard(user, 'Nasser')
    expect(rows().map((li) => li.textContent)).toEqual([expect.stringContaining('Fidel')])
    await discard(user, 'Fidel')
    expect(showHand).toBeDisabled()
    expect(showHand).toHaveAttribute('aria-pressed', 'false')
    expect(rows().length).toBeGreaterThan(2)
  })

  describe('on two screens', () => {
    const pileTab = (pile: 'available' | 'played') => screen.getByRole('tab', { name: t(`cards.piles.${pile}`) })
    const twoScreens = async (user: User) => {
      await openFilters(user)
      await user.click(screen.getByRole('button', { name: t('cards.multiScreen') }))
    }

    it('starts on two screens, swiping cards and dimming the played ones', async () => {
      const user = await open()
      await openFilters(user)
      expect(screen.getByRole('button', { name: t('cards.multiScreen') })).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('button', { name: t('cards.swipeCards') })).toHaveAttribute('aria-pressed', 'true')
      expect(screen.getByRole('button', { name: t('cards.dimPlayed') })).toHaveAttribute('aria-pressed', 'true')
      expect(pileTab('available')).toHaveAttribute('aria-selected', 'true')
      // One screen has no footer tabs.
      await user.click(screen.getByRole('button', { name: t('cards.singleScreen') }))
      expect(screen.queryByRole('tab', { name: t('cards.piles.available') })).not.toBeInTheDocument()
    })

    it('splits the list between the footer tabs: available and in play, then played', async () => {
      const shuttle = idOf('Dyplomacja Wahadłowa')
      const user = await setup(
        at({ turn: 4, states: { [shuttle]: 'in_play', [idOf('Blokada')]: 'discarded', [idOf('NATO')]: 'removed' } }),
      )
      await twoScreens(user)
      expect(pileTab('available')).toHaveAttribute('aria-selected', 'true')
      expect(rows()[0]).toHaveTextContent('Dyplomacja Wahadłowa')
      expect(rows().every((li) => ['available', 'in_play'].includes(li.dataset.state!))).toBe(true)

      await user.click(pileTab('played'))
      expect(rows().map((li) => li.dataset.state).sort()).toEqual(['discarded', 'removed'])
      expect(rows().map((li) => li.dataset.divider)).toEqual(['playedValue', undefined])

      await user.click(screen.getByRole('button', { name: t('cards.singleScreen') }))
      expect(screen.queryByRole('tab', { name: t('cards.piles.played') })).not.toBeInTheDocument()
      expect(rows().some((li) => li.dataset.state === 'available')).toBe(true)
    })

    it('a discarded card leaves for the other tab', async () => {
      const user = await setup()
      await twoScreens(user)
      await discard(user, 'Blokada')
      expect(rows()).toHaveLength(38)
      await user.click(pileTab('played'))
      expect(rows().map((li) => li.textContent)).toEqual([expect.stringContaining('Blokada')])
    })

    it('offers the swipe choice only on two screens, swiping cards at first', async () => {
      const user = await setup()
      await openFilters(user)
      expect(screen.queryByRole('group', { name: t('cards.filterGroups.swipe') })).not.toBeInTheDocument()
      await user.click(screen.getByRole('button', { name: t('cards.multiScreen') }))
      expect(screen.getByRole('button', { name: t('cards.swipeCards') })).toHaveAttribute('aria-pressed', 'true')
      swipe('Blokada', -SWIPE_COMMIT_PX - 10)
      await user.click(pileTab('played'))
      expect(rows().map((li) => li.textContent)).toEqual([expect.stringContaining('Blokada')])
    })

    it('swiping screens moves between the tabs and leaves the cards alone', async () => {
      const user = await setup(at({ states: { [idOf('NATO')]: 'discarded' } }))
      await twoScreens(user)
      await user.click(screen.getByRole('button', { name: t('cards.swipeScreens') }))
      swipe('Blokada', -SWIPE_COMMIT_PX - 10)
      expect(pileTab('played')).toHaveAttribute('aria-selected', 'true')
      expect(rows().map((li) => li.textContent)).toEqual([expect.stringContaining('NATO')])

      swipe('NATO', SWIPE_COMMIT_PX + 10)
      expect(pileTab('available')).toHaveAttribute('aria-selected', 'true')
      expect(rows()).toHaveLength(38)
      // Either way goes to the other screen.
      swipe('Blokada', SWIPE_COMMIT_PX + 10)
      expect(pileTab('played')).toHaveAttribute('aria-selected', 'true')
      swipe('NATO', -SWIPE_COMMIT_PX - 10)
      expect(pileTab('available')).toHaveAttribute('aria-selected', 'true')
      expect(stateOf('Blokada')).toBe('available')
      // A short swipe stays put, and isn't a tap either: the row stays shut.
      swipe('Blokada', -SWIPE_COMMIT_PX / 2)
      expect(pileTab('available')).toHaveAttribute('aria-selected', 'true')
      expect(rowButton('Blokada')).toHaveAttribute('aria-expanded', 'false')
    })

    it('the list follows the finger, either way', async () => {
      const user = await setup()
      await twoScreens(user)
      await user.click(screen.getByRole('button', { name: t('cards.swipeScreens') }))
      const surface = rowButton('Blokada').parentElement!
      fireEvent.pointerDown(surface, { pointerId: 1, button: 0, clientX: 200, clientY: 10 })
      fireEvent.pointerMove(surface, { pointerId: 1, clientX: 160, clientY: 10 })
      expect(list().style.transform).toBe('translateX(-40px)')
      fireEvent.pointerMove(surface, { pointerId: 1, clientX: 240, clientY: 10 })
      expect(list().style.transform).toBe('translateX(40px)')
      // Let go short of a swipe: it eases back into place.
      fireEvent.pointerUp(surface, { pointerId: 1, clientX: 240, clientY: 10 })
      expect(list().style.transform).toBe('')
      expect(pileTab('available')).toHaveAttribute('aria-selected', 'true')
    })

    it('swiping cards, the hand moves to the footer and leaves neither tab up', async () => {
      const user = await setup(at({ inHand: [idOf('Nasser')] }))
      await twoScreens(user)
      const showHand = screen.getByRole('button', { name: t('cards.showHand') })
      expect(showHand.closest('section')).toBeNull()
      await user.click(showHand)
      expect(showHand).toHaveAttribute('aria-pressed', 'true')
      expect(rows().map((li) => li.textContent)).toEqual([expect.stringContaining('Nasser')])
      expect(pileTab('available')).toHaveAttribute('aria-selected', 'false')
      expect(pileTab('played')).toHaveAttribute('aria-selected', 'false')
      // A tab takes the list back to its pile.
      await user.click(pileTab('played'))
      expect(showHand).toHaveAttribute('aria-pressed', 'false')
      expect(pileTab('played')).toHaveAttribute('aria-selected', 'true')

      await user.click(showHand)
      await discard(user, 'Nasser')
      expect(showHand).toBeDisabled()
      expect(pileTab('played')).toHaveAttribute('aria-selected', 'true')
    })

    it('swiping screens, the hand is a third screen, there only while the hand holds a card', async () => {
      const handTab = () => screen.getByRole('tab', { name: t('cards.handScreen') })
      const user = await setup(at({ inHand: [idOf('Nasser')], states: { [idOf('NATO')]: 'discarded' } }))
      await twoScreens(user)
      await user.click(screen.getByRole('button', { name: t('cards.swipeScreens') }))
      expect(screen.queryByRole('button', { name: t('cards.showHand') })).not.toBeInTheDocument()
      swipe('Blokada', -SWIPE_COMMIT_PX - 10)
      swipe('NATO', -SWIPE_COMMIT_PX - 10)
      expect(handTab()).toHaveAttribute('aria-selected', 'true')
      expect(rows().map((li) => li.textContent)).toEqual([expect.stringContaining('Nasser')])
      // Round from the last screen to the first, and back.
      swipe('Nasser', -SWIPE_COMMIT_PX - 10)
      expect(pileTab('available')).toHaveAttribute('aria-selected', 'true')
      swipe('Blokada', SWIPE_COMMIT_PX + 10)
      expect(handTab()).toHaveAttribute('aria-selected', 'true')

      await user.click(pileTab('available'))
      await discard(user, 'Nasser')
      expect(handTab()).toBeDisabled()
      // With the hand empty, swipes skip it.
      swipe('Blokada', SWIPE_COMMIT_PX + 10)
      expect(pileTab('played')).toHaveAttribute('aria-selected', 'true')
    })

    it('can stop dimming the played cards, there only', async () => {
      const user = await setup(at({ states: { [idOf('NATO')]: 'discarded' } }))
      const dimmed = () => rowButton('NATO').querySelector('.opacity-55')
      expect(dimmed()).not.toBeNull()
      await twoScreens(user)
      const dim = screen.getByRole('button', { name: t('cards.dimPlayed') })
      expect(dim).toHaveAttribute('aria-pressed', 'true')
      await user.click(dim)
      await user.click(pileTab('played'))
      expect(dimmed()).toBeNull()
      // One screen keeps them dimmed, the played cards being among the rest there.
      await user.click(screen.getByRole('button', { name: t('cards.singleScreen') }))
      expect(screen.queryByRole('button', { name: t('cards.dimPlayed') })).not.toBeInTheDocument()
      expect(dimmed()).not.toBeNull()
    })

    it('hides the order row, which has nothing left to do, but keeps a way to clear the filters', async () => {
      const user = await setup()
      await twoScreens(user)
      expect(screen.queryByRole('group', { name: t('cards.filterGroups.order') })).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: t('cards.clearFilters') })).not.toBeInTheDocument()
      await user.click(within(screen.getByRole('group', { name: t('cards.filterGroups.player') })).getByRole('button', { name: 'USA' }))
      await user.click(screen.getByRole('button', { name: t('cards.clearFilters') }))
      expect(screen.getByRole('button', { name: 'USA' })).toHaveAttribute('aria-pressed', 'false')
    })
  })

  it('moves played cards to the bottom until turned off', async () => {
    const user = await setup()
    await openFilters(user)
    const playedLast = screen.getByRole('button', { name: t('cards.playedLast') })
    expect(playedLast).toHaveAttribute('aria-pressed', 'true')
    await discard(user, 'Kulminacja napięć w Azji')
    expect(rows()[1]).toHaveTextContent('Kulminacja napięć w Europie')
    expect(rows()[38]).toHaveTextContent('Kulminacja napięć w Azji')
    await user.click(playedLast)
    expect(rows()[1]).toHaveTextContent('Kulminacja napięć w Azji')
  })
})

describe('Karty: my hand', () => {
  it('marks an available card as held with a long hold, and unmarks it with another', async () => {
    await setup()
    markMine('Interwencja ONZ')
    expect(myHandIcon('Interwencja ONZ')).toBeInTheDocument()
    // No buttons open: the press only marks.
    expect(screen.queryByRole('button', { name: t('cards.discard', { name: 'Interwencja ONZ' }) })).not.toBeInTheDocument()

    markMine('Interwencja ONZ')
    expect(myHandIcon('Interwencja ONZ')).not.toBeInTheDocument()
  })

  it('keeps the marks on this device, out of the shared game', async () => {
    await setup()
    markMine('Interwencja ONZ')
    expect(JSON.parse(localStorage.getItem(MY_HAND_KEY)!)).toEqual([idOf('Interwencja ONZ')])
    const shared = JSON.parse(localStorage.getItem(CARDS_STORAGE_KEY)!) as CardsState
    expect(shared.inHand).toEqual([])
  })

  it('shows the marked cards on the hand screen', async () => {
    const user = await setup()
    markMine('Interwencja ONZ')
    await user.click(screen.getByRole('button', { name: t('cards.showHand') }))
    expect(rows()).toHaveLength(1)
    expect(rows()[0]).toHaveTextContent('Interwencja ONZ')
  })

  it('drops a card from the hand once it is played, and the whole hand on a new game', async () => {
    const user = await setup()
    markMine('Interwencja ONZ')
    markMine('Nasser')
    await discard(user, 'Interwencja ONZ')
    expect(myHandIcon('Interwencja ONZ')).not.toBeInTheDocument()
    expect(myHandIcon('Nasser')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: t('end') }))
    await user.click(screen.getByRole('button', { name: t('end') }))
    await startNewGame(user)
    expect(myHandIcon('Nasser')).not.toBeInTheDocument()
  })

  it('clears the hand on a new game even when no card was played', async () => {
    const user = await setup()
    markMine('Nasser')
    await user.click(screen.getByRole('button', { name: t('end') }))
    await user.click(screen.getByRole('button', { name: t('end') }))
    await startNewGame(user)
    expect(myHandIcon('Nasser')).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(MY_HAND_KEY)!)).toEqual([])
  })

  it('marks a card as in the other hand with a shorter hold', async () => {
    await setup()
    markTheirs('Interwencja ONZ')
    expect(theirHandIcon('Interwencja ONZ')).toBeInTheDocument()
    expect(myHandIcon('Interwencja ONZ')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t('cards.discard', { name: 'Interwencja ONZ' }) })).not.toBeInTheDocument()
  })

  it('on a marked card, a short hold moves the mark to the other hand and a long one takes it off', async () => {
    await setup()
    markTheirs('Nasser')
    hold('Nasser', LONG_PRESS_MS)
    expect(myHandIcon('Nasser')).toBeInTheDocument()
    expect(theirHandIcon('Nasser')).not.toBeInTheDocument()
    hold('Nasser', LONG_PRESS_MS)
    expect(theirHandIcon('Nasser')).toBeInTheDocument()
    expect(myHandIcon('Nasser')).not.toBeInTheDocument()
    hold('Nasser', MINE_PRESS_MS)
    expect(theirHandIcon('Nasser')).not.toBeInTheDocument()
    expect(myHandIcon('Nasser')).not.toBeInTheDocument()
  })

  it('a setting makes the short hold mark a card as in this player’s hand instead', async () => {
    const user = await setup()
    await openFilters(user)
    await user.click(screen.getByRole('button', { name: t('cards.shortHoldMine') }))
    expect(screen.getByRole('button', { name: t('cards.shortHoldTheirs') })).toHaveAttribute('aria-pressed', 'false')
    hold('Nasser', LONG_PRESS_MS)
    expect(myHandIcon('Nasser')).toBeInTheDocument()
    expect(theirHandIcon('Nasser')).not.toBeInTheDocument()
    hold('Fidel', MINE_PRESS_MS)
    expect(theirHandIcon('Fidel')).toBeInTheDocument()
    expect(myHandIcon('Fidel')).not.toBeInTheDocument()
  })

  it('shows which mark a hold will set before letting go', async () => {
    await setup()
    const surface = rowButton('Nasser').parentElement!
    fireEvent.pointerDown(surface, { pointerId: 1, button: 0, clientX: 100, clientY: 10 })
    act(() => vi.advanceTimersByTime(LONG_PRESS_MS))
    expect(theirHandIcon('Nasser')).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(MINE_PRESS_MS - LONG_PRESS_MS))
    expect(theirHandIcon('Nasser')).not.toBeInTheDocument()
    expect(myHandIcon('Nasser')).toBeInTheDocument()
    fireEvent.pointerUp(surface, { pointerId: 1, clientX: 100, clientY: 10 })
    fireEvent.click(rowButton('Nasser'))
    expect(myHandIcon('Nasser')).toBeInTheDocument()
  })

  it('while held, a marked card shows the hand it moves to, then its mark fading', async () => {
    await setup()
    markMine('Nasser')
    const surface = rowButton('Nasser').parentElement!
    fireEvent.pointerDown(surface, { pointerId: 1, button: 0, clientX: 100, clientY: 10 })
    act(() => vi.advanceTimersByTime(LONG_PRESS_MS))
    expect(theirHandIcon('Nasser')).toBeInTheDocument()
    expect(myHandIcon('Nasser')).not.toBeInTheDocument()
    act(() => vi.advanceTimersByTime(MINE_PRESS_MS - LONG_PRESS_MS))
    expect(myHandIcon('Nasser')).toHaveClass('opacity-40')
    fireEvent.pointerUp(surface, { pointerId: 1, clientX: 100, clientY: 10 })
    fireEvent.click(rowButton('Nasser'))
    expect(myHandIcon('Nasser')).not.toBeInTheDocument()
  })

  it('a hold that turns into a scroll marks nothing', async () => {
    await setup()
    const surface = rowButton('Nasser').parentElement!
    fireEvent.pointerDown(surface, { pointerId: 1, button: 0, clientX: 100, clientY: 10 })
    act(() => vi.advanceTimersByTime(LONG_PRESS_MS))
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 100, clientY: 40 })
    fireEvent.pointerUp(surface, { pointerId: 1, clientX: 100, clientY: 40 })
    expect(theirHandIcon('Nasser')).not.toBeInTheDocument()
    expect(myHandIcon('Nasser')).not.toBeInTheDocument()
  })

  it('keeps the other hand on this device too, shows it on the hand screen, and clears it on a new game', async () => {
    const user = await setup()
    markTheirs('Fidel')
    expect(JSON.parse(localStorage.getItem(THEIR_HAND_KEY)!)).toEqual([idOf('Fidel')])
    expect((JSON.parse(localStorage.getItem(CARDS_STORAGE_KEY)!) as CardsState).inHand).toEqual([])
    await user.click(screen.getByRole('button', { name: t('cards.showHand') }))
    expect(rows().map((li) => li.textContent)).toEqual([expect.stringContaining('Fidel')])
    await user.click(screen.getByRole('button', { name: t('cards.showHand') }))

    await user.click(screen.getByRole('button', { name: t('end') }))
    await user.click(screen.getByRole('button', { name: t('end') }))
    await startNewGame(user)
    expect(theirHandIcon('Fidel')).not.toBeInTheDocument()
    expect(JSON.parse(localStorage.getItem(THEIR_HAND_KEY)!)).toEqual([])
  })

  it('once the hand screen empties, marking a new card stays on the list', async () => {
    const user = await setup()
    markMine('Nasser')
    const showHand = screen.getByRole('button', { name: t('cards.showHand') })
    await user.click(showHand)
    await discard(user, 'Nasser')
    expect(showHand).toBeDisabled()
    markMine('Fidel')
    expect(showHand).toHaveAttribute('aria-pressed', 'false')
    expect(rows().length).toBeGreaterThan(1)
  })
})

describe('Karty: last action', () => {
  it('taking back a discard keeps the card in hand', async () => {
    const user = await setup(at({ inHand: [idOf('Blokada')] }))
    await discard(user, 'Blokada')
    expect(inHandIcon('Blokada')).toBeNull()
    await user.click(undoLast())
    expect(stateOf('Blokada')).toBe('available')
    expect(inHandIcon('Blokada')).not.toBeNull()
  })

  it('shows the last card change until the next one, its undo armed with no time limit', async () => {
    const user = await setup()
    expect(lastAction(t('cards.noLastAction'))).toBeInTheDocument()
    await discard(user, 'Blokada')
    expect(lastAction(t('cards.changed', { name: 'Blokada', state: t('cards.state.discarded') }))).toBeInTheDocument()
    await user.click(undoLast())
    expect(stateOf('Blokada')).toBe('available')
    expect(lastAction(t('cards.noLastAction'))).toBeInTheDocument()

    await discard(user, 'Fidel')
    act(() => vi.advanceTimersByTime(TOAST_MS * 10))
    expect(lastAction(t('cards.changed', { name: 'Fidel', state: t('cards.state.discarded') }))).toBeInTheDocument()
    await user.click(undoLast())
    expect(stateOf('Fidel')).toBe('available')
  })

  it('a turn change is a move too: undo takes back the turn, then the card before it', async () => {
    const user = await setup()
    await discard(user, 'Blokada')
    await nextTurns(user, 1)
    expect(lastAction(`${t('cards.nextTurn')}: ${t('cards.turnOf', { turn: 2 })}`)).toBeInTheDocument()
    await user.click(undoLast())
    expect(turn()).toHaveTextContent('1')
    expect(lastAction(t('cards.changed', { name: 'Blokada', state: t('cards.state.discarded') }))).toBeInTheDocument()
    await user.click(undoLast())
    expect(stateOf('Blokada')).toBe('available')
  })

  it('a new game clears it', async () => {
    const user = await setup()
    await discard(user, 'Blokada')
    await user.click(screen.getByRole('button', { name: t('end') }))
    await user.click(screen.getByRole('button', { name: t('end') }))
    await startNewGame(user)
    expect(lastAction(t('cards.noLastAction'))).toBeInTheDocument()
  })
})

describe('Karty: 4 Ops cards', () => {
  const NATO = 'NATO'
  const BAN = 'Zakaz prób jądrowych'
  const opsCount = (player: string) => screen.getByRole('status', { name: t('fourOps.count', { side: player }), hidden: true })
  const dialog = () => screen.getByRole('dialog', { name: t('fourOps.whoPlayed') })

  it('asks who played it, and counts it for that side', async () => {
    const user = await setup()
    await discard(user, BAN)
    expect(stateOf(BAN)).toBe('available')
    expect(within(dialog()).getByText(BAN)).toBeInTheDocument()

    await user.click(within(dialog()).getByRole('button', { name: 'USA' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(stateOf(BAN)).toBe('discarded')
    expect(opsCount('USA')).toHaveTextContent('1')
    expect(opsCount('ZSRR')).toHaveTextContent('0')
    expect(lastAction(t('fourOps.playedBy', { text: t('cards.changed', { name: BAN, state: t('cards.state.discarded') }), side: 'USA' }))).toBeInTheDocument()
  })

  it('asks on a swipe too, for a discard or a removal', async () => {
    const user = await setup()
    swipe(NATO, SWIPE_COMMIT_PX + 10)
    await user.click(within(dialog()).getByRole('button', { name: 'ZSRR' }))
    expect(stateOf(NATO)).toBe('removed')
    expect(opsCount('ZSRR')).toHaveTextContent('1')

    swipe(BAN, -(SWIPE_COMMIT_PX + 10))
    await user.click(within(dialog()).getByRole('button', { name: 'ZSRR' }))
    expect(opsCount('ZSRR')).toHaveTextContent('2')
  })

  it('leaves the card and the count alone when cancelled', async () => {
    const user = await setup()
    await discard(user, BAN)
    await user.click(within(dialog()).getByRole('button', { name: t('cancel') }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(stateOf(BAN)).toBe('available')
    expect(opsCount('USA')).toHaveTextContent('0')

    swipe(BAN, -(SWIPE_COMMIT_PX + 10))
    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(stateOf(BAN)).toBe('available')
  })

  it('takes the count back with the card on undo', async () => {
    const user = await setup()
    await discard(user, BAN)
    await user.click(within(dialog()).getByRole('button', { name: 'ZSRR' }))
    await user.click(undoLast())
    expect(stateOf(BAN)).toBe('available')
    expect(opsCount('ZSRR')).toHaveTextContent('0')
  })

  it('does not ask for other cards', async () => {
    const user = await setup()
    await discard(user, 'Blokada')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opsCount('USA')).toHaveTextContent('0')
  })
})

describe('Karty: event picker', () => {
  const TEHRAN = 'Nasz człowiek w Teheranie'
  const ASK_NOT = '„Nie pytajcie co wasz kraj może zrobić dla was…”'
  const SALT = 'Negocjacje SALT'
  const pick = (name: string) => screen.getByRole('checkbox', { name: t('cards.pick', { name }) })
  const deck = (n: number) => screen.getByRole('status', { name: t('cards.deckCount', { count: n }) })
  const eventLast = (event: string, detail: string) => lastAction(`${event}: ${detail}`)

  async function play(user: User, name: string) {
    await user.click(rowButton(name))
    await user.click(screen.getByRole('button', { name: t('cards.remove', { name }) }))
  }

  it('Tehran counts what its reshuffle brought back, after a reload too', async () => {
    const user = await setup(at({ turn: 5, deck: 4, states: discarded([...early.slice(0, 3), idOf(TEHRAN)]) }))
    // Removed from the discard pile by a right swipe; its row then leaves the picker's list.
    const surface = rowButton(TEHRAN).parentElement!
    fireEvent.pointerDown(surface, { pointerId: 1, button: 0, clientX: 100, clientY: 10 })
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 160, clientY: 10 })
    fireEvent.pointerMove(surface, { pointerId: 1, clientX: 100 + SWIPE_COMMIT_PX + 20, clientY: 10 })
    fireEvent.pointerUp(surface, { pointerId: 1, clientX: 100 + SWIPE_COMMIT_PX + 20, clientY: 10 })
    expect(screen.getByText(t('cards.pickTitle.108'))).toBeInTheDocument()
    expect(deck(7)).toBeInTheDocument()
    document.body.replaceChildren()
    render(<App />)
    await user.click(screen.getByRole('tab', { name: 'Karty' }))
    await user.click(screen.getByRole('button', { name: t('cards.ok') }))
    expect(eventLast(TEHRAN, t('cards.tehranReshuffled', { count: 0, back: 3 }))).toBeInTheDocument()
  })

  it('Tehran opens a picker with no Cancel, and undo takes back the whole play', async () => {
    const user = await setup(at({ turn: 5, deck: 6 }))
    await play(user, TEHRAN)
    expect(screen.getByText(t('cards.pickTitle.108'))).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /anuluj/i })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: t('cards.nextTurn') })).toBeDisabled()
    expect(screen.getByRole('button', { name: t('cards.filters') })).toBeDisabled()
    expect(rows()).toHaveLength(86)

    const names = early.slice(0, 6).map(nameOf)
    for (const name of names) await user.click(pick(name))
    expect(screen.getByText(t('cards.picked', { count: 5, max: 5 }))).toBeInTheDocument()
    expect(pick(names[5])).toHaveAttribute('aria-checked', 'false')
    await user.click(pick(names[4]))
    await user.click(pick(names[3]))
    await user.click(pick(names[2]))
    expect(pick(names[0])).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('button', { name: t('cards.ok') }))
    expect(eventLast(TEHRAN, t('cards.tehran', { count: 2 }))).toBeInTheDocument()
    expect(deck(4)).toBeInTheDocument()
    expect(stateOf(names[0])).toBe('discarded')

    await user.click(undoLast())
    expect(stateOf(TEHRAN)).toBe('available')
    expect(stateOf(names[0])).toBe('available')
    expect(deck(6)).toBeInTheDocument()
  })

  it('Ask Not reshuffles when the deck can’t cover the draw', async () => {
    const user = await setup(at({ turn: 5, deck: 3, states: discarded(early.slice(10, 15)) }))
    await play(user, ASK_NOT)
    for (const id of early.slice(0, 6)) await user.click(pick(nameOf(id)))
    await user.click(screen.getByRole('button', { name: t('cards.ok') }))
    expect(eventLast(ASK_NOT, t('cards.drewReshuffled', { count: 6, back: 11 }))).toBeInTheDocument()
    expect(deck(8)).toBeInTheDocument()
    expect(stateOf(nameOf(early[0]))).toBe('available')
    expect(inHandIcon(nameOf(early[20]))).not.toBeNull()
  })

  it('Ask Not counts its 4 Ops discards for the USA, and takes them back on undo', async () => {
    const opsCount = (player: string) => screen.getByRole('status', { name: t('fourOps.count', { side: player }), hidden: true })
    const user = await setup(at({ turn: 5, deck: 20 }))
    await play(user, ASK_NOT)
    for (const name of ['NATO', 'Zakaz prób jądrowych', 'Blokada']) await user.click(pick(name))
    await user.click(screen.getByRole('button', { name: t('cards.ok') }))
    expect(opsCount('USA')).toHaveTextContent('2')
    expect(opsCount('ZSRR')).toHaveTextContent('0')

    await user.click(undoLast())
    expect(opsCount('USA')).toHaveTextContent('0')
  })

  it('SALT lists only non-scoring discarded cards and puts the pick in hand', async () => {
    const user = await setup(at({ turn: 5, deck: 20, states: discarded([idOf('Kulminacja napięć w Azji'), idOf('Blokada')]) }))
    await play(user, SALT)
    expect(rows()).toHaveLength(1)
    await user.click(pick('Blokada'))
    await user.click(screen.getByRole('button', { name: t('cards.ok') }))
    expect(eventLast(SALT, t('cards.toHand', { name: 'Blokada' }))).toBeInTheDocument()
    expect(stateOf('Blokada')).toBe('available')
    expect(inHandIcon('Blokada')).not.toBeNull()
    expect(deck(20)).toBeInTheDocument()
  })

  it('CIA marks the cards seen in the other hand, leaving out this player’s own', async () => {
    const CIA = 'Utworzenie CIA'
    const user = await setup()
    markMine('Nasser')
    await play(user, CIA)
    expect(screen.getByText(t('cards.pickTitle.26'))).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: t('cards.pick', { name: 'Nasser' }) })).not.toBeInTheDocument()
    await user.click(pick('Blokada'))
    await user.click(pick('Fidel'))
    await user.click(screen.getByRole('button', { name: t('cards.ok') }))
    expect(eventLast(CIA, t('cards.seenInHand', { count: 2 }))).toBeInTheDocument()
    expect(inHandIcon('Blokada')).not.toBeNull()
    expect(inHandIcon('Fidel')).not.toBeNull()
    expect(myHandIcon('Blokada')).not.toBeInTheDocument()
    expect(stateOf('Blokada')).toBe('available')

    await user.click(undoLast())
    expect(inHandIcon('Blokada')).toBeNull()
    expect(stateOf(CIA)).toBe('available')
  })

  it('the picker survives a reload and ignores filters', async () => {
    const user = await setup(at({ turn: 5, deck: 20 }))
    await user.click(screen.getByRole('button', { name: t('cards.filters') }))
    await user.click(screen.getByRole('button', { name: t('cards.sides.us') }))
    await play(user, TEHRAN)
    expect(rows()).toHaveLength(86)

    document.body.replaceChildren()
    render(<App />)
    await user.click(screen.getByRole('tab', { name: 'Karty' }))
    expect(screen.getByText(t('cards.pickTitle.108'))).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t('cards.nextTurn') })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: t('cards.ok') }))
    // The event's play is kept with the game, so it can still be taken back.
    expect(eventLast(TEHRAN, t('cards.tehran', { count: 0 }))).toBeInTheDocument()
    expect(undoLast()).toBeEnabled()
  })

  it('an event card shows as the last action while its picker is open, and can be taken back', async () => {
    const user = await setup(at({ turn: 5, deck: 20 }))
    await play(user, TEHRAN)
    expect(lastAction(t('cards.changed', { name: TEHRAN, state: t('cards.state.removed') }))).toBeInTheDocument()
    await user.click(undoLast())
    expect(screen.queryByText(t('cards.pickTitle.108'))).not.toBeInTheDocument()
    expect(stateOf(TEHRAN)).toBe('available')
  })
})

describe('Karty: saved progress', () => {
  it('survives a reload and resets on New Game', async () => {
    const user = await setup()
    await discard(user, 'Blokada')
    await nextTurns(user, 1)
    expect(localStorage.getItem(CARDS_STORAGE_KEY)).toContain('"turn":2')

    const { unmount } = { unmount: () => document.body.replaceChildren() }
    unmount()
    render(<App />)
    await user.click(screen.getByRole('tab', { name: 'Karty' }))
    await oneScreen(user)
    expect(turn()).toHaveTextContent('2')
    expect(stateOf('Blokada')).toBe('discarded')

    await user.click(screen.getByRole('button', { name: 'Zakończ grę' }))
    await user.click(screen.getByRole('button', { name: 'Zakończ grę' }))
    await startNewGame(user)
    expect(turn()).toHaveTextContent('1')
    expect(stateOf('Blokada')).toBe('available')
  })

  it('keeps the filter panel as it was left, through a reload and New Game', async () => {
    const user = await setup() // one screen
    const side = () => within(screen.getByRole('group', { name: t('cards.filterGroups.player') }))
    await openFilters(user)
    await user.click(side().getByRole('button', { name: 'USA' }))

    document.body.replaceChildren()
    render(<App />)
    await user.click(screen.getByRole('tab', { name: 'Karty' }))
    await openFilters(user)
    expect(side().getByRole('button', { name: 'USA' })).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('button', { name: t('cards.singleScreen') })).toHaveAttribute('aria-pressed', 'true')

    await user.click(screen.getByRole('button', { name: 'Zakończ grę' }))
    await user.click(screen.getByRole('button', { name: 'Zakończ grę' }))
    await startNewGame(user)
    expect(side().getByRole('button', { name: 'USA' })).toHaveAttribute('aria-pressed', 'true')
  })
})
