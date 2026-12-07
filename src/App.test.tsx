import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import indexHtml from '../index.html?raw'
import App from './App'
import { ITEM_HEIGHT, SETTLE_MS } from './components/WheelPicker'
import { t } from './test/t'
import { STORAGE_KEY } from './lib/game'
import { TAP_LOCK_MS } from './lib/useCooldown'
import { CONFIRM_TIMEOUT_MS } from './lib/useConfirmTap'

type User = ReturnType<typeof userEvent.setup>

const MINUS = '−'
const section = (name: string) => screen.getByRole('region', { name })
const header = () => screen.getByRole('banner')

function setup() {
  // Fake timers that still follow real time, so cooldowns can be skipped on demand.
  vi.useFakeTimers({ shouldAdvanceTime: true })
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime })
  const view = render(<App />)
  return { user, ...view }
}

/** Tap a checkmark button, then wait out its rest so it can be tapped again. */
async function submitRoll(user: User, button: HTMLElement) {
  await user.click(button)
  act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
}

/** End takes two taps: one to arm, one to confirm. */
async function endGame(user: User) {
  await user.click(within(header()).getByRole('button', { name: 'Zakończ grę' }))
  await user.click(within(header()).getByRole('button', { name: 'Zakończ grę' }))
}

/** + acts at once, then rests a moment: waited out so it can be tapped again. */
async function addFourOps(user: User, player: string) {
  await user.click(screen.getByRole('button', { name: t('fourOps.add', { side: player }) }))
  act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
}

async function startNewGame(user: User) {
  await user.click(within(header()).getByRole('button', { name: 'Nowa gra' }))
  await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: t('newGameDialog.start') }))
}

afterEach(() => {
  vi.useRealTimers()
})

describe('a fresh install', () => {
  it('opens on no game running: nothing can be recorded until New Game', async () => {
    localStorage.clear()
    const { user } = setup()
    expect(within(header()).queryByRole('button', { name: t('end') })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t('fourOps.add', { side: 'ZSRR' }) })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: t('success.submit', { side: 'ZSRR' }) })).toBeDisabled()
    expect(screen.getByRole('button', { name: t('dice.submit', { side: 'USA' }) })).toBeDisabled()
    // Nothing recorded: no results to show in the buttons' place.
    expect(screen.queryByRole('status', { name: t('success.resultFor', { side: 'ZSRR' }) })).not.toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: t('tabs.cards') }))
    expect(screen.getByRole('button', { name: t('cards.nextTurn') })).toBeDisabled()

    await startNewGame(user)
    expect(within(header()).getByRole('button', { name: t('end') })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t('cards.nextTurn') })).toBeEnabled()
    await user.click(screen.getByRole('tab', { name: t('tabs.log') }))
    expect(screen.getByRole('button', { name: t('success.submit', { side: 'ZSRR' }) })).toBeEnabled()
  })
})

describe('4 Ops Cards', () => {
  const count = (player: string) => screen.getByRole('status', { name: t('fourOps.count', { side: player }) })
  const plus = (player: string) => screen.getByRole('button', { name: t('fourOps.add', { side: player }) })
  const minus = (player: string) => screen.getByRole('button', { name: t('fourOps.remove', { side: player }) })

  it('starts at 0 for both players', () => {
    setup()
    expect(count('ZSRR')).toHaveTextContent('0')
    expect(count('USA')).toHaveTextContent('0')
  })

  it('increments with + and keeps players independent', async () => {
    const { user } = setup()
    await addFourOps(user, 'ZSRR')
    await addFourOps(user, 'ZSRR')
    await addFourOps(user, 'USA')
    expect(count('ZSRR')).toHaveTextContent('2')
    expect(count('USA')).toHaveTextContent('1')
  })

  it('disables − at 0', () => {
    setup()
    expect(minus('ZSRR')).toBeDisabled()
  })

  it('− takes one off at once, then rests for a moment', async () => {
    const { user } = setup()
    await addFourOps(user, 'USA')
    await addFourOps(user, 'USA')

    await user.click(minus('USA'))
    expect(count('USA')).toHaveTextContent('1')
    expect(minus('USA')).toBeDisabled()
    expect(plus('USA')).toBeEnabled()
    expect(minus('ZSRR')).toBeDisabled() // at zero, as before
    expect(screen.queryByText('Potwierdź?')).not.toBeInTheDocument()

    act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
    expect(minus('USA')).toBeEnabled()
  })

  it('+ adds one at once, then rests for a moment', async () => {
    const { user } = setup()
    await user.click(plus('ZSRR'))
    expect(count('ZSRR')).toHaveTextContent('1')
    expect(plus('ZSRR')).toBeDisabled()
    expect(plus('ZSRR')).toHaveClass('animate-rest') // dimmed, then easing back over the rest
    expect(plus('USA')).toBeEnabled()

    await user.click(plus('ZSRR')) // a double tap: the second lands on the resting button
    expect(count('ZSRR')).toHaveTextContent('1')

    act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
    expect(plus('ZSRR')).not.toHaveClass('animate-rest')
    await user.click(plus('ZSRR'))
    expect(count('ZSRR')).toHaveTextContent('2')

    act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
    await user.click(minus('ZSRR'))
    act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
    await user.click(minus('ZSRR')) // down to zero: it stays disabled, so it doesn't ease back
    expect(minus('ZSRR')).toBeDisabled()
    expect(minus('ZSRR')).not.toHaveClass('animate-rest')
  })
})

