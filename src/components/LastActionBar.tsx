import { ChevronRight, Crosshair, Dices, Layers, RotateCcw, Undo2 } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import i18n from '../i18n'
import { describeLast, eventDetail, formatRoll, nameOf, sideOf } from '../lib/describeMove'
import { TAP_LOCK_MS } from '../lib/useCooldown'
import type { GameState } from '../lib/game'
import type { PlayerId } from '../lib/players'
import { playMoveSound } from '../lib/sound'
import { useAppStorage } from '../lib/storage'
import { formatSigned } from '../lib/stats'
import type { Move } from '../lib/room'
import { CardStateIcon } from './CardRow'
import { AGE } from './RollTracker'
import { TONE } from './tone'

const muted = (text: string) => <span className="text-ink-muted"> · {text}</span>
const side = (player: PlayerId) => <span className={TONE[player].text}> · {sideOf(player)}</span>

/** The icon and the words the strip shows for a last action, in the app's language. */
function shown(last: Move): { icon: ReactNode; text: ReactNode } {
  const t = i18n.t.bind(i18n)
  switch (last.type) {
    case 'turn':
      return {
        icon: <ChevronRight className="size-4 text-ink-muted" />,
        text: (
          <>
            {t('cards.nextTurn')}
            <span className="font-mono"> {last.turn}</span>
          </>
        ),
      }
    case 'roll':
      return {
        icon: last.track === 'dice' ? <Dices className="size-4 text-ink-muted" /> : <Crosshair className="size-4 text-ink-muted" />,
        text: (
          <>
            {t(`${last.track}.wheel`)}
            {side(last.player)}
            <span className="font-mono"> {formatRoll(last)}</span>
          </>
        ),
      }
    case 'fourOps':
      return {
        icon: <Layers className="size-4 text-ink-muted" />,
        text: (
          <>
            {t('fourOps.title')}
            {side(last.player)}
            <span className="font-mono"> {formatSigned(last.by)}</span>
          </>
        ),
      }
    case 'event':
      return {
        icon: <CardStateIcon state="removed" />,
        text: (
          <>
            {nameOf(last.id)}
            {muted(eventDetail(last))}
          </>
        ),
      }
    case 'card':
      return {
        icon: last.state === 'available' ? <RotateCcw className="size-3.5 text-ink-muted" /> : <CardStateIcon state={last.state} />,
        text: (
          <>
            {nameOf(last.id)}
            {last.by && side(last.by)}
          </>
        ),
      }
  }
}

/**
 * JSON with every object's keys sorted. Convex hands documents back with their keys in alphabetical
 * order, unlike the app's own objects: an online move would otherwise read as a new one twice, once
 * as this phone's optimistic copy and again as the server's.
 */
const stableJson = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v !== null && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)))
      : v,
  )

interface LastActionBarProps {
  /** The room's last moves, oldest first. */
  moves: readonly Move[]
  /** The counts the Dziennik's moves change: a repeat of the same move still changes them. */
  game: Pick<GameState, 'fourOps' | 'rolls'>
  /** Whether the last move can still be taken back; the third one back is only shown. */
  undoable: boolean
  onUndo: () => void
}

/**
 * The last move in the room, from either device, for as long as it stays the last one. A new move
 * flashes in; one taken back (or a turn gone back) only shows the move before it.
 */
