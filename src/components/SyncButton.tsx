import { CloudOff, Users, X } from 'lucide-react'
import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { OnlineGame } from '../lib/syncServer'
import { useConfirmTap } from '../lib/useConfirmTap'
import { isRoomCode, normalizeRoomCode, ROOM_CODE_LENGTH } from '../lib/roomCode'
import { useOnlineGame, type OnlineCheck } from '../lib/useOnlineGame'
import type { RoomSync } from '../lib/useRoom'
import type { Toast } from '../lib/useToast'
import { ConfirmCaption } from './ConfirmCaption'

interface SyncButtonProps {
  sync: RoomSync
  notify: (toast: Toast) => void
}

const LABEL = 'font-condensed text-xs font-semibold uppercase tracking-[0.08em]'
const ACTION = `flex h-10 items-center justify-center gap-1.5 rounded-counter border-2 px-3 ${LABEL}`

/**
 * The people icon: whether this phone is in a room, sharing its game. Offline, its panel takes a
 * room's code and offers to join it; online, it shows the code to read out across the table, the
 * connection, and the way out to go on offline.
 * A green dot on the icon says the phone is in a room and connected; a red crossed-out cloud, that it has lost the server.
 */
export function SyncButton({ sync, notify }: SyncButtonProps) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const online = sync.mode === 'online'
  // In a room and connected: a green dot on the icon.
  const live = online && sync.connected && sync.live
  const close = () => setOpen(false)

  return (
    <>
      <button
        type="button"
        aria-label={t('sync.open')}
        title={t('sync.open')}
        aria-expanded={open}
        data-tour="sync"
        onClick={() => setOpen(!open)}
        className={`relative grid h-12 w-13 shrink-0 place-items-center max-[390px]:w-11 rounded-counter border-2 transition-colors ${
          open ? 'border-gold bg-gold text-on-gold' : online ? 'border-gold bg-surface-sunken text-gold-text' : 'border-line bg-surface-sunken text-ink-muted'
        }`}
      >
        <Users className="size-6" aria-hidden="true" />
        {online && !sync.connected && (
          <CloudOff
            data-testid="sync-offline-mark"
            className="absolute -right-1.5 -bottom-1.5 size-4 rounded-full bg-surface p-0.5 text-danger"
            aria-hidden="true"
          />
        )}
        {live && (
          <span
            data-testid="sync-online-mark"
            className="absolute -right-1.5 -bottom-1.5 grid size-4 place-items-center rounded-full bg-surface"
            aria-hidden="true"
          >
            <span className="size-2.5 rounded-full bg-go" />
          </span>
        )}
      </button>
      {open && (
        <>
          {/* Taps outside the panel close it. */}
          <button type="button" aria-label={t('sync.close')} tabIndex={-1} onClick={close} className="fixed inset-0 z-20 cursor-default" />
          <div
            role="dialog"
            aria-label={t('sync.title')}
            data-tour="sync-panel"
            className="absolute top-full right-0 z-30 mt-1 flex w-72 max-w-full flex-col gap-3 rounded-counter border-2 border-line-strong bg-surface-raised p-3 shadow-lg"
          >
            <div className="flex items-center justify-between">
              <h2 className={`${LABEL} text-ink-muted`}>{t('sync.title')}</h2>
              <button type="button" aria-label={t('sync.close')} onClick={close} className="grid size-8 place-items-center text-ink-muted">
                <X className="size-5" aria-hidden="true" />
              </button>
            </div>
            <p className={`${LABEL} ${online ? 'text-gold-text' : 'text-ink-muted'}`}>{online ? t('sync.online') : t('sync.offline')}</p>
            {online ? (
              <OnlineBody
                sync={sync}
                onLeave={() => {
                  sync.leave()
                  close()
                  notify({ text: t('sync.left') })
                }}
              />
            ) : (
              <OfflineBody
                sync={sync}
                onJoin={(code, game) => {
                  sync.join(code, game)
                  close()
                  notify({ text: t('sync.joined', { code }) })
                }}
              />
            )}
          </div>
        </>
      )}
    </>
  )
}

