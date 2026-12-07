import { useSyncExternalStore } from 'react'
import { getStatus, subscribe } from '../lib/saveQueue.js'

/** Current save-queue status: 'idle' | 'saving' | 'saved' | 'error'. */
export function useSaveStatus() {
  return useSyncExternalStore(subscribe, getStatus, getStatus)
}