export function LastActionBar({ moves, game, undoable, onUndo }: LastActionBarProps) {
  // Re-renders on a language change, so the moves read in the new one.
  const { t } = useTranslation()
  const storage = useAppStorage()
  const last = moves.at(-1) ?? null
  const view = last && shown(last)
  // Only three moves are kept, so a repeat of the same move can leave them looking alike: the
  // counts it changes tell it apart. Taking a move back shortens the list; a new one never does.
  const signature = stableJson([moves, game.fourOps, game.rolls])
  const [seen, setSeen] = useState({ signature, length: moves.length })
  const [flashes, setFlashes] = useState(0)
  if (seen.signature !== signature) {
    if (last && moves.length >= seen.length) setFlashes((n) => n + 1)
    setSeen({ signature, length: moves.length })
  }
  // Each new move that flashes sounds once too: a card discarded or removed, a roll noted, a new turn.
  useEffect(() => {
    if (flashes === 0 || !last) return
    if (last.type === 'roll') playMoveSound('roll', storage)
    else if (last.type === 'turn') playMoveSound('turn', storage)
    else if (last.type === 'card' && last.state === 'removed') playMoveSound('remove', storage)
    else if (last.type === 'card' && last.state !== 'available') playMoveSound('discard', storage)
    // Only a new flash sounds, not a re-render showing the same move.
  }, [flashes])
  // The moves before the last one show under it, until a tap on the strip hides them.
  const [expanded, setExpanded] = useState(true)
  const earlier = moves.slice(0, -1).reverse()
  return (
    // Keyed by the flash count, so each new move mounts the bar afresh and its flash runs again.
    <section
      key={flashes}
      aria-label={t('cards.lastAction')}
      data-flash={flashes > 0}
      data-tour="last-move"
      // As long as the tapped button rests: the flash fades out just as it comes back.
      style={{ animationDuration: `${TAP_LOCK_MS}ms` }}
      // Heading | moves | undo: the earlier moves fall in the middle column, right under the last one.
      className={`-mx-1 grid min-w-0 grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-2 rounded-counter px-1 ${flashes > 0 ? 'animate-move-flash' : ''}`}
    >
      {/* The whole row toggles; the heading's button is how a keyboard or screen reader reaches it. */}
      <div onClick={() => setExpanded((open) => !open)} className="contents cursor-pointer">
      <h2 className="col-start-1 font-condensed text-xs font-semibold uppercase tracking-[0.08em] text-gold-text">
        <button type="button" aria-expanded={expanded} className="flex items-center gap-0.5 uppercase">
          <ChevronRight
            aria-hidden="true"
            className={`size-3 transition-transform ${expanded ? 'rotate-90' : ''}`}
          />
          {t('cards.lastAction')}:
        </button>
      </h2>
      <p
        role="status"
        aria-label={last ? describeLast(last) : t('cards.noLastAction')}
        className="col-start-2 flex h-6 min-w-0 cursor-pointer items-center gap-1.5"
      >
        {view ? (
          <>
            <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center">
              {view.icon}
            </span>
            <span aria-hidden="true" className="min-w-0 truncate text-sm text-ink">
              {view.text}
            </span>
          </>
        ) : (
          <span aria-hidden="true" className="text-sm text-ink-muted">
            {t('cards.noLastAction')}
          </span>
        )}
      </p>
      {last && undoable && (
        <button
          type="button"
          data-tour="undo"
          onClick={(e) => {
            e.stopPropagation() // undoing doesn't open or close the list
            onUndo()
          }}
          aria-label={t('cards.undoLast', { what: describeLast(last) })}
          className="col-start-3 flex h-5 items-center gap-1 rounded-counter border border-gold px-1.5 font-condensed text-xs font-semibold uppercase tracking-[0.08em] text-gold-text"
        >
          <Undo2 className="size-3" aria-hidden="true" />
          {t('undo')}
        </button>
      )}
      </div>
      {expanded && earlier.length > 0 && (
        <ol
          aria-label={t('cards.earlierMoves')}
          onClick={() => setExpanded(false)}
          className="col-span-2 col-start-2 flex min-w-0 cursor-pointer flex-col"
        >
          {earlier.map((move, i) => {
            const view = shown(move)
            return (
              <li key={i} aria-label={describeLast(move)} className={`flex h-6 min-w-0 items-center gap-1.5 ${AGE[i + 1]}`}>
                <span aria-hidden="true" className="grid size-4 shrink-0 place-items-center">
                  {view.icon}
                </span>
                <span aria-hidden="true" className="min-w-0 truncate text-sm text-ink">
                  {view.text}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