describe('wheel picker', () => {
  const wheel = () => screen.getByRole('listbox', { name: t('success.wheel') })
  const selected = () => within(wheel()).getByRole('option', { selected: true })

  it('selects an option when tapped', async () => {
    const { user } = setup()
    expect(selected()).toHaveTextContent('+1')
    await user.click(within(wheel()).getByRole('option', { name: '+4' }))
    expect(selected()).toHaveTextContent('+4')
  })

  it('moves with the arrow keys and stops at the ends', async () => {
    const { user } = setup()
    act(() => wheel().focus())
    await user.keyboard('{ArrowDown}')
    expect(selected()).toHaveTextContent(`${MINUS}1`)
    await user.keyboard('{Home}{ArrowUp}')
    expect(selected()).toHaveTextContent('+5')
    await user.keyboard('{End}{ArrowDown}')
    expect(selected()).toHaveTextContent(`${MINUS}5`)
  })

  it('selects the value the wheel settles on after scrolling', () => {
    vi.useFakeTimers()
    render(<App />)
    const list = wheel()
    // Values top to bottom: +5 +4 +3 +2 +1 −1 −2 −3 …; index 7 is −3.
    Object.defineProperty(list, 'scrollTop', { configurable: true, value: 7 * ITEM_HEIGHT })
    fireEvent.scroll(list)
    expect(selected()).toHaveTextContent('+1')

    act(() => vi.advanceTimersByTime(SETTLE_MS))
    expect(selected()).toHaveTextContent(`${MINUS}3`)
  })

  it('keeps a tapped option when a scroll was still settling', () => {
    vi.useFakeTimers()
    render(<App />)
    const list = wheel()
    let scrollTop = 0
    Object.defineProperty(list, 'scrollTop', {
      configurable: true,
      get: () => scrollTop,
      set: (v: number) => {
        scrollTop = v
      },
    })
    list.scrollTo = () => {} // smooth scroll: the position does not jump at once
    scrollTop = 7 * ITEM_HEIGHT
    fireEvent.scroll(list) // settle pending on −3
    fireEvent.click(within(list).getByRole('option', { name: '+4' }))

    act(() => vi.advanceTimersByTime(SETTLE_MS * 2))
    expect(selected()).toHaveTextContent('+4')
  })

  it('ignores scroll positions passed on the way to a tapped option', () => {
    vi.useFakeTimers()
    render(<App />)
    const list = wheel()
    let scrollTop = 4 * ITEM_HEIGHT // resting on +1
    Object.defineProperty(list, 'scrollTop', {
      configurable: true,
      get: () => scrollTop,
      set: (v: number) => {
        scrollTop = v
      },
    })
    list.scrollTo = () => {} // smooth scroll: the browser moves scrollTop over time
    fireEvent.click(within(list).getByRole('option', { name: '+5' }))
    expect(selected()).toHaveTextContent('+5')

    scrollTop = 2 * ITEM_HEIGHT // mid-animation, passing +3
    fireEvent.scroll(list)
    act(() => vi.advanceTimersByTime(SETTLE_MS))
    expect(selected()).toHaveTextContent('+5')

    scrollTop = 0 // arrived at +5
    fireEvent.scroll(list)
    act(() => vi.advanceTimersByTime(SETTLE_MS))
    expect(selected()).toHaveTextContent('+5')
  })

  it('follows a drag that pauses between rows and then moves on', () => {
    vi.useFakeTimers()
    render(<App />)
    const list = wheel()
    let scrollTop = 4 * ITEM_HEIGHT // resting on +1
    Object.defineProperty(list, 'scrollTop', {
      configurable: true,
      get: () => scrollTop,
      set: (v: number) => {
        scrollTop = v
      },
    })
    list.scrollTo = () => {} // the finger holds the wheel: a programmatic scroll does not move it
    fireEvent.touchStart(list)

    scrollTop = 2 * ITEM_HEIGHT + 5 // the finger pauses just past +3
    fireEvent.scroll(list)
    act(() => vi.advanceTimersByTime(SETTLE_MS))
    expect(selected()).toHaveTextContent('+3')

    scrollTop = 7 * ITEM_HEIGHT // and drags on to −3 before letting go
    fireEvent.scroll(list)
    act(() => vi.advanceTimersByTime(SETTLE_MS))
    expect(selected()).toHaveTextContent(`${MINUS}3`)
  })
})

