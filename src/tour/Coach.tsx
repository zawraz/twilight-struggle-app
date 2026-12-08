import { X } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { useTranslation } from 'react-i18next'
import { cardNameById } from '../lib/cards'
import type { RoomState } from '../lib/room'
import type { Marks } from '../lib/useMyHand'
import type { TableControls } from '../Table'
import { SECTIONS, STEPS, type Gesture } from './steps'

/** Room left around the target inside the cutout. */
const PAD = 4

interface Box {
  top: number
  left: number
  width: number
  height: number
}

/** A step's selector, picked from the screen when the step leaves it open. */
const pick = (selector: string | (() => string) | undefined) => (typeof selector === 'function' ? selector() : selector)

const sameBox = (a: Box | null, b: Box | null) =>
  a === b ||
  (!!a && !!b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5)

/** Where an element is on screen; null when it isn't there or takes no room (on a hidden tab). */
function boxOf(selector: string | undefined): Box | null {
  if (!selector) return null
  const rect = document.querySelector(selector)?.getBoundingClientRect()
  if (!rect || (rect.width === 0 && rect.height === 0)) return null
  return { top: rect.top, left: rect.left, width: rect.width, height: rect.height }
}

interface Checkpoint {
  room: RoomState
  marks: Marks
}

const roomOf = ({ room }: TableControls): RoomState => ({ game: room.game, cards: room.cards, moves: room.moves })

/**
 * The tour over the screen it runs on: the step's target in a bordered cutout, the rest dimmed and
 * closed to taps; a hand showing what to do there; and the step's text in a panel of its own. A step
 * moves on once the game shows it done; a card step that changes the game any other way is taken back.
 */
