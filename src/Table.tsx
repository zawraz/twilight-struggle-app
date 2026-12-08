import { CircleHelp, NotebookText, PlayingCardsFan } from 'lucide-react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { CardsPanel } from './components/CardsPanel'
import { GameAction } from './components/GameAction'
import { LastActionBar } from './components/LastActionBar'
import { PressureSheet } from './components/PressureSheet'
import { OpsCounter } from './components/OpsCounter'
import { NewGameDialog } from './components/NewGameDialog'
import { RollTracker } from './components/RollTracker'
import { Section } from './components/Section'
import { SyncButton } from './components/SyncButton'
import { TabBar } from './components/TabBar'
import { TitleBlock } from './components/TitleBlock'
import { ToastBar } from './components/ToastBar'
import { PLAYERS } from './lib/players'
import { defaultServer } from './lib/convexServer'
import { isBlank, ROLL_VALUES } from './lib/game'
import { canUndo } from './lib/room'
import { average, formatAverage, formatSigned, sum } from './lib/stats'
import { useMyHand, type MyHand } from './lib/useMyHand'
import { useRoom, type Room, type SyncMode } from './lib/useRoom'
import type { SyncServer } from './lib/syncServer'
import { useToast } from './lib/useToast'
import { useWakeLock } from './lib/useWakeLock'

// Highest on top on both wheels.
const SUCCESS_VALUES = ROLL_VALUES.success
const DIE_VALUES = ROLL_VALUES.dice

const TAB_ICONS = {
  cards: <PlayingCardsFan className="size-6" aria-hidden="true" />,
  log: <NotebookText className="size-6" aria-hidden="true" />,
} as const
export type TabId = keyof typeof TAB_ICONS
const TAB_IDS: readonly TabId[] = ['cards', 'log']
const TAB_ID = 'view'

/** What the tour sees of the screen it runs on, to follow the game and steer it. */
export interface TableControls {
  room: Room
  myHand: MyHand
  tab: TabId
  setTab: (tab: TabId) => void
}

interface TableProps {
  server?: SyncServer | null
  /** Opens the guide; without it the help button does nothing (as while the guide runs). */
  onHelp?: () => void
  /** No toasts over the header: the tour's own text says what each step did, and a toast would cover its cutout. */
  quiet?: boolean
  /** Laid over the screen with what it shows: the tour's coach. */
  children?: (controls: TableControls) => ReactNode
}