describe('Success Rolls', () => {
  const pick = (user: User, label: string) =>
    user.click(
      within(screen.getByRole('listbox', { name: t('success.wheel') })).getByRole('option', { name: label }),
    )
  const confirm = (player: string) => screen.getByRole('button', { name: t('success.submit', { side: player }) })
  const log = (player: string) => screen.getByRole('list', { name: t('success.log', { side: player }) })
  const logged = (player: string) => within(log(player)).queryAllByRole('listitem').map((li) => li.textContent)

  it('explains the scoring in a popup behind the info button', async () => {
    const { user } = setup()
    const opener = within(section(t('success.title'))).getByRole('button', { name: t('successInfo.open') })
    await user.click(opener)
    const dialog = screen.getByRole('dialog', { name: t('successInfo.title') })
    expect(dialog).toHaveTextContent(t('successInfo.example'))
    await user.click(within(dialog).getByRole('button', { name: t('close') }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(opener).toHaveFocus()
  })

  it('explains Regular rolls in a popup of their own', async () => {
    const { user } = setup()
    await user.click(within(section(t('dice.title'))).getByRole('button', { name: t('diceInfo.open') }))
    expect(screen.getByRole('dialog', { name: t('diceInfo.title') })).toHaveTextContent(t('diceInfo.how'))
  })

  it('offers only −5…+5 without 0', () => {
    setup()
    const options = within(screen.getByRole('listbox', { name: t('success.wheel') }))
      .getAllByRole('option')
      .map((o) => o.textContent)
    expect(options).toEqual(['+5', '+4', '+3', '+2', '+1', ...[1, 2, 3, 4, 5].map((n) => `${MINUS}${n}`)])
  })

  it('adds the roll at once, then rests the checkmark for a moment', async () => {
    const { user } = setup()
    await pick(user, '+3')
    await user.click(confirm('ZSRR'))

    expect(logged('ZSRR')).toEqual(['+3'])
    expect(screen.getByText('Dodano +3')).toBeInTheDocument()
    expect(confirm('ZSRR')).toBeDisabled()
    expect(confirm('ZSRR')).toHaveTextContent('')
    expect(confirm('USA')).toBeEnabled() // the other side is unaffected

    await user.click(confirm('ZSRR')) // a double tap: the second lands on the resting button
    expect(logged('ZSRR')).toEqual(['+3'])

    act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
    await user.click(confirm('ZSRR'))
    expect(logged('ZSRR')).toEqual(['+3', '+3'])
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).rolls.success.ussr).toEqual([3, 3])
  })

  it('flashes each new log entry, even when the value repeats', async () => {
    const { user } = setup()
    await user.click(confirm('ZSRR')) // +1
    const first = within(log('ZSRR')).getByRole('listitem')
    expect(first).toHaveAttribute('data-new', 'true')

    act(() => vi.advanceTimersByTime(TAP_LOCK_MS))
    expect(first).toHaveAttribute('data-new', 'false')

    await user.click(confirm('ZSRR')) // +1 again
    const [older, newest] = within(log('ZSRR')).getAllByRole('listitem')
    expect(newest).not.toBe(first) // a fresh element, so its flash animation runs again
    expect(newest).toHaveTextContent('+1')
    expect(newest).toHaveAttribute('data-new', 'true')
    expect(older).toBe(first)
    expect(older).toHaveAttribute('data-new', 'false')
  })

  it('logs confirmed rolls but keeps the sum hidden until End', async () => {
    const { user } = setup()
    await pick(user, '+3')
    await submitRoll(user, confirm('ZSRR'))
    await pick(user, `${MINUS}5`)
    await submitRoll(user, confirm('ZSRR'))

    const entries = within(log('ZSRR')).getAllByRole('listitem').map((li) => li.textContent)
    expect(entries).toEqual(['+3', `${MINUS}5`]) // newest on the right
    expect(within(section(t('success.title'))).getByText('2 rzuty')).toBeInTheDocument()
    expect(screen.queryByRole('status', { name: t('success.resultFor', { side: 'ZSRR' }) })).not.toBeInTheDocument()
  })

  it('says there are no rolls yet before the first one', () => {
    setup()
    expect(within(section(t('success.title'))).getAllByText('Brak rzutów')).toHaveLength(2)
  })

  it('shows only the last 3 rolls in the log but counts them all', async () => {
    const { user } = setup()
    for (const label of ['+5', '+4', '+3', '+2', `${MINUS}1`]) {
      await pick(user, label)
      await submitRoll(user, confirm('ZSRR'))
    }

    const entries = within(log('ZSRR')).getAllByRole('listitem').map((li) => li.textContent)
    expect(entries).toEqual(['+3', '+2', `${MINUS}1`]) // oldest of the last 3 on the left, newest on the right
    expect(within(section(t('success.title'))).getByText('Ostatnie 3 rzuty:')).toBeInTheDocument()
    expect(within(section(t('success.title'))).getByText('5 rzutów')).toBeInTheDocument()

    await endGame(user)
    expect(screen.getByRole('status', { name: t('success.resultFor', { side: 'ZSRR' }) })).toHaveTextContent('+13')
  })

  it('shares one wheel between the players, each button adding its value to its own side', async () => {
    const { user } = setup()
    expect(within(section(t('success.title'))).getAllByRole('listbox')).toHaveLength(1)
    await pick(user, '+3')
    await submitRoll(user, confirm('USA'))
    await submitRoll(user, confirm('ZSRR'))
    await pick(user, `${MINUS}2`)
    await submitRoll(user, confirm('USA'))
    expect(logged('ZSRR')).toEqual(['+3'])
    expect(logged('USA')).toEqual(['+3', `${MINUS}2`])
  })

  it('reveals each player sum on End', async () => {
    const { user } = setup()
    await pick(user, '+3')
    await submitRoll(user, confirm('ZSRR'))
    await pick(user, `${MINUS}1`)
    await submitRoll(user, confirm('ZSRR'))
    await pick(user, `${MINUS}4`)
    await submitRoll(user, confirm('USA'))

    await endGame(user)
    expect(screen.getByRole('status', { name: t('success.resultFor', { side: 'ZSRR' }) })).toHaveTextContent('+2')
    expect(screen.getByRole('status', { name: t('success.resultFor', { side: 'USA' }) })).toHaveTextContent(`${MINUS}4`)
  })
})

