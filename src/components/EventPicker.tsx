import { useTranslation } from 'react-i18next'
import { EVENT_PICKS, type EventCard } from '../lib/cardGame'

/** Over the list while an event's picker is open. No Cancel: the event has been played. */
export function EventPicker({
  event,
  count,
  onConfirm,
  disabled = false,
}: {
  event: EventCard
  count: number
  onConfirm: () => void
  /** The game has ended: the picks can't be confirmed. */
  disabled?: boolean
}) {
  const { t } = useTranslation()
  return (
    <div
      role="group"
      aria-label={t(`cards.pickTitle.${event}`)}
      data-tour="event-picker"
      className="flex items-center gap-2 rounded-card border-2 border-gold bg-surface-raised p-2"
    >
      <span className="min-w-0 flex-1 text-sm font-semibold">{t(`cards.pickTitle.${event}`)}</span>
      <span className="shrink-0 font-mono text-sm tabular-nums text-ink-muted">{t('cards.picked', { count, max: EVENT_PICKS[event] })}</span>
      <button
        type="button"
        onClick={onConfirm}
        data-tour="event-ok"
        disabled={disabled}
        className="h-9 shrink-0 rounded-counter disabled:opacity-30 border-2 border-gold bg-gold px-3 font-condensed text-xs font-semibold uppercase tracking-[0.08em] text-on-gold"
      >
        {t('cards.ok')}
      </button>
    </div>
  )
}
