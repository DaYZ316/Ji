import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError, describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import type { Plan } from './api'
import {
  planningDraft,
  type PlanningDraft,
  type PlanningDraftMutation,
  planningMutation,
  type PlanningMutation,
  planningPath,
  type PlanningSession,
  type PlanningSettings,
  planningWrite,
  sameDraft,
} from './planningApi'

type Job = 'turn' | 'save' | 'sync' | 'reset'
type PendingTurn = PlanningMutation & { message: string }

export function editableDraft(draft: PlanningDraft | undefined) {
  return (
    !draft ||
    (!!draft.name.trim() &&
      draft.exercises.length > 0 &&
      draft.exercises.length <= 50 &&
      draft.exercises.every((item) => item.sets.length > 0 && item.sets.length <= 30))
  )
}

export function usePlanningSession(active: boolean) {
  const [session, setSession] = useState<PlanningSession>()
  const [settings, setSettings] = useState<PlanningSettings>()
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState<Job | null>(null)
  const [dirty, setDirty] = useState(false)
  const [valid, setValid] = useState(true)
  const [conflict, setConflict] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [syncBlocked, setSyncBlocked] = useState(false)
  const [revision, setRevision] = useState(0)
  const [editorRevision, setEditorRevision] = useState(0)
  const [error, setError] = useState<ErrorDescription>()
  const current = useRef<PlanningSession>(undefined)
  const localDraft = useRef<PlanningDraft>(undefined)
  const pendingDraft = useRef<PlanningDraftMutation>(undefined)
  const pendingTurn = useRef<PendingTurn>(undefined)
  const pendingSave = useRef<PlanningMutation>(undefined)
  const pendingCreate = useRef<PlanningMutation>(undefined)
  const pendingDiscard = useRef<PlanningMutation>(undefined)
  const controller = useRef<AbortController>(undefined)
  const locked = useRef(false)
  const settingsOpened = useRef(false)
  useErrorNotification('ai-training-planning', error)

  const accept = useCallback((next: PlanningSession | undefined, preserveDraft = false) => {
    const previous = current.current
    const lastDraft = (row: PlanningSession | undefined) =>
      row?.turns.filter((turn) => turn.response?.draft && !turn.errorCode).at(-1)?.id
    const unsynced = !sameDraft(
      localDraft.current,
      previous?.draft ? planningDraft(previous.draft) : undefined,
    )
    if (preserveDraft && !unsynced && lastDraft(previous) !== lastDraft(next)) preserveDraft = false
    current.current = next
    setSession(next)
    if (!preserveDraft) {
      localDraft.current = next?.draft ? planningDraft(next.draft) : undefined
      pendingDraft.current = undefined
      setDirty(false)
      setValid(true)
      setEditorRevision((old) => old + 1)
    }
  }, [])

  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    void Promise.allSettled([
      requestJson<PlanningSession | undefined>(planningPath('current'), { signal: abort.signal }),
      requestJson<PlanningSettings>('/api/v1/ai/settings', { signal: abort.signal }),
    ]).then(([planning, configuration]) => {
      if (abort.signal.aborted) return
      if (planning.status === 'fulfilled') accept(planning.value)
      else setError(describeError(planning.reason))
      if (configuration.status === 'fulfilled') setSettings(configuration.value)
      else setError(describeError(configuration.reason))
      setLoaded(true)
    })
    return () => abort.abort()
  }, [accept])

  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    const refreshSettings = () => {
      void requestJson<PlanningSettings>('/api/v1/ai/settings', { signal: abort.signal })
        .then((next) => {
          if (!abort.signal.aborted) setSettings(next)
        })
        .catch((failure: unknown) => {
          if (!abort.signal.aborted) setError(describeError(failure))
        })
    }
    if (settingsOpened.current) refreshSettings()
    else settingsOpened.current = true
    window.addEventListener('focus', refreshSettings)
    return () => {
      abort.abort()
      window.removeEventListener('focus', refreshSettings)
    }
  }, [active])

  const execute = useCallback(
    async <T>(job: Job, work: (signal: AbortSignal) => Promise<T>): Promise<T | undefined> => {
      const abort = controller.current
      if (!abort || abort.signal.aborted || locked.current) return undefined
      locked.current = true
      setBusy(job)
      setError(undefined)
      try {
        return await work(abort.signal)
      } catch (failure) {
        if (abort.signal.aborted) return undefined
        setError(describeError(failure))
        const isConflict = failure instanceof ApiError && failure.code === 'AI_PLANNING_CONFLICT'
        const rejected = failure instanceof ApiError && failure.status < 500
        let failedTurn = false
        if (isConflict) setConflict(true)
        setSyncBlocked(true)
        if (rejected && !isConflict) {
          pendingDraft.current = undefined
          pendingSave.current = undefined
        }
        // Read recovery never replays an uncertain write or starts another model request.
        const id = current.current?.id
        if (id) {
          try {
            const latest = await requestJson<PlanningSession>(planningPath(id), {
              signal: abort.signal,
            })
            if (!abort.signal.aborted) {
              accept(latest, true)
              failedTurn = !!latest.turns.find(
                (turn) => turn.id === pendingTurn.current?.operationId,
              )?.errorCode
            }
          } catch {
            /* The original error remains the single user-facing failure. */
          }
        } else if (isConflict) {
          try {
            const latest = await requestJson<PlanningSession | undefined>(planningPath('current'), {
              signal: abort.signal,
            })
            if (!abort.signal.aborted) accept(latest, true)
          } catch {
            /* Preserve the original conflict. */
          }
        }
        setUncertain(!isConflict && !rejected && !failedTurn)
        return undefined
      } finally {
        locked.current = false
        if (!abort.signal.aborted) setBusy(null)
      }
    },
    [accept],
  )

  const flush = useCallback(
    async (signal: AbortSignal) => {
      const row = current.current
      const draft = localDraft.current
      if (!row || !draft || sameDraft(draft, row.draft ? planningDraft(row.draft) : undefined))
        return
      if (!editableDraft(draft)) throw new ApiError(400, { code: 'AI_PLANNING_NEEDS_ANSWERS' })
      const input = pendingDraft.current ?? { ...planningMutation(row.version), draft }
      pendingDraft.current = input
      const next = await planningWrite<PlanningSession>(
        planningPath(row.id, 'draft'),
        'PUT',
        input,
        signal,
      )
      if (signal.aborted) return
      if (!sameDraft(input.draft, next.draft ? planningDraft(next.draft) : undefined)) {
        accept(next, true)
        throw new ApiError(409, { code: 'AI_PLANNING_CONFLICT' })
      }
      accept(next, true)
      pendingDraft.current = undefined
      setDirty(false)
      setUncertain(false)
      setSyncBlocked(false)
    },
    [accept],
  )

  const changeDraft = useCallback((plan: Plan) => {
    const next = planningDraft(plan)
    if (sameDraft(next, localDraft.current)) return
    localDraft.current = next
    setDirty(
      !sameDraft(next, current.current?.draft ? planningDraft(current.current.draft) : undefined),
    )
    setValid(editableDraft(next))
    setSyncBlocked(false)
    setRevision((old) => old + 1)
  }, [])

  useEffect(() => {
    if (!dirty || !valid || busy || conflict || uncertain || syncBlocked || session?.processing)
      return
    const timer = window.setTimeout(() => {
      void execute('sync', flush)
    }, 600)
    return () => window.clearTimeout(timer)
  }, [
    dirty,
    valid,
    busy,
    conflict,
    uncertain,
    syncBlocked,
    session?.processing,
    revision,
    execute,
    flush,
  ])

  useEffect(() => {
    if (!active || !session?.processing || busy) return
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const poll = async () => {
      try {
        const next = await requestJson<PlanningSession>(planningPath(session.id), {
          signal: abort.signal,
        })
        if (abort.signal.aborted) return
        accept(next, true)
        if (next.processing)
          timer = setTimeout(() => {
            void poll()
          }, 2000)
        else {
          pendingTurn.current = undefined
          setUncertain(false)
        }
      } catch (failure) {
        if (!abort.signal.aborted) setError(describeError(failure))
      }
    }
    timer = setTimeout(() => {
      void poll()
    }, 1000)
    return () => {
      abort.abort()
      clearTimeout(timer)
    }
  }, [active, session?.id, session?.processing, busy, accept])

  const send = useCallback(
    (message: string) =>
      execute('turn', async (signal) => {
        await flush(signal)
        let row = current.current
        if (!row) {
          const input = pendingCreate.current ?? planningMutation(0)
          pendingCreate.current = input
          row = await planningWrite<PlanningSession>(planningPath(), 'POST', input, signal)
          if (signal.aborted) return false
          pendingCreate.current = undefined
          accept(row)
        }
        if (row.processing) return false
        const previous = pendingTurn.current
        const completed = previous
          ? row.turns.find((turn) => turn.id === previous.operationId)
          : undefined
        if (completed?.response && !completed.errorCode) {
          pendingTurn.current = undefined
          setUncertain(false)
          accept(row)
          return true
        }
        const input =
          previous && !completed ? previous : { ...planningMutation(row.version), message }
        pendingTurn.current = input
        const next = await planningWrite<PlanningSession>(
          planningPath(row.id, 'turns'),
          'POST',
          input,
          signal,
        )
        if (signal.aborted) return false
        accept(next)
        pendingTurn.current = undefined
        setUncertain(false)
        return true
      }),
    [accept, execute, flush],
  )

  const save = useCallback(
    () =>
      execute('save', async (signal) => {
        await flush(signal)
        const row = current.current
        if (!row) return undefined
        const input = pendingSave.current ?? planningMutation(row.version)
        pendingSave.current = input
        const saved = await planningWrite<Plan>(planningPath(row.id, 'save'), 'POST', input, signal)
        if (signal.aborted) return undefined
        pendingSave.current = undefined
        setDirty(false)
        setUncertain(false)
        return saved
      }),
    [execute, flush],
  )

  const reset = useCallback(
    () =>
      execute('reset', async (signal) => {
        const row = current.current
        if (row?.status === 'ACTIVE') {
          const input = pendingDiscard.current ?? planningMutation(row.version)
          pendingDiscard.current = input
          await planningWrite<void>(planningPath(row.id), 'DELETE', input, signal)
          if (signal.aborted) return false
        }
        pendingDiscard.current = undefined
        pendingTurn.current = undefined
        pendingSave.current = undefined
        pendingCreate.current = undefined
        accept(undefined)
        setConflict(false)
        setUncertain(false)
        setSyncBlocked(false)
        return true
      }),
    [accept, execute],
  )

  const resolveConflict = useCallback(
    (keepLocal: boolean) => {
      const latest = current.current
      pendingDraft.current = undefined
      pendingTurn.current = undefined
      pendingSave.current = undefined
      pendingCreate.current = undefined
      pendingDiscard.current = undefined
      setConflict(false)
      setUncertain(false)
      setSyncBlocked(false)
      if (keepLocal) {
        setDirty(true)
        setRevision((old) => old + 1)
      } else {
        accept(latest)
      }
    },
    [accept],
  )

  return {
    session,
    settings,
    loaded,
    busy,
    dirty,
    valid,
    conflict,
    uncertain,
    editorRevision,
    changeDraft,
    send,
    save,
    reset,
    resolveConflict,
  }
}