describe('Dice EV', () => {
  const pick = (user: User, label: string) =>
    user.click(within(screen.getByRole('listbox', { name: t('dice.wheel') })).getByRole('option', { name: label }))
  const add = (player: string) => screen.getByRole('button', { name: t('dice.submit', { side: player }) })

  it('offers 6 to 1, highest on top', () => {
    setup()
    const options = within(screen.getByRole('listbox', { name: t('dice.wheel') }))
      .getAllByRole('option')
      .map((o) => o.textContent)
    expect(options).toEqual(['6', '5', '4', '3', '2', '1'])
  })

  it('uses the same checkmark button as Success Rolls, with no text', () => {
    setup()
    const buttons = [
      add('ZSRR'),
      add('USA'),
      screen.getByRole('button', { name: t('success.submit', { side: 'ZSRR' }) }),
      screen.getByRole('button', { name: t('success.submit', { side: 'USA' }) }),
    ]
    for (const button of buttons) {
      expect(button).toHaveTextContent('')
      expect(button.querySelector('svg')).toBeInTheDocument()
    }
    expect(add('ZSRR').className.replaceAll('ussr', 'X')).toBe(
      screen.getByRole('button', { name: t('success.submit', { side: 'ZSRR' }) }).className.replaceAll('ussr', 'X'),
    )
  })

  it('stores added rolls and reveals the average on End', async () => {
    const { user } = setup()
    await pick(user, '6')
    await submitRoll(user, add('USA'))
    await pick(user, '3')
    await submitRoll(user, add('USA'))
    await submitRoll(user, add('USA')) // 3 again
    expect(screen.queryByRole('status', { name: t('dice.resultFor', { side: 'USA' }) })).not.toBeInTheDocument()

    await endGame(user)
    expect(screen.getByRole('status', { name: t('dice.resultFor', { side: 'USA' }) })).toHaveTextContent('4,00')
    expect(screen.getByRole('status', { name: t('dice.resultFor', { side: 'ZSRR' }) })).toHaveTextContent('—')
  })

  it('keeps Dice EV separate from Success Rolls', async () => {
    const { user } = setup()
    await submitRoll(user, add('ZSRR'))
    await endGame(user)
    expect(screen.getByRole('status', { name: t('success.resultFor', { side: 'ZSRR' }) })).toHaveTextContent('0')
  })
})

