import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, beforeEach } from 'vitest'
import i18n from '../i18n'
import { newGame, STORAGE_KEY } from '../lib/game'

// Every test starts on a game just begun, in Polish; a test of a fresh install clears the storage itself.
beforeEach(async () => {
  await i18n.changeLanguage('pl')
  localStorage.clear()
  localStorage.setItem(STORAGE_KEY, JSON.stringify(newGame()))
})
afterEach(() => cleanup())
