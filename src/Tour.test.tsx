import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { cardNameById } from './lib/cards'
import { t } from './test/t'
import { DECOLONIZATION, TRUMAN_DOCTRINE } from './tour/script'

/** What the phone keeps, read back: the real game saves itself again when it comes back, keys in another order. */
const snapshot = () => Object.fromEntries(Object.keys(localStorage).map((key) => [key, JSON.parse(localStorage.getItem(key)!) as unknown]))
const coach = () => screen.getByTestId('coach')
const stepText = (id: string, card?: number) =>
  t(`tour.steps.${id}` as 'tour.steps.welcome', { card: card === undefined ? '' : cardNameById(card) })
const $ = (selector: string) => {
  const found = document.querySelector<HTMLElement>(selector)
  if (!found) throw new Error(`Nothing at ${selector}`)
  return found
}
const row = (id: number) => `[data-tour="list"] li[data-card="${id}"]`

async function waitForStep(id: string, card?: number) {
  await waitFor(() => expect(within(coach()).getByRole('status')).toHaveTextContent(stepText(id, card)))
}

describe('the guide', () => {
  it('plays a game of its own, leaving the real one as it was', async () => {
    const user = userEvent.setup()
    render(<App />)
    const before = snapshot()

    await user.click(screen.getByRole('button', { name: t('tour.open') }))
    await waitForStep('welcome')
    await user.click(within(coach()).getByRole('button', { name: t('tour.next') }))

    await waitForStep('startNew')
    await user.click($('[data-tour="game-action"]'))
    await waitForStep('pickOffline')
    await user.click($('[data-tour="new-offline"]'))

    await waitForStep('turnDeck')
    await user.click(within(coach()).getByRole('button', { name: t('tour.next') }))
    await waitForStep('openSettings')
    await user.click($('[data-tour="settings"]'))
    await waitForStep('closeSettings')
    await user.click($('[data-tour="settings"]'))
    await waitForStep('counts')
    await user.click(within(coach()).getByRole('button', { name: t('tour.next') }))

    await waitForStep('tapCard', DECOLONIZATION)
    // The wrong card: taken back at once, with a word to try again.
    await user.click($(`${row(TRUMAN_DOCTRINE)} button`))
    await user.click(within($(row(TRUMAN_DOCTRINE))).getByRole('button', { name: t('cards.remove', { name: cardNameById(TRUMAN_DOCTRINE) }) }))
    await waitFor(() => expect(within(coach()).getByRole('alert')).toHaveTextContent(t('tour.retry')))
    await waitFor(() => expect($(row(TRUMAN_DOCTRINE))).toHaveAttribute('data-state', 'available'))

    await user.click($(`${row(DECOLONIZATION)} button`))
    await waitForStep('discardCard')
    await user.click($(`${row(DECOLONIZATION)} [data-tour="discard"]`))
    await waitForStep('swipeRemove', TRUMAN_DOCTRINE)

    // Nothing of the guide's game reached the phone's storage.
    expect(snapshot()).toEqual(before)

    await user.click(within(coach()).getByRole('button', { name: t('tour.exit') }))
    expect(screen.queryByTestId('coach')).not.toBeInTheDocument()
    // The real game is back: still running, nothing discarded.
    expect(screen.getByRole('button', { name: t('end') })).toBeInTheDocument()
    expect($(row(DECOLONIZATION))).toHaveAttribute('data-state', 'available')
    expect(snapshot()).toEqual(before)
  })
})