describe('header: End and New Game', () => {
  const opsCount = (player: string) => screen.getByRole('status', { name: t('fourOps.count', { side: player }) })

  async function playSomeRounds(user: User) {
    await addFourOps(user, 'ZSRR')
    await addFourOps(user, 'ZSRR')
    await submitRoll(user, screen.getByRole('button', { name: t('success.submit', { side: 'USA' }) })) // +1
    await submitRoll(user, screen.getByRole('button', { name: t('dice.submit', { side: 'USA' }) })) // 4
  }

  it('names the app and holds the End button', () => {
    setup()
    expect(within(header()).getByRole('heading', { level: 1 })).toHaveTextContent(/^Zimna Wojna$/)
    expect(screen.getAllByRole('button', { name: 'Zakończ grę' })).toHaveLength(1)
    expect(within(header()).getByRole('button', { name: 'Zakończ grę' })).toBeInTheDocument()
    expect(screen.queryByRole('contentinfo')).not.toBeInTheDocument()
  })

  it('asks for confirmation before ending', async () => {
    const { user } = setup()
    await playSomeRounds(user)
    const end = within(header()).getByRole('button', { name: 'Zakończ grę' })

    expect(end).not.toHaveClass('bg-danger')
    await user.click(end)
    expect(end).toHaveAttribute('data-armed', 'true')
    expect(end).toHaveClass('bg-danger')
    expect(within(header()).getByText('Potwierdź?')).toBeVisible()
    expect(screen.queryByRole('status', { name: t('success.resultFor', { side: 'USA' }) })).not.toBeInTheDocument()

    await user.click(end)
    expect(screen.getByRole('status', { name: t('success.resultFor', { side: 'USA' }) })).toHaveTextContent('+1')
    expect(screen.getByRole('status', { name: t('dice.resultFor', { side: 'USA' }) })).toHaveTextContent('4,00')
  })

  it('cancels a pending End after a timeout', () => {
    vi.useFakeTimers()
    render(<App />)
    fireEvent.click(within(header()).getByRole('button', { name: 'Zakończ grę' }))
    act(() => vi.advanceTimersByTime(CONFIRM_TIMEOUT_MS))
    expect(within(header()).getByRole('button', { name: 'Zakończ grę' })).toHaveAttribute('data-armed', 'false')

    fireEvent.click(within(header()).getByRole('button', { name: 'Zakończ grę' }))
    expect(screen.queryByRole('status', { name: t('success.resultFor', { side: 'USA' }) })).not.toBeInTheDocument()
  })

  it('swaps End for New Game and locks the trackers', async () => {
    const { user } = setup()
    await playSomeRounds(user)
    await endGame(user)

    expect(within(header()).queryByRole('button', { name: 'Zakończ grę' })).not.toBeInTheDocument()
    expect(within(header()).getByRole('button', { name: 'Nowa gra' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t('fourOps.add', { side: 'ZSRR' }) })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t('fourOps.remove', { side: 'ZSRR' }) })).not.toBeInTheDocument()
    // The results stand where the confirm buttons were.
    expect(screen.queryByRole('button', { name: t('success.submit', { side: 'USA' }) })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: t('dice.submit', { side: 'USA' }) })).not.toBeInTheDocument()
    // The wheels lock too: greyed out, and a tap on another value does nothing.
    const wheel = screen.getByRole('listbox', { name: t('dice.wheel') })
    expect(wheel).toHaveAttribute('aria-disabled', 'true')
    await user.click(within(wheel).getByRole('option', { name: '6' }))
    expect(within(wheel).getByRole('option', { selected: true })).toHaveTextContent('4')
    // The four-ops counts and each summary stay at full strength.
    expect(opsCount('ZSRR')).toHaveTextContent('2')
    expect(screen.getByRole('status', { name: t('success.resultFor', { side: 'USA' }) })).toHaveTextContent('+1')
  })

  it('resets everything on a single New Game tap', async () => {
    const { user } = setup()
    await playSomeRounds(user)
    await endGame(user)
    expect(opsCount('ZSRR')).toHaveTextContent('2')

    await startNewGame(user)
    expect(screen.queryByText('Potwierdź?')).not.toBeInTheDocument()
    await user.click(within(header()).getByRole('tab', { name: 'Dziennik' }))
    expect(opsCount('ZSRR')).toHaveTextContent('0')
    expect(screen.getAllByText('Brak rzutów')).toHaveLength(4)
    expect(screen.queryByRole('status', { name: t('success.resultFor', { side: 'USA' }) })).not.toBeInTheDocument()
    expect(within(header()).getByRole('button', { name: 'Zakończ grę' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: t('fourOps.add', { side: 'ZSRR' }) })).toBeEnabled()
  })
})

