import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { fetchQuery, readQuery } from '@/shared/api/queryCache'
import {
  type ExerciseIndexItem,
  fetchExerciseIndex,
  subscribeExerciseIndex,
} from '@/shared/exercises/api'
import { ExerciseIndexContext, ExerciseIndexItemsContext } from './ExerciseIndexContext'
import { createExerciseNameMatcher } from './exerciseMatcher'

const EMPTY_ITEMS: readonly ExerciseIndexItem[] = []

function indexCacheKey(userId: string): string {
  return `exercises:index:${userId}`
}

export function ExerciseIndexProvider({
  userId,
  children,
}: {
  userId: string
  children: ReactNode
}) {
  const [revision, setRevision] = useState(0)
  const [fetched, setFetched] = useState<{ userId: string; items: ExerciseIndexItem[] }>()

  useEffect(() => {
    if (!userId) return
    const refresh = () => setRevision((value) => value + 1)
    const unsubscribe = subscribeExerciseIndex(refresh)
    window.addEventListener('ji:agent-data-updated', refresh)
    return () => {
      unsubscribe()
      window.removeEventListener('ji:agent-data-updated', refresh)
    }
  }, [userId])

  useEffect(() => {
    if (!userId) return
    const key = indexCacheKey(userId)
    const existing = readQuery<ExerciseIndexItem[]>(key)
    if (revision === 0 && existing?.fresh) return

    const controller = new AbortController()
    fetchQuery(key, (signal) => fetchExerciseIndex(signal), {
      staleMs: 300_000,
      maxAgeMs: 900_000,
      tags: ['exercises:index'],
      signal: controller.signal,
      force: revision > 0,
    })
      .then((items) => {
        if (!controller.signal.aborted) setFetched({ userId, items })
      })
      .catch(() => {
        // Ignore background index errors; structured exerciseId triggers keep working.
      })
    return () => controller.abort()
  }, [userId, revision])

  const cachedItems = userId
    ? readQuery<ExerciseIndexItem[]>(indexCacheKey(userId))?.data
    : undefined
  const items =
    (userId && fetched?.userId === userId ? fetched.items : userId ? cachedItems : undefined) ??
    EMPTY_ITEMS

  const matcher = useMemo(
    () => (items.length > 0 ? createExerciseNameMatcher(items) : null),
    [items],
  )

  return (
    <ExerciseIndexItemsContext.Provider value={items}>
      <ExerciseIndexContext.Provider value={matcher}>{children}</ExerciseIndexContext.Provider>
    </ExerciseIndexItemsContext.Provider>
  )
}
