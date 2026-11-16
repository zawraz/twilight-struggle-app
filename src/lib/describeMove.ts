import { copy } from '../copy'
import { ASK_NOT, isReveal, TEHRAN } from './cardGame'
import { CARDS } from './cards'
import { PLAYERS, type PlayerId } from './players'
import type { Move } from './room'
import { formatSigned } from './stats'

export const nameOf = (id: number) => CARDS.find((card) => card.id === id)?.name ?? ''
export const sideOf = (player: PlayerId) => PLAYERS.find((p) => p.id === player)!.label
export const formatRoll = (last: Extract<Move, { type: 'roll' }>) =>
  last.track === 'success' ? formatSigned(last.value) : String(last.value)

/** What an event's picker did, as it reads after the card's name. */
export function eventDetail(last: Extract<Move, { type: 'event' }>): string {
  const n = last.picked.length
  if (last.id === TEHRAN) return copy.cards.tehran(n, last.back)
  if (last.id === ASK_NOT) return last.back > 0 ? copy.cards.drewReshuffled(n, last.back) : copy.cards.drewWithout(n)
  if (isReveal(last.id)) return copy.cards.seenInHand(n)
  return n > 0 ? copy.cards.toHand(nameOf(last.picked[0])) : copy.cards.nothingTaken
}

/** The whole last action in words: what a screen reader hears and what the undo button names. */
export function describeLast(last: Move): string {
  switch (last.type) {
    case 'turn':
      return `${copy.cards.nextTurn}: ${copy.cards.turnOf(last.turn)}`
    case 'roll':
      return `${copy[last.track].wheel}: ${sideOf(last.player)} ${formatRoll(last)}`
    case 'fourOps':
      return `${copy.fourOps.title}: ${sideOf(last.player)} ${formatSigned(last.by)}`
    case 'event':
      return `${nameOf(last.id)}: ${eventDetail(last)}`
    case 'card': {
      const text = copy.cards.changed(nameOf(last.id), copy.cards.state[last.state])
      return last.by ? copy.fourOps.playedBy(text, sideOf(last.by)) : text
    }
  }
}
