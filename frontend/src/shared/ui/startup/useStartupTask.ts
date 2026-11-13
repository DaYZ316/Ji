import { useEffect, useSyncExternalStore } from 'react'
import { startupProgress } from './startupProgress'
import { getNavigationProgress, subscribeNavigationTransition } from './transitionNavigation'

export function useStartupTask(key: string, ready: boolean) {
  const navigation = useSyncExternalStore(subscribeNavigationTransition, getNavigationProgress)
  useEffect(() => startupProgress.report(key, ready), [key, ready])
  useEffect(() => navigation?.report(key, ready), [navigation, key, ready])
}
