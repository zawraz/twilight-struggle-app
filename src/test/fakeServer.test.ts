import { describe, expect, it } from 'vitest'
import { newRoom, roomReducer } from '../lib/room'
import type { OnlineGame } from '../lib/syncServer'
import { fakeServer } from './fakeServer'

const listener = () => {
  const games: (OnlineGame | null)[] = []
  return { games, onGame: (g: OnlineGame | null) => games.push(g), onConnected: () => {} }
}

describe('fakeServer', () => {
  it('opens on first watch and closes after the last stop', () => {
    const fake = fakeServer()
    const stopA = fake.watch('ABCD', listener())
    const stopB = fake.watch('WXYZ', listener())
    expect(fake.opens).toBe(1)
    expect(fake.open).toBe(true)
    stopA()
    expect(fake.open).toBe(true)
    stopB()
    expect(fake.open).toBe(false)
  })

  it('dispatch updates the listeners of that room only', async () => {
    const fake = fakeServer({ ABCD: { state: newRoom(), updatedAt: 0 }, WXYZ: { state: newRoom(), updatedAt: 0 } })
    const a = listener()
    const b = listener()
    fake.watch('ABCD', a)
    fake.watch('WXYZ', b)
    await fake.dispatch('ABCD', { target: 'cards', action: { type: 'nextTurn' } })
    expect(a.games.at(-1)?.state.cards.turn).toBe(2)
    expect(b.games).toHaveLength(1)
  })

  it('create opens a room under the next code; restart replaces its game with a fresh one', async () => {
    const fake = fakeServer({}, { codes: ['AB#2'] })
    const code = await fake.create(false)
    expect(code).toBe('AB#2')
    await fake.dispatch(code, { target: 'cards', action: { type: 'nextTurn' } })
    expect(fake.rooms.get(code)?.state).toEqual(roomReducer(newRoom(), { target: 'cards', action: { type: 'nextTurn' } }))
    await fake.restart(code, true)
    expect(fake.rooms.get(code)?.state).toEqual(newRoom(true))
  })

  it('held listeners hear nothing until released', () => {
    const fake = fakeServer({ ABCD: { state: newRoom(), updatedAt: 0 } }, { held: true })
    const a = listener()
    fake.watch('ABCD', a)
    expect(a.games).toEqual([])
    fake.release()
    expect(a.games).toHaveLength(1)
  })
})
