import { useEffect } from 'react'
import { startupProgress } from './startupProgress'

export function useStartupTask(key: string, ready: boolean) {
  useEffect(() => startupProgress.report(key, ready), [key, ready])
}
