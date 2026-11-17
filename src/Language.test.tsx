import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import App from './App'
import { LANGUAGE_STORAGE_KEY } from './i18n'

async function openFilters() {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('tab', { name: 'Karty' }))
  await user.click(screen.getByRole('button', { name: 'Filtry' }))
  return user
}

describe('language', () => {
  it('switches every text and every card name to English from the filter panel', async () => {
    const user = await openFilters()
    const language = screen.getByRole('group', { name: 'Język' })
    expect(within(language).getByRole('button', { name: 'Polski' })).toHaveAttribute('aria-pressed', 'true')

    await user.click(within(language).getByRole('button', { name: 'English' }))

    expect(screen.getByRole('tab', { name: 'Cards' })).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('status', { name: 'Turn 1 of 10' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Language' })).toBeInTheDocument()
    expect(screen.getByRole('group', { name: 'Side' })).toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Cards' })
    expect(within(list).getByText('Romanian Abdication')).toBeInTheDocument()
    expect(within(list).queryByText('Michał I Rumuński Abdykuje')).not.toBeInTheDocument()
    expect(within(list).getAllByLabelText('scoring card').length).toBeGreaterThan(0)
    expect(document.documentElement.lang).toBe('en')
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('en')
  })

  it('sorts cards of one value by their English names in English', async () => {
    const user = await openFilters()
    await user.click(screen.getByRole('button', { name: 'English' }))
    await user.click(screen.getByRole('button', { name: 'One screen' }))
    const names = within(screen.getByRole('list', { name: 'Cards' }))
      .getAllByRole('listitem')
      .map((li) => li.textContent ?? '')
    const blockade = names.findIndex((text) => text.startsWith('Blockade'))
    const trumanDoctrine = names.findIndex((text) => text.startsWith('Truman Doctrine'))
    // All 1 Ops. In Polish, Utworzenie CIA sorts after Doktryna Trumana; in English, CIA Created comes first.
    const cia = names.findIndex((text) => text.startsWith('CIA Created'))
    expect(blockade).toBeLessThan(cia)
    expect(cia).toBeLessThan(trumanDoctrine)
  })

  it('switches back to Polish', async () => {
    const user = await openFilters()
    await user.click(screen.getByRole('button', { name: 'English' }))
    await user.click(screen.getByRole('button', { name: 'Polski' }))
    expect(screen.getByRole('tab', { name: 'Karty' })).toBeInTheDocument()
    expect(within(screen.getByRole('list', { name: 'Karty' })).getByText('Blokada')).toBeInTheDocument()
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe('pl')
  })
})
