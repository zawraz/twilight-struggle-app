import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'
import { TAP_LOCK_MS } from './lib/useCooldown'
import { t } from './test/t'
import { CARDS_STORAGE_KEY } from './lib/cardGame'
import { newRoom, roomReducer, type RoomState } from './lib/room'
import type { OnlineGame } from './lib/syncServer'
import { MY_HAND_KEY, THEIR_HAND_KEY } from './lib/useMyHand'
import { CHECK_TIMEOUT_MS } from './lib/useOnlineGame'
import { ROOM_KEY, SYNC_MODE_KEY } from './lib/useRoom'
import { fakeServer, type FakeServer } from './test/fakeServer'

type User = ReturnType<typeof userEvent.setup>

const header = () => screen.getByRole('banner')
const turn = () => screen.getByRole('status', { name: /^Tura \d+ z 10$/ })

/** A game at this turn. */
function atTurn(n: number): RoomState {
  let state = newRoom()
  for (let t = 1; t < n; t++) state = roomReducer(state, { target: 'cards', action: { type: 'nextTurn' } })
  return state
}
const online = (n: number, updatedAt = Date.now()): OnlineGame => ({ state: atTurn(n), updatedAt })

/** The room the tests' phones share. */
const ROOM = 'R#2A'

/** What this phone remembers from before the app was opened. */
function stored(mode: 'online' | 'offline', state: RoomState, room: string | null = ROOM) {
  localStorage.setItem(SYNC_MODE_KEY, mode)
  if (room) localStorage.setItem(ROOM_KEY, room)
  localStorage.setItem(CARDS_STORAGE_KEY, JSON.stringify(state.cards))
}

function setup(fake: FakeServer) {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  render(<App server={fake} />)
  return user
}

const cardsTab = (user: User) => user.click(screen.getByRole('tab', { name: 'Karty' }))

async function nextTurn(user: User) {
  await user.click(screen.getByRole('button', { name: t('cards.nextTurn') }))
  act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
}

/** Ends the game, then lets the server's answer land: leaving the room waits on it, outside any click. */
async function endGame(user: User) {
  await user.click(within(header()).getByRole('button', { name: t('end') }))
  await user.click(within(header()).getByRole('button', { name: t('end') }))
  await act(async () => {})
}

/** Ends the game, presses New Game and picks a mode in the dialog, ticking the promo cards unless asked for a vanilla game. */
async function chooseNewGame(user: User, label: string, deck: 'promo' | 'vanilla' = 'promo') {
  await endGame(user)
  await user.click(within(header()).getByRole('button', { name: t('newGame') }))
  const dialog = screen.getByRole('dialog', { name: t('newGameDialog.title') })
  if (deck === 'promo') await user.click(within(dialog).getByRole('checkbox', { name: t('newGameDialog.promo') }))
  await user.click(within(dialog).getByRole('button', { name: new RegExp(`^${label}`) }))
}

afterEach(() => {
  vi.useRealTimers()
})

const openPanel = (user: User) => user.click(within(header()).getByRole('button', { name: t('sync.open') }))
const panel = () => screen.getByRole('dialog', { name: t('sync.title') })
const closePanel = (user: User) => user.click(within(panel()).getByRole('button', { name: t('sync.close') }))
const codeInput = () => within(panel()).getByRole('textbox', { name: t('sync.codeLabel') })

/** Opens the panel and types a room's code over whatever is there. */
async function typeCode(user: User, code: string) {
  if (!screen.queryByRole('dialog', { name: t('sync.title') })) await openPanel(user)
  await user.clear(codeInput())
  await user.type(codeInput(), code)
}

async function joinTwice(user: User) {
  await user.click(within(panel()).getByRole('button', { name: t('sync.join') }))
  await user.click(within(panel()).getByRole('button', { name: t('sync.join') }))
}

