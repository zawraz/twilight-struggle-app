import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { SyncMode } from '../lib/useRoom'

interface NewGameDialogProps {
  /** Whether the phone can sync: then a game is started offline or online, otherwise just started. */
  syncs: boolean
  /** The room this phone is in: Online then starts over in it rather than opening a new one. */
  room?: string | null
  onChoose: (vanilla: boolean, mode: SyncMode) => void
  onCancel: () => void
}

const MODES: readonly SyncMode[] = ['offline', 'online']

const OPTION = 'flex flex-col items-start gap-0.5 rounded-counter border-2 border-line-strong px-3 py-2 text-left'
const OPTION_LABEL = 'font-condensed text-base font-semibold uppercase tracking-[0.08em] text-ink'

/** New Game's questions: whether to add the promo cards (vanilla unless ticked), and, on a phone that syncs, offline or online. */
export function NewGameDialog({ syncs, room = null, onChoose, onCancel }: NewGameDialogProps) {
  const { t } = useTranslation()
  const titleId = useId()
  const [promo, setPromo] = useState(false)
  const first = useRef<HTMLButtonElement>(null)
  // The latest handler, so a re-render doesn't move focus back to the first button.
  const cancel = useRef(onCancel)
  cancel.current = onCancel

  useEffect(() => {
    first.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') cancel.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <div
      className="fixed inset-0 z-40 grid place-items-center bg-surface-sunken/80 p-4"
      onClick={(event) => event.target === event.currentTarget && onCancel()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex w-full max-w-sm flex-col gap-3 rounded-card border-2 border-gold bg-surface-raised p-4"
      >
        <h2 id={titleId} className="font-condensed text-sm font-semibold uppercase tracking-[0.08em] text-gold-text">
          {t('newGameDialog.title')}
        </h2>
        <label className="flex cursor-pointer items-center gap-3 px-1">
          <input
            type="checkbox"
            checked={promo}
            onChange={(event) => setPromo(event.target.checked)}
            className="size-5 shrink-0 accent-gold"
          />
          <span className="font-condensed text-sm font-semibold uppercase tracking-[0.08em] text-ink">{t('newGameDialog.promo')}</span>
        </label>
        {syncs ? (
          MODES.map((mode, i) => (
            <button key={mode} ref={i === 0 ? first : undefined} type="button" onClick={() => onChoose(!promo, mode)} className={OPTION}>
              <span className={OPTION_LABEL}>{t(`newGameDialog.${mode}`)}</span>
              <span className="text-sm text-ink-muted">
                {mode === 'online' && room ? t('newGameDialog.onlineRestartHint', { code: room }) : t(`newGameDialog.${mode}Hint`)}
              </span>
            </button>
          ))
        ) : (
          <button ref={first} type="button" onClick={() => onChoose(!promo, 'offline')} className={`${OPTION} items-center`}>
            <span className={OPTION_LABEL}>{t('newGameDialog.start')}</span>
          </button>
        )}
        <button
          type="button"
          onClick={onCancel}
          className="h-9 rounded-counter border-2 border-line-strong font-condensed text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted"
        >
          {t('newGameDialog.cancel')}
        </button>
      </div>
    </div>
  )
}