describe('header: End and New Game switch tabs', () => {
  const selected = () => within(header()).getByRole('tab', { selected: true })

  it('ending moves to Dziennik, a new game to Karty', async () => {
    const { user } = setup()
    await user.click(within(header()).getByRole('tab', { name: 'Karty' }))
    await endGame(user)
    expect(selected()).toHaveAccessibleName('Dziennik')

    await startNewGame(user)
    expect(selected()).toHaveAccessibleName('Karty')
  })
})

describe('header tabs', () => {
  const tab = (name: string) => within(header()).getByRole('tab', { name })

  it('opens on Dziennik with the game log', () => {
    setup()
    expect(within(header()).getAllByRole('tab').map((t) => t.getAttribute('aria-label'))).toEqual(['Karty', 'Dziennik'])
    expect(tab('Karty')).toHaveTextContent('') // icon only

    expect(tab('Dziennik')).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('tabpanel', { name: 'Dziennik' })).toContainElement(section(t('fourOps.title')))
  })

  it('switches to Karty and hides the log', async () => {
    const { user } = setup()
    await user.click(tab('Karty'))
    expect(tab('Karty')).toHaveAttribute('aria-selected', 'true')
    expect(tab('Dziennik')).toHaveAttribute('aria-selected', 'false')
    expect(screen.getByRole('tabpanel', { name: 'Karty' })).toBeVisible()
    expect(screen.queryByRole('region', { name: t('fourOps.title') })).not.toBeInTheDocument()
  })

  it('toggles when the selected tab is tapped', async () => {
    const { user } = setup()
    await user.click(tab('Dziennik'))
    expect(tab('Karty')).toHaveAttribute('aria-selected', 'true')
    await user.click(tab('Karty'))
    expect(tab('Dziennik')).toHaveAttribute('aria-selected', 'true')
  })

  it('keeps the log as it was after a round trip', async () => {
    const { user } = setup()
    const wheel = () => screen.getByRole('listbox', { name: t('success.wheel') })
    await user.click(within(wheel()).getByRole('option', { name: '+4' }))
    await user.click(tab('Karty'))
    await user.click(tab('Dziennik'))
    expect(within(wheel()).getByRole('option', { selected: true })).toHaveTextContent('+4')
  })

  it('moves between tabs with the arrow keys', async () => {
    const { user } = setup()
    act(() => tab('Dziennik').focus())
    await user.keyboard('{ArrowLeft}')
    expect(tab('Karty')).toHaveFocus()
    expect(tab('Karty')).toHaveAttribute('aria-selected', 'true')
    await user.keyboard('{ArrowLeft}')
    expect(tab('Dziennik')).toHaveFocus()
  })
})

