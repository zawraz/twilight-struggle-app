import { Info } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Track } from '../lib/game'

/** The (i) by a roll section's title, and the popup it opens: what the section is for, and what its result means. */
export function RollInfo({ track }: { track: Track }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)
  const closer = useRef<HTMLButtonElement>(null)
  const titleId = useId()

  function close() {
    setOpen(false)
    opener.current?.focus()
  }

  useEffect(() => {
    if (!open) return
    closer.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])

  return (
    <>
      <button
        ref={opener}
        type="button"
        aria-label={t(`${track}Info.open`)}
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        // A wider tap target than the icon, without moving the title.
        className="-m-2 grid place-items-center p-2 text-ink-muted"
      >
        <Info className="size-4" aria-hidden="true" />
      </button>
      {open && (
        <div
          className="fixed inset-0 z-40 grid place-items-center bg-surface-sunken/80 p-4"
          onClick={(event) => event.target === event.currentTarget && close()}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            className="flex max-h-full w-full max-w-sm flex-col gap-3 overflow-y-auto rounded-card border-2 border-gold bg-surface-raised p-4 text-sm text-ink"
          >
            <h2 id={titleId} className="font-condensed text-sm font-semibold uppercase tracking-[0.08em] text-gold-text">
              {t(`${track}Info.title`)}
            </h2>
            <p>{t(`${track}Info.how`)}</p>
            {track === 'success' && <p>{t('successInfo.example')}</p>}
            <p>{t(`${track}Info.why`)}</p>
            <button
              ref={closer}
              type="button"
              onClick={close}
              className="h-9 rounded-counter border-2 border-line-strong font-condensed text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted"
            >
              {t('close')}
            </button>
          </div>
        </div>
      )}
    </>
  )
}
