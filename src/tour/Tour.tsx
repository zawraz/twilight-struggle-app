import { useState } from 'react'
import { DEFAULT_VIEW, VIEW_STORAGE_KEY } from '../lib/cardsView'
import { notStarted, STORAGE_KEY } from '../lib/game'
import { mockServer } from '../lib/mockServer'
import { memoryStorage, StorageContext } from '../lib/storage'
import { Table } from '../Table'
import { Coach } from './Coach'

/**
 * The guide: a game of its own, played step by step on the app's own screen. It keeps everything in
 * memory and plays online against a mock server, so the real game and the real rooms are never touched.
 * It starts on the default view whatever the player's own, with sound off.
 */
export function Tour({ onExit }: { onExit: () => void }) {
  const [storage] = useState(() =>
    memoryStorage({
      [STORAGE_KEY]: JSON.stringify(notStarted()),
      [VIEW_STORAGE_KEY]: JSON.stringify({ ...DEFAULT_VIEW, sound: false }),
    }),
  )
  const [server] = useState(mockServer)
  return (
    <StorageContext.Provider value={storage}>
      <Table server={server} quiet>{(controls) => <Coach controls={controls} onExit={onExit} />}</Table>
    </StorageContext.Provider>
  )
}