describe('footer: Wywieranie presji', () => {
  it('opens the odds table from the footer and closes it with a tap outside', async () => {
    const { user } = setup()
    const opener = within(screen.getByRole('tabpanel', { name: 'Dziennik' })).getByRole('button', { name: 'Wywieranie presji' })
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await user.click(opener)
    const sheet = screen.getByRole('dialog', { name: 'Wywieranie presji' })
    const tabs = within(sheet).getAllByRole('tab')
    expect(tabs.map((tab) => tab.textContent)).toEqual(['−4', '−3', '−2', '−1', '0', '+1', '+2', '+3', '+4'])
    expect(within(sheet).getByRole('tab', { name: 'Modyfikator: 0' })).toHaveAttribute('aria-selected', 'true')
    const panel = () => within(sheet).getByRole('tabpanel')
    expect(panel()).toHaveAccessibleName('Modyfikator: 0')
    expect(within(panel()).getAllByRole('row')[1]).toHaveTextContent('≥142 %66 %80 %88 %')
    await user.click(within(sheet).getByRole('tab', { name: 'Modyfikator: −4' }))
    expect(panel()).toHaveAccessibleName('Modyfikator: −4')
    expect(within(panel()).getAllByRole('row')[2]).toHaveTextContent('≥2----')
    await user.click(within(sheet).getByRole('tab', { name: 'Modyfikator: +4' }))
    expect(within(panel()).getAllByRole('row')[5]).toHaveTextContent('≥542 %85 %97 %100 %')
    expect(within(sheet).queryByRole('button')).not.toBeInTheDocument() // no close button
    await user.click(sheet.previousElementSibling as HTMLElement)
    expect(opener).toHaveAttribute('aria-expanded', 'false')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})

describe('footer: only in the log', () => {
  it('hides Wywieranie presji on the Karty tab', async () => {
    const { user } = setup()
    expect(screen.getByRole('button', { name: 'Wywieranie presji' })).toBeInTheDocument()
    await user.click(screen.getByRole('tab', { name: 'Karty' }))
    expect(screen.queryByRole('button', { name: 'Wywieranie presji' })).not.toBeInTheDocument()
  })
})

describe('Polish interface', () => {
  it('shows every label in Polish', async () => {
    const { user } = setup()
    for (const text of ['Karty 4 PO', 'Rzuty na sukces', 'Zwykłe rzuty']) {
      expect(screen.getByText(text)).toBeInTheDocument()
    }
    expect(screen.getByRole('button', { name: 'Zakończ grę' })).toBeInTheDocument()
    // The card list (in the hidden Karty panel) has side labels of its own.
    const log = within(screen.getByRole('tabpanel', { name: 'Dziennik' }))
    expect(log.getAllByText('ZSRR')).toHaveLength(3)
    expect(log.getAllByText('USA')).toHaveLength(3)
    expect(screen.getAllByText('0 rzutów')).toHaveLength(4)
    expect(screen.getAllByText('Brak rzutów')).toHaveLength(4)
    expect(screen.getAllByText('Ostatnie 3 rzuty:')).toHaveLength(2) // one caption shared by both players

    await submitRoll(user, screen.getByRole('button', { name: t('dice.submit', { side: 'USA' }) }))
    expect(screen.getAllByText('Brak rzutów')).toHaveLength(3)
    await endGame(user)
    expect(screen.getAllByText('Suma')).toHaveLength(2)
    expect(screen.getAllByText('Średnia')).toHaveLength(2)
    expect(screen.getByRole('button', { name: 'Nowa gra' })).toBeInTheDocument()
  })

  it('declares the page language as Polish', () => {
    expect(indexHtml).toContain('<html lang="pl">')
  })
})

describe('saved progress', () => {
  it('restores the game after a reload', async () => {
    const { user, unmount } = setup()
    await addFourOps(user, 'USA')
    await user.click(
      within(screen.getByRole('listbox', { name: t('success.wheel') })).getByRole('option', { name: '+4' }),
    )
    await submitRoll(user, screen.getByRole('button', { name: t('success.submit', { side: 'ZSRR' }) }))
    unmount()

    setup()
    expect(screen.getByRole('status', { name: t('fourOps.count', { side: 'USA' }) })).toHaveTextContent('1')
    expect(within(screen.getByRole('list', { name: t('success.log', { side: 'ZSRR' }) })).getByRole('listitem')).toHaveTextContent(
      '+4',
    )
  })

  it('restores an ended game with its results and New Game', async () => {
    const { user, unmount } = setup()
    await submitRoll(user, screen.getByRole('button', { name: t('dice.submit', { side: 'ZSRR' }) }))
    await endGame(user)
    unmount()

    setup()
    expect(screen.getByRole('status', { name: t('dice.resultFor', { side: 'ZSRR' }) })).toHaveTextContent('4,00')
    expect(within(header()).getByRole('button', { name: 'Nowa gra' })).toBeInTheDocument()
  })

  it('stays fresh after New Game and a reload', async () => {
    const { user, unmount } = setup()
    await addFourOps(user, 'USA')
    await endGame(user)
    await startNewGame(user)
    unmount()

    setup()
    expect(screen.getByRole('status', { name: t('fourOps.count', { side: 'USA' }) })).toHaveTextContent('0')
    expect(within(header()).getByRole('button', { name: 'Zakończ grę' })).toBeInTheDocument()
  })

  it('starts fresh when the saved game is unreadable', () => {
    localStorage.setItem(STORAGE_KEY, '{not json')
    setup()
    expect(screen.getByRole('status', { name: t('fourOps.count', { side: 'ZSRR' }) })).toHaveTextContent('0')
  })
})

describe('Last move', () => {
  const lastMove = (text: string) => within(header()).getByRole('status', { name: text })
  const undoLast = () => within(header()).getByRole('button', { name: /^Cofnij: / })
  const submit = (player: string) => screen.getByRole('button', { name: t('dice.submit', { side: player }) })
  const diceLog = (player: string) => screen.getByRole('list', { name: t('dice.log', { side: player }) })

  it('shows a roll from either track and takes it back, with no time limit', async () => {
    const { user } = setup()
    await submitRoll(user, submit('USA'))
    expect(lastMove(`${t('dice.wheel')}: USA 4`)).toBeInTheDocument()
    act(() => vi.advanceTimersByTime(60_000))
    await user.click(undoLast())
    expect(within(diceLog('USA')).queryAllByRole('listitem')).toHaveLength(0)
    expect(lastMove(t('cards.noLastAction'))).toBeInTheDocument()
  })

  it('flashes a new move in, even a repeat of the last one, but not one taken back', async () => {
    const { user } = setup()
    const flash = () => within(header()).getByRole('region', { name: t('cards.lastAction') })
    await submitRoll(user, submit('USA'))
    const first = flash()
    expect(first).toHaveAttribute('data-flash', 'true')
    expect(first).toHaveClass('animate-move-flash')

    for (let i = 0; i < 3; i++) await submitRoll(user, submit('USA')) // the same roll: still a new move each time
    expect(flash()).not.toBe(first)
    const repeated = flash()
    await submitRoll(user, submit('USA'))
    expect(flash()).not.toBe(repeated)

    const beforeUndo = flash()
    await user.click(undoLast())
    expect(lastMove(`${t('dice.wheel')}: USA 4`)).toBeInTheDocument()
    expect(flash()).toBe(beforeUndo) // the move before it shows without a flash
  })

  it('shows a 4 Ops count moved by hand and takes it back', async () => {
    const { user } = setup()
    await addFourOps(user, 'ZSRR')
    expect(lastMove(`${t('fourOps.title')}: ZSRR +1`)).toBeInTheDocument()
    await user.click(undoLast())
    expect(screen.getByRole('status', { name: t('fourOps.count', { side: 'ZSRR' }) })).toHaveTextContent('0')
  })

  it('takes back two moves in a row, then shows the third with its undo off', async () => {
    const { user } = setup()
    await addFourOps(user, 'USA')
    await submitRoll(user, submit('ZSRR'))
    await submitRoll(user, submit('USA'))
    await user.click(undoLast())
    expect(lastMove(`${t('dice.wheel')}: ZSRR 4`)).toBeInTheDocument()
    await user.click(undoLast())
    expect(lastMove(`${t('fourOps.title')}: USA +1`)).toBeInTheDocument()
    expect(within(header()).queryByRole('button', { name: /^Cofnij: / })).not.toBeInTheDocument()
    expect(screen.getByRole('status', { name: t('fourOps.count', { side: 'USA' }) })).toHaveTextContent('1')
  })

  it('cannot take a move back once the game has ended', async () => {
    const { user } = setup()
    await submitRoll(user, submit('USA'))
    await endGame(user)
    expect(within(header()).queryByRole('button', { name: /^Cofnij: / })).not.toBeInTheDocument()
  })
})