/** The app's one screen: the header, the Dziennik and the Karty tab, on whatever storage and server it is given. */
export function Table({ server = defaultServer, onHelp, quiet = false, children }: TableProps) {
  const { t } = useTranslation()
  const tabs = TAB_IDS.map((id) => ({ id, label: t(`tabs.${id}`), icon: TAB_ICONS[id] }))
  // Shared with the other phones in its room while this one is online.
  const shared = useRoom(server)
  const { game, dispatch, cards, dispatchCards, moves, act, sync } = shared
  const [askingNewGame, setAskingNewGame] = useState(false)
  const [tab, setTab] = useState<TabId>('log')
  const [toast, showToast, dismissToast] = useToast()
  // Kept here, not in the Karty tab, so New Game can clear it.
  const myHand = useMyHand(cards)
  useWakeLock()

  // Ending shows the results in the log, on this phone and on one synced to it alike.
  const [wasEnded, setWasEnded] = useState(game.ended)
  if (game.ended !== wasEnded) {
    setWasEnded(game.ended)
    if (game.ended) setTab('log')
  }

  // A room opened by New Game → Online: its code, to show the other player at once.
  const openingRoom = sync?.mode === 'online' && !sync.room
  const wasOpeningRoom = useRef(openingRoom)
  const room = sync?.room ?? null
  useEffect(() => {
    if (wasOpeningRoom.current && room) showToast({ text: t('sync.opened', { code: room }) })
    wasOpeningRoom.current = openingRoom
  }, [openingRoom, room, showToast, t])

  // An ended game shows its results; with nothing recorded (a fresh install, before any game) there are none.
  const revealed = game.ended && !isBlank(game)

  /** What every new game does on this phone, whichever way it started. */
  function startedNewGame() {
    myHand.clear()
    dismissToast()
    setTab('cards')
  }

  function chooseNewGame(vanilla: boolean, mode: SyncMode) {
    setAskingNewGame(false)
    if (sync) sync.newGame(mode, vanilla)
    else {
      dispatch({ type: 'newGame' })
      dispatchCards({ type: 'newGame', vanilla })
    }
    startedNewGame()
  }
  // Both panels stay mounted, so a wheel's pick and a pending undo survive a tab switch.
  const panel = (id: TabId) => ({
    role: 'tabpanel',
    id: `${TAB_ID}-panel-${id}`,
    'aria-labelledby': `${TAB_ID}-tab-${id}`,
    hidden: tab !== id,
  })

  return (
    <div className="mx-auto grid h-full max-w-3xl grid-cols-[minmax(0,1fr)] grid-rows-[auto_1fr] gap-2 py-[max(8px,env(safe-area-inset-top))] pr-[max(8px,env(safe-area-inset-right))] pb-[max(8px,env(safe-area-inset-bottom))] pl-[max(8px,env(safe-area-inset-left))]">
      {/* gap-2, as the page grid's: the last action sits with the same space above it as below. */}
      <header className="flex min-w-0 flex-col gap-2">
        {/* The toast lies over the title row and the Iron Curtain, leaving the last action in view. */}
        <div className="relative flex flex-col gap-1.5">
          <div className="flex items-center gap-2 max-[390px]:gap-1.5">
            <GameAction
              ended={game.ended}
              // A new game starts at the deck.
              onEnd={() => dispatch({ type: 'end' })}
              onNewGame={() => setAskingNewGame(true)}
            />
            {/* On two lines set as a block, within the row's 48 px: the buttons keep their height and the tabs get the width. */}
            <TitleBlock title={t('appTitle')} />
            {/* Small, beside the title: the guide is for once, not for every game. */}
            <button
              type="button"
              aria-label={t('tour.open')}
              title={t('tour.open')}
              data-tour="help"
              onClick={onHelp}
              className="grid size-7 shrink-0 place-items-center rounded-full text-ink-muted max-[390px]:size-6"
            >
              <CircleHelp className="size-5" aria-hidden="true" />
            </button>
            {sync && <SyncButton sync={sync} notify={showToast} />}
            {/* The view tabs take the rest of the row: the most tapped buttons, made the widest. */}
            <TabBar tabs={tabs} active={tab} onSelect={setTab} idPrefix={TAB_ID} size="header" stretch className="min-w-24 flex-1" />
          </div>
          {/* The Iron Curtain: USSR and US halves with a gap of ground between them. */}
          <div aria-hidden="true" className="flex h-1 gap-1">
            <span className="flex-1 rounded-counter bg-ussr" />
            <span className="flex-1 rounded-counter bg-us" />
          </div>
          <ToastBar toast={quiet ? null : toast} onDismiss={dismissToast} />
        </div>
        <LastActionBar moves={moves} game={game} undoable={canUndo({ game, moves })} onUndo={() => act({ target: 'undoLast' })} />
      </header>

      <main className="grid min-h-0">
        <div
          {...panel('log')}
          className="grid min-h-0 grid-rows-[0.75fr_1fr_1fr_auto] gap-2"
        >
          <Section title={t('fourOps.title')} balanced tour="four-ops">
            {PLAYERS.map((player) => (
              <OpsCounter
                key={player.id}
                player={player}
                count={game.fourOps[player.id]}
                locked={game.ended}
                onIncrement={() => dispatch({ type: 'incrementFourOps', player: player.id })}
                onDecrement={() => dispatch({ type: 'decrementFourOps', player: player.id })}
              />
            ))}
          </Section>
          <RollTracker
            track="success"
            values={SUCCESS_VALUES}
            initialValue={1}
            formatValue={formatSigned}
            summarize={(values) => formatSigned(sum(values))}
            entries={game.rolls.success}
            onSubmit={(player, value) => dispatch({ type: 'addRoll', track: 'success', player, value })}
            stopped={game.ended}
            revealed={revealed}
          />
          <RollTracker
            track="dice"
            values={DIE_VALUES}
            initialValue={4}
            formatValue={String}
            summarize={(values) => formatAverage(average(values))}
            entries={game.rolls.dice}
            onSubmit={(player, value) => dispatch({ type: 'addRoll', track: 'dice', player, value })}
            stopped={game.ended}
            revealed={revealed}
          />
          {/* Only in the log: its odds are for the rolls kept there. */}
          <PressureSheet />
        </div>
        <div {...panel('cards')} className="grid min-h-0">
          <CardsPanel
            cards={cards}
            dispatch={dispatchCards}
            act={act}
            notify={showToast}
            onToastStale={dismissToast}
            countsFourOps={!game.ended}
            locked={game.ended}
            myHand={myHand}
          />
        </div>
      </main>
      {askingNewGame && <NewGameDialog syncs={!!sync} onChoose={chooseNewGame} onCancel={() => setAskingNewGame(false)} />}
      {children?.({ room: shared, myHand, tab, setTab })}
    </div>
  )
}
