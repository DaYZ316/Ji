import { lazy, type ReactNode, Suspense, useCallback, useMemo, useRef, useState } from 'react'
import { useLocation } from 'react-router'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { announceAiPlanRefresh, useAiPlan } from '@/shared/account/aiPlan'
import { AiUpgradeDialog } from '@/shared/jio/AiUpgradeDialog'
import { AiEditProvider } from '@/shared/jio/aiEdit/AiEditContext'
import { AiEditDialog } from '@/shared/jio/aiEdit/AiEditDialog'
import {
  type AiUpgradeReason,
  JioContext,
  type JioActivity,
  type JioContextRef,
  type JioPrompt,
} from '@/shared/jio/context'
import { CurrentUserProvider } from './CurrentUserProvider'
import { CurrentWorkoutProvider } from './CurrentWorkoutProvider'
import { ExerciseIndexProvider } from '@/shared/ui/glossary/ExerciseIndexProvider'
import { GlossaryProvider } from '@/shared/ui/glossary/GlossaryProvider'
import { useJioEvents } from '@/shared/jio/useJioEvents'
import { useAgentPreferencesSession } from '@/shared/jio/outputPreferences'
import { useTrainingPreferencesSession } from '@/shared/training/soundPreferences'
import styles from './JioProvider.module.css'
import { useMobileViewport } from '@/shared/layout/useMobileViewport'

const JioPanel = lazy(() =>
  import('@/pages/training/JioPanel').then((module) => ({ default: module.JioPanel })),
)

function SessionJio({ children, userId }: { children: ReactNode; userId: string }) {
  useJioEvents(userId)
  useAgentPreferencesSession(userId)
  useTrainingPreferencesSession(userId)
  const plan = useAiPlan(userId)
  const aiEnabled = plan?.aiEnabled === true
  const fastAiEnabled = plan?.fastAiEnabled === true
  const visionEnabled = plan?.visionEnabled === true
  const [upgradeReason, setUpgradeReason] = useState<AiUpgradeReason | null>(null)
  const refreshPlan = useCallback(() => {
    announceAiPlanRefresh()
  }, [])
  const openUpgradeDialog = useCallback((reason: AiUpgradeReason) => {
    setUpgradeReason(reason)
  }, [])
  const drafts = useRef(new Map<string, string>())
  const location = useLocation()
  const [open, setOpen] = useState(false)
  const [activity, setActivity] = useState<JioActivity>('idle')
  const [opened, setOpened] = useState(false)
  const [toolbarHost, setToolbarHost] = useState<HTMLDivElement | null>(null)
  const [titleHost, setTitleHost] = useState<HTMLDivElement | null>(null)
  const [displayMode, setDisplayMode] = useState<'docked' | 'expanded'>('docked')
  const [conversationRequest, setConversationRequest] = useState(0)
  const storageKey = 'ji:jio:' + userId
  const [taskId, setTaskId] = useState<string | undefined>(() => {
    try {
      return sessionStorage.getItem(storageKey) || undefined
    } catch {
      return undefined
    }
  })
  const [context, setContext] = useState<JioContextRef>({})
  const [prompt, setPrompt] = useState<JioPrompt>()
  const routeContext = useMemo(() => {
    const workout = /^\/training\/workouts\/([^/]+)$/.exec(location.pathname)
    const plan = /^\/training\/plans\/(?!new$|ai$)([^/]+)$/.exec(location.pathname)
    return workout ? { workoutId: workout[1] } : plan ? { planId: plan[1] } : {}
  }, [location.pathname])
  const value = useMemo(
    () => ({
      open,
      aiEnabled,
      fastAiEnabled,
      visionEnabled,
      plan,
      refreshPlan,
      openUpgradeDialog,
      activity,
      setActivity,
      toolbarHost,
      setToolbarHost,
      titleHost,
      setTitleHost,
      displayMode,
      setDisplayMode,
      conversationRequest,
      taskId,
      context,
      prompt,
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
        setPrompt(undefined)
        try {
          sessionStorage.setItem(storageKey, id)
        } catch {
          /* Selection persistence is optional. */
        }
      },
      openTask(id: string) {
        setConversationRequest((request) => request + 1)
        setOpened(true)
        setTaskId(id)
        setPrompt(undefined)
        setOpen(true)
        try {
          sessionStorage.setItem(storageKey, id)
        } catch {
          /* Optional selection persistence. */
        }
      },
      getDraft(id: string) {
        return drafts.current.get(id) ?? ''
      },
      saveDraft(id: string, value: string) {
        drafts.current.set(id, value)
      },
      newTask(next?: JioContextRef) {
        setOpened(true)
        setTaskId(undefined)
        setContext(next ?? routeContext)
        setPrompt(undefined)
        try {
          sessionStorage.removeItem(storageKey)
        } catch {
          /* Selection persistence is optional. */
        }
        setOpen(true)
      },
      startTask(message: string, next?: JioContextRef) {
        setOpened(true)
        setTaskId(undefined)
        setContext(next ?? routeContext)
        setPrompt((current) => ({ message, request: (current?.request ?? 0) + 1 }))
        setConversationRequest((request) => request + 1)
        try {
          sessionStorage.removeItem(storageKey)
        } catch {
          /* Selection persistence is optional. */
        }
        setOpen(true)
      },
    }),
    [
      open,
      aiEnabled,
      fastAiEnabled,
      visionEnabled,
      plan,
      refreshPlan,
      openUpgradeDialog,
      activity,
      taskId,
      context,
      prompt,
      routeContext,
      storageKey,
      displayMode,
      conversationRequest,
      toolbarHost,
      titleHost,
    ],
  )
  return (
    <JioContext.Provider value={value}>
      <AiEditProvider userId={userId}>
        <ExerciseIndexProvider userId={userId}>
          <GlossaryProvider>
            <div
              className={styles.workspace}
              data-jio-open={userId && open ? 'true' : undefined}
              data-jio-mode={displayMode}
            >
              {children}
            </div>
            {userId && opened && (
              <Suspense fallback={null}>
                <JioPanel />
              </Suspense>
            )}
            {userId && <AiEditDialog />}
            {userId && upgradeReason && (
              <AiUpgradeDialog open reason={upgradeReason} onClose={() => setUpgradeReason(null)} />
            )}
          </GlossaryProvider>
        </ExerciseIndexProvider>
      </AiEditProvider>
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
  useMobileViewport()
  return (
    <CurrentUserProvider>
      <JioProvider>
        <CurrentWorkoutProvider>{children}</CurrentWorkoutProvider>
      </JioProvider>
    </CurrentUserProvider>
  )
}
