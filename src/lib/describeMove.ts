import i18n from '../i18n'
import { ASK_NOT, isReveal, TEHRAN } from './cardGame'
import { cardNameById } from './cards'
import type { PlayerId } from './players'
import type { Move } from './room'
import { formatSigned } from './stats'

// Read in the app's language at the moment they are called: a component re-renders on a language change.
const t = i18n.t.bind(i18n)

export const nameOf = (id: number) => cardNameById(id)
export const sideOf = (player: PlayerId) => t(`sides.${player}`)
export const formatRoll = (last: Extract<Move, { type: 'roll' }>) =>
  last.track === 'success' ? formatSigned(last.value) : String(last.value)

/** What an event's picker did, as it reads after the card's name. */
export function eventDetail(last: Extract<Move, { type: 'event' }>): string {
  const n = last.picked.length
  if (last.id === TEHRAN)
    return last.back > 0 ? t('cards.tehranReshuffled', { count: n, back: last.back }) : t('cards.tehran', { count: n })
  if (last.id === ASK_NOT)
    return last.back > 0 ? t('cards.drewReshuffled', { count: n, back: last.back }) : t('cards.drewWithout', { count: n })
  if (isReveal(last.id)) return t('cards.seenInHand', { count: n })
  return n > 0 ? t('cards.toHand', { name: nameOf(last.picked[0]) }) : t('cards.nothingTaken')
}

/** The whole last action in words: what a screen reader hears and what the undo button names. */
export function describeLast(last: Move): string {
  switch (last.type) {
    case 'turn':
      return `${t('cards.nextTurn')}: ${t('cards.turnOf', { turn: last.turn })}`
    case 'roll':
      return `${t(`${last.track}.wheel`)}: ${sideOf(last.player)} ${formatRoll(last)}`
    case 'fourOps':
      return `${t('fourOps.title')}: ${sideOf(last.player)} ${formatSigned(last.by)}`
    case 'event':
      return `${nameOf(last.id)}: ${eventDetail(last)}`
    case 'card': {
      const text = t('cards.changed', { name: nameOf(last.id), state: t(`cards.state.${last.state}`) })
      return last.by ? t('fourOps.playedBy', { text, side: sideOf(last.by) }) : text
    }
  }
}
