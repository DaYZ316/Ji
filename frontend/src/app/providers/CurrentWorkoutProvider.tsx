import { type ReactNode, useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useMatch } from 'react-router'
import { describeError, requestJson } from '@/shared/api/client'
import { useCurrentUser } from '@/shared/auth/currentUser'
import {
  CurrentWorkout,
  type CurrentWorkoutResult,
  currentWorkoutPath,
  type WorkoutSummary,
} from '@/shared/training/currentWorkout'

const mobileQuery = '(max-width: 767px)'
const publicEntries = ['', 'login', 'register', 'welcome', 'oauth']
const FOCUS_REFRESH_COOLDOWN_MS = 15_000

function unfinished(workout?: WorkoutSummary): WorkoutSummary | undefined {
  if (workout?.status !== 'IN_PROGRESS' && workout?.status !== 'PAUSED') return
  const { id, name, status } = workout
  return { id, name, status }
}

export function CurrentWorkoutProvider({ children }: { children: ReactNode }) {
  const { user } = useCurrentUser()
  const { pathname } = useLocation()
  const training = !!useMatch('/training')
  const planDetail = !!useMatch('/training/plans/:id/read')
  const home = !!useMatch('/home')
  const watchesWorkout = training || planDetail || home
  const executing = !!useMatch('/training/workouts/:id')
  const [mobile, setMobile] = useState(() => window.matchMedia(mobileQuery).matches)
  const [result, setResult] = useState<CurrentWorkoutResult>({ loaded: false })
  const [revision, setRevision] = useState(0)
  const request = useRef<AbortController | null>(null)
  const lastFetchedAt = useRef(0)
  const entry = pathname.split('/')[1]?.toLowerCase() ?? ''
  const shouldRead =
    user?.onboardingStep === 'COMPLETED' &&
    !executing &&
    (watchesWorkout || (mobile && !publicEntries.includes(entry)))

  const refresh = useCallback(() => setRevision((value) => value + 1), [])
  const refreshOnFocus = useCallback(() => {
    if (document.visibilityState === 'hidden') return
    if (Date.now() - lastFetchedAt.current < FOCUS_REFRESH_COOLDOWN_MS) return
    setRevision((value) => value + 1)
  }, [])
  const update = useCallback((workout: WorkoutSummary) => {
    request.current?.abort()
    lastFetchedAt.current = Date.now()
    const data = unfinished(workout)
    setResult((previous) =>
      data || !previous.data || previous.data.id === workout.id ? { data, loaded: true } : previous,
    )
  }, [])

  useEffect(() => {
    const query = window.matchMedia(mobileQuery)
    const sync = () => setMobile(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  useEffect(() => {
    if (!shouldRead) return
    window.addEventListener('ji:agent-data-updated', refresh)
    window.addEventListener('ji:workout-updated', refresh)
    window.addEventListener('focus', refreshOnFocus)
    return () => {
      window.removeEventListener('ji:agent-data-updated', refresh)
      window.removeEventListener('ji:workout-updated', refresh)
      window.removeEventListener('focus', refreshOnFocus)
    }
  }, [refresh, refreshOnFocus, shouldRead])

  useEffect(() => {
    if (!shouldRead) return
    const controller = new AbortController()
    request.current = controller
    lastFetchedAt.current = Date.now()
    requestJson<WorkoutSummary | undefined>(currentWorkoutPath, { signal: controller.signal })
      .then((workout) => {
        if (!controller.signal.aborted) {
          lastFetchedAt.current = Date.now()
          setResult({ data: unfinished(workout), loaded: true })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setResult({ loaded: true, error: describeError(error) })
      })
    return () => {
      controller.abort()
      if (request.current === controller) request.current = null
    }
  }, [revision, shouldRead, watchesWorkout])

  return (
    <CurrentWorkout.Provider value={{ ...result, refresh, update }}>
      {children}
    </CurrentWorkout.Provider>
  )
}
