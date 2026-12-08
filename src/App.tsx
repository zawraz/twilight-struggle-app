import { useState } from 'react'
import { defaultServer } from './lib/convexServer'
import type { SyncServer } from './lib/syncServer'
import { Table } from './Table'
import { Tour } from './tour/Tour'

/**
 * The game, or the guide. While the guide runs the game's screen is put away whole: the guide plays
 * a game of its own, on its own storage and a mock server, and the game comes back as it was.
 */
export default function App({ server = defaultServer }: { server?: SyncServer | null }) {
  const [touring, setTouring] = useState(false)
  return touring ? <Tour onExit={() => setTouring(false)} /> : <Table server={server} onHelp={() => setTouring(true)} />
}