describe('New Game: Offline or Online', () => {
  it('asks Offline or Online, and Cancel keeps the ended game', async () => {
    const user = setup(fakeServer())
    await endGame(user)
    await user.click(within(header()).getByRole('button', { name: t('newGame') }))
    const dialog = screen.getByRole('dialog', { name: t('newGameDialog.title') })
    expect(within(dialog).getByRole('button', { name: /^Offline/ })).toBeInTheDocument()
    expect(within(dialog).getByRole('button', { name: /^Online/ })).toHaveAccessibleName(`Online${t('newGameDialog.onlineHint')}`)
    // Vanilla, unless the promo cards are ticked.
    expect(within(dialog).getByRole('checkbox', { name: t('newGameDialog.promo') })).not.toBeChecked()
    await user.click(within(dialog).getByRole('button', { name: t('newGameDialog.cancel') }))
    expect(screen.queryByRole('dialog', { name: t('newGameDialog.title') })).not.toBeInTheDocument()
    expect(within(header()).getByRole('button', { name: t('newGame') })).toBeInTheDocument()
  })

  it('an offline new game never touches the server', async () => {
    const fake = fakeServer()
    const user = setup(fake)
    await cardsTab(user)
    await nextTurn(user)
    await chooseNewGame(user, 'Offline')
    expect(turn()).toHaveAccessibleName('Tura 1 z 10')
    expect(fake.opens).toBe(0)
    expect(fake.created).toBe(0)
    expect(localStorage.getItem(SYNC_MODE_KEY)).toBe('offline')
  })

  it('an online new game opens a room, shows its code and syncs', async () => {
    const fake = fakeServer({}, { codes: ['N3W#'] })
    const user = setup(fake)
    await chooseNewGame(user, 'Online')
    expect(fake.rooms.get('N3W#')?.state).toEqual(newRoom())
    expect(await screen.findByText(t('sync.opened', { code: 'N3W#' }))).toBeInTheDocument()
    // New Game lands on the Karty tab.
    await nextTurn(user)
    expect(fake.rooms.get('N3W#')?.state.cards.turn).toBe(2)
    expect(turn()).toHaveAccessibleName('Tura 2 z 10')
    expect(localStorage.getItem(SYNC_MODE_KEY)).toBe('online')
    expect(localStorage.getItem(ROOM_KEY)).toBe('N3W#')
    await openPanel(user)
    expect(within(panel()).getByTestId('room-code')).toHaveTextContent('N3W#')
  })

  it('an online vanilla game opens a room without the promo cards', async () => {
    const fake = fakeServer({}, { codes: ['N3W#'] })
    const user = setup(fake)
    await chooseNewGame(user, 'Online', 'vanilla')
    expect(fake.rooms.get('N3W#')?.state).toEqual(newRoom(true))
    expect(fake.rooms.get('N3W#')?.state.cards.deck).toBe(22)
  })

  it('ending the game takes this phone out of the room once the server has the end', async () => {
    stored('online', atTurn(3))
    const fake = fakeServer({ [ROOM]: online(3) })
    const user = setup(fake)
    await endGame(user)
    expect(fake.rooms.get(ROOM)?.state.game.ended).toBe(true)
    expect(localStorage.getItem(SYNC_MODE_KEY)).toBe('offline')
    expect(fake.open).toBe(false)
    expect(screen.queryByTestId('sync-online-mark')).not.toBeInTheDocument()
    // The next online game is in a new room.
    await user.click(within(header()).getByRole('button', { name: t('newGame') }))
    await user.click(screen.getByRole('button', { name: /^Online/ }))
    await act(async () => {})
    expect(fake.created).toBe(1)
    expect(localStorage.getItem(ROOM_KEY)).toBe('N3W#')
  })

  it('a phone ending the game offline stays in the room until the end reaches the server', async () => {
    stored('online', atTurn(3))
    const fake = fakeServer({ [ROOM]: online(3) })
    const user = setup(fake)
    act(() => fake.setConnected(false))
    await endGame(user)
    expect(localStorage.getItem(SYNC_MODE_KEY)).toBe('online')
    await act(async () => fake.setConnected(true))
    expect(fake.rooms.get(ROOM)?.state.game.ended).toBe(true)
    expect(localStorage.getItem(SYNC_MODE_KEY)).toBe('offline')
  })

  it('blocks changes while the room opens, and leaving then goes on offline for good', async () => {
    const fake = fakeServer({}, { holdCreate: true, codes: ['N3W#'] })
    const user = setup(fake)
    await chooseNewGame(user, 'Online')
    await nextTurn(user)
    expect(turn()).toHaveAccessibleName('Tura 1 z 10')
    await openPanel(user)
    expect(within(panel()).getByRole('status')).toHaveTextContent(t('sync.opening'))
    await user.click(within(panel()).getByRole('button', { name: t('sync.leave') }))
    act(() => fake.answerCreate())
    await act(async () => {})
    expect(localStorage.getItem(SYNC_MODE_KEY)).toBe('offline')
    await nextTurn(user)
    expect(turn()).toHaveAccessibleName('Tura 2 z 10')
    expect(fake.rooms.get('N3W#')?.state.cards.turn).toBe(1)
  })
})