export function Coach({ controls, onExit }: { controls: TableControls; onExit: () => void }) {
  const { t } = useTranslation()
  const [index, setIndex] = useState(0)
  const step = STEPS[index]
  const latest = useRef({ controls, index })
  latest.current = { controls, index }
  // The game as the step found it, once its own set-up has shown.
  const checkpoint = useRef<Checkpoint | null>(null)
  const [entered, setEntered] = useState(-1)
  const [hole, setHole] = useState<Box | null>(null)
  const [point, setPoint] = useState<Box | null>(null)
  const [retries, setRetries] = useState(0)
  // What went wrong last, when the step can say.
  const [hint, setHint] = useState<string | null>(null)

  // A new step sets itself up; the render that follows shows what it did.
  useEffect(() => {
    checkpoint.current = null
    setRetries(0)
    setHint(null)
    STEPS[index].enter?.(latest.current.controls)
    setEntered(index)
  }, [index])

  useLayoutEffect(() => {
    if (entered !== index || checkpoint.current) return
    checkpoint.current = { room: roomOf(controls), marks: controls.myHand.marks }
    // Bring what is pointed at into view: a card low in the list, say.
    const target = pick(step.point ?? step.target)
    if (target) document.querySelector(target)?.scrollIntoView?.({ block: 'nearest' })
  })

  // Each frame: follow the target as it moves, and see whether the step is done.
  useEffect(() => {
    let frame = 0
    const tick = () => {
      const { controls: ctx, index: at } = latest.current
      const current = STEPS[at]
      const nextHole = boxOf(pick(current.target))
      setHole((prev) => (sameBox(prev, nextHole) ? prev : nextHole))
      const nextPoint = current.gesture ? boxOf(pick(current.point ?? current.target)) : null
      setPoint((prev) => (sameBox(prev, nextPoint) ? prev : nextPoint))
      const saved = checkpoint.current
      if (saved && current.done) {
        if (current.done(ctx)) {
          checkpoint.current = null
          setIndex(at + 1)
        } else if (current.lost?.(ctx)) {
          checkpoint.current = null
          setIndex(at - 1)
        } else if (current.guard && changed(ctx, saved)) {
          setHint(current.hint?.(ctx) ?? null)
          ctx.room.replace(saved.room)
          ctx.myHand.restore(saved.marks)
          setRetries((n) => n + 1)
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [])

  // Escape would close a dialog the step is waiting in: while the tour runs, it does nothing.
  useEffect(() => {
    const swallow = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopImmediatePropagation()
      event.preventDefault()
    }
    window.addEventListener('keydown', swallow, true)
    return () => window.removeEventListener('keydown', swallow, true)
  }, [])

  const section = SECTIONS.indexOf(step.section)
  const last = index === STEPS.length - 1
  const card = step.card === undefined ? '' : cardNameById(step.card)
  const text = t(`tour.steps.${step.id}`, { card, ...step.vars?.(controls) })
  const cut = hole && { top: hole.top - PAD, left: hole.left - PAD, width: hole.width + 2 * PAD, height: hole.height + 2 * PAD }
  // The text sits on the half of the screen away from the cutout.
  const textAtTop = !!cut && cut.top + cut.height / 2 > window.innerHeight / 2

  return (
    <div className="pointer-events-none fixed inset-0 z-[100]" data-testid="coach">
      {cut ? (
        <>
          <div
            aria-hidden="true"
            style={{ ...px(cut), boxShadow: '0 0 0 200vmax rgb(10 15 20 / 0.6)' }}
            className="pointer-events-none fixed rounded-card border-2 border-gold transition-all duration-200 motion-reduce:transition-none"
          />
          {/* Taps reach only the cutout, and only while the step waits for one. */}
          <Blockers cut={cut} />
          {!step.done && <div className="pointer-events-auto fixed" style={px(cut)} />}
        </>
      ) : (
        <div aria-hidden="true" className="pointer-events-auto fixed inset-0 bg-surface-sunken/60" />
      )}
      {point && step.gesture && <Hand box={point} gesture={step.gesture} />}
      <section
        aria-label={t('tour.title')}
        className={`pointer-events-auto fixed inset-x-0 mx-2 flex max-w-xl flex-col gap-2 rounded-card border-2 border-gold bg-surface-raised p-3 shadow-lg ${
          !cut ? 'top-1/2 -translate-y-1/2' : textAtTop ? 'top-[max(8px,env(safe-area-inset-top))]' : 'bottom-[max(8px,env(safe-area-inset-bottom))]'
        } sm:mx-auto`}
      >
        <div className="flex items-center gap-2">
          <h2 className="min-w-0 flex-1 truncate font-condensed text-xs font-semibold uppercase tracking-[0.08em] text-gold-text">
            {t('tour.progress', { section: section + 1, total: SECTIONS.length, title: t(`tour.sections.${step.section}`) })}
          </h2>
          <button type="button" aria-label={t('tour.exit')} onClick={onExit} className="-m-1 grid size-8 shrink-0 place-items-center text-ink-muted">
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>
        <p role="status" className="text-[15px] leading-snug text-ink">
          {text}
        </p>
        {retries > 0 && (
          <p key={retries} role="alert" className="text-sm text-danger">
            {hint ? t(`tour.hints.${hint as 'tooShort'}`) : t('tour.retry')}
          </p>
        )}
        {!step.done && (
          <button
            type="button"
            onClick={() => (last ? onExit() : setIndex(index + 1))}
            className="h-10 self-end rounded-counter border-2 border-gold bg-gold px-4 font-condensed text-xs font-semibold uppercase tracking-[0.08em] text-on-gold"
          >
            {last ? t('tour.finish') : t('tour.next')}
          </button>
        )}
      </section>
    </div>
  )
}

/** Whether anything the step guards has moved since it began. */
const changed = ({ room, myHand }: TableControls, saved: Checkpoint) =>
  room.game !== saved.room.game || room.cards !== saved.room.cards || room.moves !== saved.room.moves || myHand.marks !== saved.marks

const px = (box: Box): CSSProperties => ({ top: box.top, left: box.left, width: box.width, height: box.height })

/** Four panes around the cutout, catching every tap outside it. */
function Blockers({ cut }: { cut: Box }) {
  const right = cut.left + cut.width
  const bottom = cut.top + cut.height
  return (
    <>
      <div className="pointer-events-auto fixed inset-x-0 top-0" style={{ height: Math.max(0, cut.top) }} />
      <div className="pointer-events-auto fixed inset-x-0 bottom-0" style={{ top: bottom }} />
      <div className="pointer-events-auto fixed left-0" style={{ top: cut.top, height: cut.height, width: Math.max(0, cut.left) }} />
      <div className="pointer-events-auto fixed right-0" style={{ top: cut.top, height: cut.height, left: right }} />
    </>
  )
}

const MOTION: Record<Gesture, string> = {
  tap: 'animate-tour-tap',
  'swipe-left': 'animate-tour-swipe-left',
  'swipe-right': 'animate-tour-swipe-right',
  hold: 'animate-tour-hold',
  'hold-long': 'animate-tour-hold-long',
  'drag-down': 'animate-tour-drag-down',
}

/** The pointing hand, its fingertip on the place to act, acting the gesture out. */
function Hand({ box, gesture }: { box: Box; gesture: Gesture }) {
  // A swipe starts from the middle of the row; everything else at its centre.
  const x = box.left + box.width / 2
  const y = box.top + box.height / 2
  const holding = gesture === 'hold' || gesture === 'hold-long'
  return (
    <div aria-hidden="true" className="pointer-events-none fixed" style={{ left: x, top: y }}>
      {(gesture === 'tap' || holding) && (
        <span
          className={`absolute -top-5 -left-5 size-10 rounded-full border-2 border-gold motion-reduce:hidden ${
            holding ? (gesture === 'hold' ? 'animate-tour-ring' : 'animate-tour-ring-long') : 'animate-tour-ripple'
          }`}
        />
      )}
      {/* Its fingertip is at (8, 2) of the 24-unit icon, drawn here at 24 px. */}
      <span className={`absolute -top-0.5 -left-2 block motion-reduce:animate-none ${MOTION[gesture]}`}>
        <PointingHand />
      </span>
    </div>
  )
}

/** Lucide's outline as one closed shape: its own lines are open, so filling them leaves gaps. */
const HAND_SILHOUETTE =
  'M6 14V4a2 2 0 0 1 4 0v5a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v1a2 2 0 0 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82Z'
/** Lucide's `pointer` icon, line for line. */
const HAND_LINES = [
  'M22 14a8 8 0 0 1-8 8',
  'M18 11v-1a2 2 0 0 0-2-2a2 2 0 0 0-2 2',
  'M14 10V9a2 2 0 0 0-2-2a2 2 0 0 0-2 2v1',
  'M10 9.5V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v10',
  'M18 11a2 2 0 1 1 4 0v3a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15',
]

/** Lucide's pointer, filled: a light hand on the dark screen, its own lines drawn dark over it. */
function PointingHand() {
  return (
    <svg viewBox="0 0 24 24" className="size-6 drop-shadow-[0_1px_2px_rgb(0_0_0/0.5)]">
      <path d={HAND_SILHOUETTE} className="fill-ink" />
      <g fill="none" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" className="stroke-surface-sunken">
        {HAND_LINES.map((d) => (
          <path key={d} d={d} />
        ))}
      </g>
    </svg>
  )
}
