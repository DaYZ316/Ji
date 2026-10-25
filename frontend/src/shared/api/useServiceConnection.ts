import { useSyncExternalStore } from 'react'
import { serviceConnection } from './client'

export function useServiceConnection() {
  return useSyncExternalStore(serviceConnection.subscribe, serviceConnection.getSnapshot)
}
