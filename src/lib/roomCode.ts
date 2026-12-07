/**
 * Room codes: four signs read out across the table and typed on the other phone. Letters, digits
 * and a few signs from a phone keyboard's first symbol page, leaving out look-alikes (0/O, 1/I/L).
 */
export const ROOM_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789#@&+=?!%'
export const ROOM_CODE_LENGTH = 4

/** A random code; `random` returns a number in [0, 1), as Math.random does. */
export function makeRoomCode(random: () => number = Math.random): string {
  let code = ''
  for (let i = 0; i < ROOM_CODE_LENGTH; i++) code += ROOM_CODE_ALPHABET[Math.floor(random() * ROOM_CODE_ALPHABET.length)]
  return code
}

/** What was typed, as a code: capitals, no spaces. */
export const normalizeRoomCode = (typed: string): string => typed.replace(/\s+/g, '').toUpperCase()

/** Whether this is a code a room could have. */
export function isRoomCode(code: string): boolean {
  return code.length === ROOM_CODE_LENGTH && [...code].every((sign) => ROOM_CODE_ALPHABET.includes(sign))
}
