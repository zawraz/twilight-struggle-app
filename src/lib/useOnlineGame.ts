import { useEffect, useState } from 'react'
import type { OnlineGame, SyncServer } from './syncServer'

/** How long the panel waits for the server before saying it can't be reached. */
export const CHECK_TIMEOUT_MS = 5000

export type OnlineCheck =
  | { status: 'checking' }
  | { status: 'none' }
  | { status: 'unreachable' }
  | { status: 'found'; game: OnlineGame }

const CHECKING: OnlineCheck = { status: 'checking' }

/**
 * Watches the room with this code while there is one: the people panel's look at a room before
 * joining it. 'unreachable' when nothing has answered after CHECK_TIMEOUT_MS; a later answer still shows.
 */
export function useOnlineGame(server: SyncServer, code: string | null): OnlineCheck {
  // With the code it is for, so a newly typed code never shows the last one's answer.
  const [answer, setAnswer] = useState<{ code: string; check: OnlineCheck } | null>(null)

  useEffect(() => {
    if (!code) return
    const setCheck = (check: OnlineCheck) => setAnswer({ code, check })
    setCheck(CHECKING)
    let answered = false
    const timer = window.setTimeout(() => {
      if (!answered) setCheck({ status: 'unreachable' })
    }, CHECK_TIMEOUT_MS)
    const stop = server.watch(code, {
      onGame: (game) => {
        answered = true
        setCheck(game ? { status: 'found', game } : { status: 'none' })
      },
      onConnected: () => {},
    })
    return () => {
      window.clearTimeout(timer)
      stop()
    }
  }, [server, code])

  return code && answer?.code === code ? answer.check : CHECKING
}