describe('A synced phone', () => {
  it('resets when another phone starts over in the room, and drops its hand', async () => {
    stored('online', atTurn(3))
    localStorage.setItem(MY_HAND_KEY, JSON.stringify([5]))
    localStorage.setItem(THEIR_HAND_KEY, JSON.stringify([6]))
    const fake = fakeServer({ [ROOM]: online(3) })
    const user = setup(fake)
    await cardsTab(user)
    expect(turn()).toHaveAccessibleName('Tura 3 z 10')
    act(() => fake.replace(ROOM, { state: newRoom(), updatedAt: Date.now() }))
    expect(turn()).toHaveAccessibleName('Tura 1 z 10')
    expect(JSON.parse(localStorage.getItem(MY_HAND_KEY)!)).toEqual([])
    expect(JSON.parse(localStorage.getItem(THEIR_HAND_KEY)!)).toEqual([])
  })

  it('sees only its own room', async () => {
    stored('online', atTurn(3))
    const fake = fakeServer({ [ROOM]: online(3), OTH3: online(3) })
    const user = setup(fake)
    await cardsTab(user)
    act(() => fake.replace('OTH3', online(8)))
    expect(turn()).toHaveAccessibleName('Tura 3 z 10')
    await nextTurn(user)
    expect(fake.rooms.get(ROOM)?.state.cards.turn).toBe(4)
    expect(fake.rooms.get('OTH3')?.state.cards.turn).toBe(8)
  })

  it('goes to the log and offline when the other phone ends the game', async () => {
    stored('online', atTurn(3))
    const fake = fakeServer({ [ROOM]: online(3) })
    const user = setup(fake)
    await cardsTab(user)
    const ended = roomReducer(atTurn(3), { target: 'game', action: { type: 'end' } })
    act(() => fake.replace(ROOM, { state: ended, updatedAt: Date.now() }))
    expect(within(header()).getByRole('button', { name: t('newGame') })).toBeInTheDocument()
    expect(screen.getByRole('tab', { name: t('tabs.log') })).toHaveAttribute('aria-selected', 'true')
    // The game is over: this phone leaves the room too, keeping the results.
    expect(localStorage.getItem(SYNC_MODE_KEY)).toBe('offline')
    expect(fake.open).toBe(false)
  })

  it('after a reload shows the last game at once, read-only until the server answers', async () => {
    stored('online', atTurn(4))
    const fake = fakeServer({ [ROOM]: online(6) }, { held: true })
    const user = setup(fake)
    await cardsTab(user)
    expect(turn()).toHaveAccessibleName('Tura 4 z 10')
    await nextTurn(user)
    expect(turn()).toHaveAccessibleName('Tura 4 z 10')
    act(() => fake.release())
    expect(turn()).toHaveAccessibleName('Tura 6 z 10')
    await nextTurn(user)
    expect(turn()).toHaveAccessibleName('Tura 7 z 10')
    expect(fake.rooms.get(ROOM)?.state.cards.turn).toBe(7)
  })

  it('says when its room is gone; once out, New Game → Online opens a new one', async () => {
    stored('online', atTurn(4))
    const fake = fakeServer({}, { codes: ['N3W#'] })
    const user = setup(fake)
    await openPanel(user)
    expect(within(panel()).getByRole('status')).toHaveTextContent(t('sync.missing'))
    await user.click(within(panel()).getByRole('button', { name: t('sync.leave') }))
    await cardsTab(user)
    expect(turn()).toHaveAccessibleName('Tura 4 z 10')
    await chooseNewGame(user, 'Online')
    // The code comes with the server's answer.
    await act(async () => {})
    expect(fake.created).toBe(1)
    expect(localStorage.getItem(ROOM_KEY)).toBe('N3W#')
  })

  it('from before rooms starts offline, keeping its game', async () => {
    stored('online', atTurn(4), null)
    const fake = fakeServer()
    const user = setup(fake)
    await cardsTab(user)
    expect(turn()).toHaveAccessibleName('Tura 4 z 10')
    expect(fake.opens).toBe(0)
  })
})

