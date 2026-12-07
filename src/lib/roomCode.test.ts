import { describe, expect, it } from 'vitest'
import { isRoomCode, makeRoomCode, normalizeRoomCode, ROOM_CODE_ALPHABET } from './roomCode'

describe('room codes', () => {
  it('are four signs from the alphabet', () => {
    for (let i = 0; i < 200; i++) expect(isRoomCode(makeRoomCode())).toBe(true)
    expect(makeRoomCode(() => 0)).toBe('AAAA')
    expect(makeRoomCode(() => 0.9999)).toBe('%%%%')
  })

  it('leave out signs that look alike', () => {
    for (const sign of '01IOL') expect(ROOM_CODE_ALPHABET).not.toContain(sign)
  })

  it('read what was typed in capitals, without spaces', () => {
    expect(normalizeRoomCode(' r#2 a ')).toBe('R#2A')
    expect(isRoomCode('R#2A')).toBe(true)
    expect(isRoomCode('r#2a')).toBe(false)
    expect(isRoomCode('AB0D')).toBe(false)
    expect(isRoomCode('ABC')).toBe(false)
    expect(isRoomCode('ABCDE')).toBe(false)
  })
})