function OnlineBody({ sync, onLeave }: { sync: RoomSync; onLeave: () => void }) {
  const { t } = useTranslation()
  const status = !sync.room
    ? t('sync.opening')
    : sync.missing
      ? t('sync.missing')
      : !sync.connected
        ? t('sync.disconnected')
        : !sync.live
          ? t('sync.loading')
          : t('sync.connected')
  const trouble = sync.missing || (!!sync.room && !sync.connected)
  return (
    <>
      {sync.room && (
        <div className="flex flex-col items-center gap-1 rounded-counter border-2 border-gold bg-surface-sunken px-3 py-2">
          <span className={`${LABEL} text-ink-muted`}>{t('sync.roomCode')}</span>
          <span data-testid="room-code" className="font-mono text-4xl leading-none tracking-[0.25em] text-gold-text pl-[0.25em]">
            {sync.room}
          </span>
        </div>
      )}
      <p role="status" className={`text-sm ${trouble ? 'text-danger' : 'text-ink-muted'}`}>
        {status}
      </p>
      <button type="button" data-tour="sync-leave" onClick={onLeave} className={`${ACTION} border-line-strong text-ink`}>
        {t('sync.leave')}
      </button>
    </>
  )
}

/** Only mounted while the panel is open, so an offline phone looks at the server only then. */
function OfflineBody({ sync, onJoin }: { sync: RoomSync; onJoin: (code: string, game: OnlineGame) => void }) {
  const { t } = useTranslation()
  const inputId = useId()
  // The last room, ready to go back to: what a phone that lost its connection wants.
  const [typed, setTyped] = useState(sync.lastRoom ?? '')
  const code = normalizeRoomCode(typed)
  const complete = code.length >= ROOM_CODE_LENGTH
  const valid = isRoomCode(code)
  const check = useOnlineGame(sync.server, valid ? code : null)
  return (
    <>
      <label htmlFor={inputId} className={`${LABEL} text-ink-muted`}>
        {t('sync.codeLabel')}
      </label>
      <input
        id={inputId}
        value={typed}
        onChange={(event) => setTyped(normalizeRoomCode(event.target.value).slice(0, ROOM_CODE_LENGTH))}
        maxLength={ROOM_CODE_LENGTH}
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="characters"
        spellCheck={false}
        enterKeyHint="go"
        placeholder="····"
        className="h-14 w-full rounded-counter border-2 border-line-strong bg-surface-sunken text-center font-mono text-3xl tracking-[0.25em] text-ink uppercase outline-none focus:border-gold"
      />
      {!complete ? (
        <p className="text-sm text-ink-muted">{t('sync.codeHint')}</p>
      ) : !valid ? (
        <p role="status" className="text-sm text-danger">{t('sync.badCode')}</p>
      ) : (
        <RoomCheck code={code} check={check} onJoin={onJoin} />
      )}
    </>
  )
}

function RoomCheck({ code, check, onJoin }: { code: string; check: OnlineCheck; onJoin: (code: string, game: OnlineGame) => void }) {
  const { t } = useTranslation()
  switch (check.status) {
    case 'checking':
      return <p role="status" className="text-sm text-ink-muted">{t('sync.checking')}</p>
    case 'none':
      return <p role="status" className="text-sm text-danger">{t('sync.none', { code })}</p>
    case 'unreachable':
      return <p role="status" className="text-sm text-danger">{t('sync.unreachable')}</p>
    case 'found':
      // An ended game has nothing left to play: no way in, only the way to a new one.
      if (check.game.state.game.ended) {
        return <p role="status" className="text-sm text-ink-muted">{t('sync.ended', { turn: check.game.state.cards.turn })}</p>
      }
      return <Found game={check.game} onJoin={(game) => onJoin(code, game)} />
  }
}

function Found({ game, onJoin }: { game: OnlineGame; onJoin: (game: OnlineGame) => void }) {
  const { t } = useTranslation()
  // The second tap joins the game as it is then, not as it was at the first.
  const { armed, tap } = useConfirmTap(() => onJoin(game))
  const minutes = Math.max(0, Math.floor((Date.now() - game.updatedAt) / 60_000))
  const ago = (m: number) =>
    m < 1 ? t('sync.agoNow') : m < 60 ? t('sync.agoMinutes', { count: m }) : t('sync.agoHours', { count: Math.floor(m / 60) })
  return (
    <>
      <p role="status" className="text-sm text-ink">
        {t('sync.found', { turn: game.state.cards.turn, ago: ago(minutes) })}
      </p>
      <p className="text-sm text-danger">{t('sync.joinWarning')}</p>
      <div className="relative">
        {armed && <ConfirmCaption />}
        <button
          type="button"
          data-armed={armed}
          data-tour="sync-join"
          onClick={tap}
          className={`${ACTION} w-full ${armed ? 'border-danger bg-danger text-surface' : 'border-gold bg-gold text-on-gold'}`}
        >
          {t('sync.join')}
        </button>
      </div>
    </>
  )
}
