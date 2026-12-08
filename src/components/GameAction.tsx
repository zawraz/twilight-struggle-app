import { Play, Square } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useConfirmTap } from '../lib/useConfirmTap'
import { ConfirmCaption } from './ConfirmCaption'

interface GameActionProps {
  ended: boolean
  onEnd: () => void
  onNewGame: () => void
}

const BUTTON = 'grid h-12 w-13 shrink-0 max-[390px]:w-11 place-items-center rounded-counter border-2 transition-colors'

/**
 * The header's one action. While the game runs it is a quiet stop to end it, turning red only
 * when armed (irreversible, so it takes a confirming second tap); once it has ended, a green play for a new game.
 * Each shape names its action, so the colour never reads as the game's state.
 */
export function GameAction({ ended, onEnd, onNewGame }: GameActionProps) {
  const { t } = useTranslation()
  return ended ? (
    <button type="button" aria-label={t('newGame')} data-tour="game-action" onClick={onNewGame} className={`${BUTTON} border-go bg-go text-surface`}>
      <Play className="size-6 fill-current" aria-hidden="true" />
    </button>
  ) : (
    <EndButton onEnd={onEnd} />
  )
}

function EndButton({ onEnd }: { onEnd: () => void }) {
  const { t } = useTranslation()
  const { armed, tap } = useConfirmTap(onEnd)
  return (
    <div className="relative shrink-0">
      {armed && <ConfirmCaption placement="right" />}
      <button
        type="button"
        aria-label={t('end')}
        data-armed={armed}
        data-tour="game-action"
        onClick={tap}
        className={`${BUTTON} ${armed ? 'border-danger bg-danger text-surface' : 'border-line-strong text-ink-muted'}`}
      >
        <Square className="size-5 fill-current" aria-hidden="true" />
      </button>
    </div>
  )
}
