import { lazy, Suspense, useMemo, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { JioContext, type JioContextRef } from '@/shared/jio/context'
import { CurrentUserProvider } from './CurrentUserProvider'
const JioPanel = lazy(() =>
  import('@/pages/training/JioPanel').then((module) => ({ default: module.JioPanel })),
)

function SessionJio({ children, userId }: { children: ReactNode; userId: string }) {
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [opened, setOpened] = useState(false)
  const storageKey = 'ji:jio:' + userId
  const [taskId, setTaskId] = useState<string | undefined>(() => {
    try {
      return sessionStorage.getItem(storageKey) || undefined
    } catch {
      return undefined
    }
  })
  const [context, setContext] = useState<JioContextRef>({})
  const routeContext = useMemo(() => {
    const workout = /^\/training\/workouts\/([^/]+)$/.exec(location.pathname)
    const plan = /^\/training\/plans\/(?!new$)([^/]+)$/.exec(location.pathname)
    return workout ? { workoutId: workout[1] } : plan ? { planId: plan[1] } : {}
  }, [location.pathname])
  const value = useMemo(
    () => ({
      open,
      taskId,
      context,
      show(next?: JioContextRef) {
        setOpened(true)
        if (!taskId) setContext(next ?? routeContext)
        setOpen(true)
      },
      close() {
        setOpen(false)
      },
      select(id: string) {
        setTaskId(id)
        try {
          sessionStorage.setItem(storageKey, id)
        } catch {
          /* Selection persistence is optional. */
        }
      },
      newTask(next?: JioContextRef) {
        setOpened(true)
        setTaskId(undefined)
        setContext(next ?? routeContext)
        try {
          sessionStorage.removeItem(storageKey)
        } catch {
          /* Selection persistence is optional. */
        }
        setOpen(true)
      },
    }),
    [open, taskId, context, routeContext, storageKey],
  )
  return (
    <JioContext.Provider value={value}>
      {children}
      {userId && opened && (
        <Suspense fallback={null}>
          <JioPanel />
        </Suspense>
      )}
    </JioContext.Provider>
  )
}

export function JioProvider({ children }: { children: ReactNode }) {
  const { user } = useCurrentUser()
  return (
    <SessionJio key={user?.id ?? 'anonymous'} userId={user?.id ?? ''}>
      {children}
    </SessionJio>
  )
}

export function ApplicationProviders({ children }: { children: ReactNode }) {
  return (
    <CurrentUserProvider>
      <JioProvider>{children}</JioProvider>
    </CurrentUserProvider>
  )
}