describe('The people panel', () => {
  it('on an offline phone finds a room by its code and joins after two taps', async () => {
    const fake = fakeServer({ [ROOM]: online(3, Date.now() - 2 * 60_000) })
    const user = setup(fake)
    await openPanel(user)
    expect(codeInput()).toHaveValue('')
    expect(fake.open).toBe(false)
    await typeCode(user, 'r#2a')
    expect(codeInput()).toHaveValue(ROOM)
    expect(within(panel()).getByText(t('sync.found', { turn: 3, ago: '2 min temu' }))).toBeInTheDocument()
    expect(within(panel()).getByText(t('sync.joinWarning'))).toBeInTheDocument()
    await user.click(within(panel()).getByRole('button', { name: t('sync.join') }))
    expect(localStorage.getItem(SYNC_MODE_KEY)).not.toBe('online')
    await user.click(within(panel()).getByRole('button', { name: t('sync.join') }))
    expect(localStorage.getItem(SYNC_MODE_KEY)).toBe('online')
    expect(localStorage.getItem(ROOM_KEY)).toBe(ROOM)
    expect(screen.getByText(t('sync.joined', { code: ROOM }))).toBeInTheDocument()
    await cardsTab(user)
    expect(turn()).toHaveAccessibleName('Tura 3 z 10')
    await nextTurn(user)
    expect(fake.rooms.get(ROOM)?.state.cards.turn).toBe(4)
  })

  it('joins the latest game in the room, not the one first shown', async () => {
    const fake = fakeServer({ [ROOM]: online(3) })
    const user = setup(fake)
    await typeCode(user, ROOM)
    await user.click(within(panel()).getByRole('button', { name: t('sync.join') }))
    act(() => fake.replace(ROOM, online(4)))
    await user.click(within(panel()).getByRole('button', { name: t('sync.join') }))
    await cardsTab(user)
    expect(turn()).toHaveAccessibleName('Tura 4 z 10')
  })

  it('says when there is no room with that code', async () => {
    const user = setup(fakeServer({ [ROOM]: online(3) }))
    await typeCode(user, 'ZZZZ')
    expect(within(panel()).getByText(t('sync.none', { code: 'ZZZZ' }))).toBeInTheDocument()
    expect(within(panel()).queryByRole('button', { name: t('sync.join') })).not.toBeInTheDocument()
  })

  it('turns down what cannot be a code without asking the server', async () => {
    const fake = fakeServer()
    const user = setup(fake)
    await typeCode(user, 'AB0D')
    expect(within(panel()).getByText(t('sync.badCode'))).toBeInTheDocument()
    expect(fake.opens).toBe(0)
  })

  it('offers no way into a room whose game has ended', async () => {
    const ended = online(4)
    ended.state = roomReducer(ended.state, { target: 'game', action: { type: 'end' } })
    const user = setup(fakeServer({ [ROOM]: ended }))
    await typeCode(user, ROOM)
    expect(within(panel()).getByText(t('sync.ended', { turn: 4 }))).toBeInTheDocument()
    expect(within(panel()).queryByRole('button', { name: t('sync.join') })).not.toBeInTheDocument()
  })

  it('takes Join away if the game ends between the two taps', async () => {
    const fake = fakeServer({ [ROOM]: online(3) })
    const user = setup(fake)
    await typeCode(user, ROOM)
    await user.click(within(panel()).getByRole('button', { name: t('sync.join') }))
    const game = fake.rooms.get(ROOM)!
    act(() => fake.replace(ROOM, { ...game, state: roomReducer(game.state, { target: 'game', action: { type: 'end' } }) }))
    expect(within(panel()).queryByRole('button', { name: t('sync.join') })).not.toBeInTheDocument()
    expect(localStorage.getItem(SYNC_MODE_KEY)).not.toBe('online')
  })

  it('gives up waiting for the server after CHECK_TIMEOUT_MS', async () => {
    const user = setup(fakeServer({ [ROOM]: online(2) }, { held: true }))
    await typeCode(user, ROOM)
    expect(within(panel()).getByText(t('sync.checking'))).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(CHECK_TIMEOUT_MS))
    expect(within(panel()).getByText(t('sync.unreachable'))).toBeInTheDocument()
  })

  it('on an offline phone closes the connection when it closes', async () => {
    const fake = fakeServer({ [ROOM]: online(2) })
    const user = setup(fake)
    await typeCode(user, ROOM)
    expect(fake.open).toBe(true)
    await closePanel(user)
    expect(fake.open).toBe(false)
  })

  it('on a synced phone shows the code, and leaving keeps the game, even without a connection', async () => {
    stored('online', atTurn(3))
    const fake = fakeServer({ [ROOM]: online(3) })
    const user = setup(fake)
    await cardsTab(user)
    act(() => fake.setConnected(false))
    await nextTurn(user)
    expect(turn()).toHaveAccessibleName('Tura 4 z 10')
    await openPanel(user)
    expect(within(panel()).getByTestId('room-code')).toHaveTextContent(ROOM)
    expect(within(panel()).getByRole('status')).toHaveTextContent(t('sync.disconnected'))
    await user.click(within(panel()).getByRole('button', { name: t('sync.leave') }))
    expect(localStorage.getItem(SYNC_MODE_KEY)).toBe('offline')
    expect(fake.open).toBe(false)
    expect(screen.getByText(t('sync.left'))).toBeInTheDocument()
    expect(turn()).toHaveAccessibleName('Tura 4 z 10')
    await nextTurn(user)
    expect(turn()).toHaveAccessibleName('Tura 5 z 10')
    // What waited for the connection never left this phone: Convex drops it when the client closes.
    expect(fake.rooms.get(ROOM)?.state.cards.turn).toBe(3)
  })

  it('offers the last room again to a phone that left it', async () => {
    stored('online', atTurn(3))
    const fake = fakeServer({ [ROOM]: online(3) })
    const user = setup(fake)
    await openPanel(user)
    await user.click(within(panel()).getByRole('button', { name: t('sync.leave') }))
    act(() => fake.replace(ROOM, online(5)))
    await openPanel(user)
    expect(codeInput()).toHaveValue(ROOM)
    expect(within(panel()).getByText(t('sync.found', { turn: 5, ago: 'przed chwilą' }))).toBeInTheDocument()
    await joinTwice(user)
    expect(localStorage.getItem(SYNC_MODE_KEY)).toBe('online')
    await cardsTab(user)
    expect(turn()).toHaveAccessibleName('Tura 5 z 10')
  })

  it('marks the icon with a green dot while online and connected, and a red cloud when the connection is lost', async () => {
    stored('online', atTurn(2))
    const fake = fakeServer({ [ROOM]: online(2) })
    const user = setup(fake)
    expect(screen.queryByTestId('sync-offline-mark')).not.toBeInTheDocument()
    expect(screen.getByTestId('sync-online-mark')).toBeInTheDocument()
    act(() => fake.setConnected(false))
    expect(screen.getByTestId('sync-offline-mark')).toBeInTheDocument()
    expect(screen.queryByTestId('sync-online-mark')).not.toBeInTheDocument()
    await openPanel(user)
    await user.click(within(panel()).getByRole('button', { name: t('sync.leave') }))
    expect(screen.queryByTestId('sync-offline-mark')).not.toBeInTheDocument()
    expect(screen.queryByTestId('sync-online-mark')).not.toBeInTheDocument()
  })
})
