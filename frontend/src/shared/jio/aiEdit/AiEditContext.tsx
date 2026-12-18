import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { announceAiPlanRefresh } from '@/shared/account/aiPlan'
import { announceNutritionUpdated } from '@/shared/nutrition/api'
import { dispatchWeeklyScheduleUpdated } from '@/shared/training/weeklySchedule'
import { type ChatEvent } from '@/shared/jio/chatApi'
import { useJio } from '@/shared/jio/context'
import { setActiveAiEditId } from '@/shared/jio/unread'
import { getJioStreamStatus, useJioStreamStatus } from '@/shared/jio/useJioEvents'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useToast } from '@/shared/ui/toast/toastContext'
import {
  type AiEditProposal,
  type AiEditTargetType,
  type StopAiEditResult,
  confirmAiEdit,
  createAiEdit,
  currentBrowserTimeZone,
  discardAiEdit,
  getAiEditProposal,
  listPendingAiEdits,
  rebaseAiEdit,
  refineAiEdit,
  stopAiEdit,
} from './api'

import { AiEditContext, type AiEditContextValue, type AiEditTargetRequest } from './context'

function matchesTarget(
  item: AiEditProposal,
  targetType: AiEditTargetType,
  targetId?: string | null,
) {
  return item.targetType === targetType && (item.targetId ?? null) === (targetId ?? null)
}

function pickNewerProposal(
  existing: AiEditProposal | undefined,
  incoming: AiEditProposal,
): AiEditProposal {
  if (!existing || existing.id !== incoming.id) return incoming
  const existingTime = Date.parse(existing.updatedAt)
  const incomingTime = Date.parse(incoming.updatedAt)
  if (Number.isFinite(existingTime) && Number.isFinite(incomingTime)) {
    if (existingTime > incomingTime) return existing
    if (
      existingTime === incomingTime &&
      existing.status !== 'GENERATING' &&
      incoming.status === 'GENERATING'
    ) {
      return existing
    }
  }
  return incoming
}

function upsertProposal(list: AiEditProposal[], incoming: AiEditProposal): AiEditProposal[] {
  let found = false
  const next: AiEditProposal[] = []
  for (const item of list) {
    if (item.id === incoming.id) {
      next.push(pickNewerProposal(item, incoming))
      found = true
    } else if (!matchesTarget(item, incoming.targetType, incoming.targetId)) {
      next.push(item)
    }
  }
  return found ? next : [incoming, ...next]
}

function broadcastDomainRefresh(targetType: AiEditTargetType) {
  switch (targetType) {
    case 'TRAINING_PLAN':
      window.dispatchEvent(new CustomEvent('ji:plans-updated'))
      window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
      break
    case 'WEEKLY_SCHEDULE':
      dispatchWeeklyScheduleUpdated()
      window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
      break
    case 'ACTIVE_WORKOUT':
    case 'WORKOUT_RECORD':
      window.dispatchEvent(new CustomEvent('ji:workout-updated'))
      window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
      break
    case 'MEAL':
    case 'MEAL_TEMPLATE':
    case 'NUTRITION_PROFILE':
      announceNutritionUpdated()
      window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
      break
  }
}

export function AiEditProvider({ userId, children }: { userId: string; children: ReactNode }) {
  const { t } = useTranslation('jio')
  const jio = useJio()
  const toast = useToast()
  const streamStatus = useJioStreamStatus()

  const [pendingEdits, setPendingEdits] = useState<AiEditProposal[]>([])
  const [open, setOpen] = useState(false)
  const [target, setTarget] = useState<AiEditTargetRequest>()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const [proposal, setProposal] = useState<AiEditProposal>()
  const [loadingProposal, setLoadingProposal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [stopping, setStopping] = useState(false)
  const [busyProposalId, setBusyProposalId] = useState<string | null>(null)
  const [adjustToken, setAdjustToken] = useState(0)
  const [staleConflict, setStaleConflict] = useState(false)
  const [error, setError] = useState<ErrorDescription>()

  const activeProposalIdRef = useRef<string | undefined>(undefined)
  const activeTargetRef = useRef<AiEditTargetRequest | undefined>(undefined)
  const proposalRef = useRef<AiEditProposal | undefined>(undefined)
  const pendingEditsRef = useRef<AiEditProposal[]>([])
  const initialLoadedRef = useRef(false)
  const inFlightFetchRef = useRef(new Map<string, AbortController>())
  const recentLocalStopRef = useRef<{ id: string; status: string; at: number } | null>(null)
  const submittingRef = useRef(false)

  useEffect(() => {
    activeProposalIdRef.current = open ? proposal?.id : undefined
    activeTargetRef.current = open ? target : undefined
    proposalRef.current = open ? proposal : undefined
  }, [open, proposal, target])

  useEffect(() => {
    pendingEditsRef.current = pendingEdits
  }, [pendingEdits])

  const abortInFlightFetch = useCallback((proposalId: string) => {
    const controller = inFlightFetchRef.current.get(proposalId)
    if (controller) {
      controller.abort()
      inFlightFetchRef.current.delete(proposalId)
    }
  }, [])

  const attachMatchingFromList = useCallback((list: AiEditProposal[]) => {
    const currentId = activeProposalIdRef.current
    if (currentId) {
      const matched = list.find((item) => item.id === currentId)
      if (matched) setProposal((prev) => pickNewerProposal(prev, matched))
      return
    }
    const currentTarget = activeTargetRef.current
    if (currentTarget) {
      const matched = list.find((item) =>
        matchesTarget(item, currentTarget.targetType, currentTarget.targetId),
      )
      if (matched) setProposal((prev) => pickNewerProposal(prev, matched))
    }
  }, [])

  const syncPendingForTarget = useCallback(
    async (targetToMatch: { targetType: AiEditTargetType; targetId?: string | null }) => {
      try {
        const list = await listPendingAiEdits()
        initialLoadedRef.current = true
        setPendingEdits((old) => {
          const oldMap = new Map(old.map((item) => [item.id, item]))
          return list.map((item) => pickNewerProposal(oldMap.get(item.id), item))
        })
        return list.find((item) =>
          matchesTarget(item, targetToMatch.targetType, targetToMatch.targetId),
        )
      } catch {
        return undefined
      }
    },
    [],
  )

  useEffect(() => {
    initialLoadedRef.current = false
    if (!userId) {
      setActiveAiEditId(null)
      return
    }
    const abort = new AbortController()
    const inFlightFetches = inFlightFetchRef.current

    const refreshAll = (checkGeneratingResolution = false) => {
      const watchedGeneratingIds = new Set<string>()
      if (checkGeneratingResolution) {
        for (const item of pendingEditsRef.current) {
          if (item.status === 'GENERATING') watchedGeneratingIds.add(item.id)
        }
        if (proposalRef.current?.status === 'GENERATING') {
          watchedGeneratingIds.add(proposalRef.current.id)
        }
      }
      void listPendingAiEdits(abort.signal)
        .then((list) => {
          if (abort.signal.aborted) return
          initialLoadedRef.current = true
          const oldMap = new Map(pendingEditsRef.current.map((item) => [item.id, item]))
          const mergedList = list.map((item) => pickNewerProposal(oldMap.get(item.id), item))
          setPendingEdits(mergedList)
          attachMatchingFromList(mergedList)
          if (checkGeneratingResolution && watchedGeneratingIds.size > 0) {
            const resolved = Array.from(watchedGeneratingIds).some((id) => {
              const found = mergedList.find((item) => item.id === id)
              return !found || found.status !== 'GENERATING'
            })
            if (resolved) {
              announceAiPlanRefresh()
            }
          }
        })
        .catch(() => undefined)
    }

    const onAiEditUpdated = (rawEvent: Event) => {
      const detail = (rawEvent as CustomEvent<ChatEvent['data'] | undefined>).detail
      const proposalId = typeof detail?.proposalId === 'string' ? detail.proposalId : undefined
      const status = typeof detail?.status === 'string' ? detail.status : undefined
      const targetType =
        typeof detail?.targetType === 'string' ? (detail.targetType as AiEditTargetType) : undefined

      if (!proposalId) {
        refreshAll(true)
        return
      }

      if (status === 'APPLIED' || status === 'DISCARDED') {
        abortInFlightFetch(proposalId)
        if (recentLocalStopRef.current?.id === proposalId) {
          recentLocalStopRef.current = null
        }
        const wasTracked = pendingEditsRef.current.some((item) => item.id === proposalId)
        setPendingEdits((old) => old.filter((item) => item.id !== proposalId))
        if (activeProposalIdRef.current === proposalId) {
          setActiveAiEditId(null)
          setProposal(undefined)
          setTarget(undefined)
          setStaleConflict(false)
          setOpen(false)
        }
        if (status === 'APPLIED' && wasTracked && targetType) {
          broadcastDomainRefresh(targetType)
        }
        return
      }

      const recentStop = recentLocalStopRef.current
      if (
        recentStop &&
        recentStop.id === proposalId &&
        recentStop.status === status &&
        Date.now() - recentStop.at < 5000
      ) {
        recentLocalStopRef.current = null
        return
      }

      announceAiPlanRefresh()
      abortInFlightFetch(proposalId)
      const controller = new AbortController()
      inFlightFetches.set(proposalId, controller)
      void getAiEditProposal(proposalId, controller.signal)
        .then((fresh) => {
          if (controller.signal.aborted || abort.signal.aborted) return
          setPendingEdits((old) => upsertProposal(old, fresh))
          const currentTarget = activeTargetRef.current
          if (
            activeProposalIdRef.current === fresh.id ||
            (!activeProposalIdRef.current &&
              currentTarget &&
              matchesTarget(fresh, currentTarget.targetType, currentTarget.targetId))
          ) {
            setProposal((prev) => pickNewerProposal(prev, fresh))
          }
        })
        .catch((failure: unknown) => {
          if (controller.signal.aborted || abort.signal.aborted) return
          if (failure instanceof ApiError && failure.status === 404) {
            setPendingEdits((old) => old.filter((item) => item.id !== proposalId))
            if (activeProposalIdRef.current === proposalId) {
              setActiveAiEditId(null)
              setProposal(undefined)
              setStaleConflict(false)
            }
          }
        })
        .finally(() => {
          if (inFlightFetches.get(proposalId) === controller) {
            inFlightFetches.delete(proposalId)
          }
        })
    }

    const onReconnected = () => {
      refreshAll(true)
    }

    refreshAll(false)
    window.addEventListener('ji:ai-edit-updated', onAiEditUpdated)
    window.addEventListener('ji:jio-stream-reconnected', onReconnected)
    return () => {
      abort.abort()
      for (const controller of inFlightFetches.values()) {
        controller.abort()
      }
      inFlightFetches.clear()
      window.removeEventListener('ji:ai-edit-updated', onAiEditUpdated)
      window.removeEventListener('ji:jio-stream-reconnected', onReconnected)
    }
  }, [userId, attachMatchingFromList, abortInFlightFetch])

  useEffect(() => {
    const actionableId =
      open && proposal && (proposal.status === 'READY' || proposal.status === 'FAILED')
        ? proposal.id
        : null
    setActiveAiEditId(actionableId)
    return () => setActiveAiEditId(null)
  }, [open, proposal])

  const generatingIdsKey = useMemo(() => {
    const ids = new Set<string>()
    for (const item of pendingEdits) {
      if (item.status === 'GENERATING') ids.add(item.id)
    }
    if (proposal?.status === 'GENERATING') ids.add(proposal.id)
    return Array.from(ids).sort().join(',')
  }, [pendingEdits, proposal])

  // Degraded-only fallback polling when SSE stream is unhealthy.
  useEffect(() => {
    if (!userId || !generatingIdsKey || streamStatus !== 'degraded') return
    const watchedIds = new Set(generatingIdsKey.split(','))
    const abort = new AbortController()
    const poll = () => {
      if (document.visibilityState === 'hidden' || !navigator.onLine) return
      void listPendingAiEdits(abort.signal)
        .then((list) => {
          if (abort.signal.aborted) return
          const oldMap = new Map(pendingEditsRef.current.map((item) => [item.id, item]))
          const mergedList = list.map((item) => pickNewerProposal(oldMap.get(item.id), item))
          setPendingEdits(mergedList)
          attachMatchingFromList(mergedList)
          const resolved = Array.from(watchedIds).some((id) => {
            const found = mergedList.find((item) => item.id === id)
            return !found || found.status !== 'GENERATING'
          })
          if (resolved) {
            announceAiPlanRefresh()
          }
        })
        .catch(() => undefined)
    }
    const timer = setInterval(poll, 10000)
    return () => {
      abort.abort()
      clearInterval(timer)
    }
  }, [userId, generatingIdsKey, streamStatus, attachMatchingFromList])

  const hasPendingFor = useCallback(
    (targetType: AiEditTargetType, targetId?: string | null) =>
      pendingEdits.some((item) => matchesTarget(item, targetType, targetId)),
    [pendingEdits],
  )

  const getPendingFor = useCallback(
    (targetType: AiEditTargetType, targetId?: string | null) =>
      pendingEdits.find((item) => matchesTarget(item, targetType, targetId)),
    [pendingEdits],
  )

  const openForTarget = useCallback(
    (nextTarget: AiEditTargetRequest) => {
      setError(undefined)
      setStaleConflict(false)
      setAnchorEl(nextTarget.anchorEl ?? null)
      setTarget({
        targetType: nextTarget.targetType,
        targetId: nextTarget.targetId,
        targetName: nextTarget.targetName,
        timeZone: nextTarget.timeZone,
        scopeLabel: nextTarget.scopeLabel,
        instructionPrefix: nextTarget.instructionPrefix,
      })
      const existing = pendingEdits.find((item) =>
        matchesTarget(item, nextTarget.targetType, nextTarget.targetId),
      )
      if (existing) {
        setProposal(existing)
        setOpen(true)
        setLoadingProposal(true)
        void getAiEditProposal(existing.id)
          .then((fresh) => {
            setProposal(fresh)
            setPendingEdits((old) => old.map((item) => (item.id === fresh.id ? fresh : item)))
          })
          .catch((failure: unknown) => {
            if (failure instanceof ApiError && failure.status === 404) {
              setPendingEdits((old) => old.filter((item) => item.id !== existing.id))
              if (activeProposalIdRef.current === existing.id) {
                setProposal(undefined)
              }
            }
          })
          .finally(() => setLoadingProposal(false))
      } else {
        setProposal(undefined)
        setLoadingProposal(false)
        setOpen(true)
        if (!initialLoadedRef.current || getJioStreamStatus() === 'degraded') {
          void syncPendingForTarget(nextTarget).then((matched) => {
            if (!matched) return
            const currentTarget = activeTargetRef.current
            if (
              !activeProposalIdRef.current &&
              currentTarget &&
              currentTarget.targetType === nextTarget.targetType &&
              (currentTarget.targetId ?? null) === (nextTarget.targetId ?? null)
            ) {
              setProposal((prev) => pickNewerProposal(prev, matched))
            }
          })
        }
      }
    },
    [pendingEdits, syncPendingForTarget],
  )

  const openProposal = useCallback(
    (proposalId: string, nextAnchorEl?: HTMLElement | null, options?: { adjust?: boolean }) => {
      setError(undefined)
      setStaleConflict(false)
      setAnchorEl(nextAnchorEl ?? null)
      if (options?.adjust) {
        setAdjustToken((count) => count + 1)
      }
      const cached = pendingEdits.find((item) => item.id === proposalId)
      if (cached) {
        setTarget({
          targetType: cached.targetType,
          targetId: cached.targetId,
          targetName: cached.targetName,
        })
        setProposal(cached)
      } else {
        setProposal(undefined)
      }
      setOpen(true)
      setLoadingProposal(true)
      void getAiEditProposal(proposalId)
        .then((fresh) => {
          setProposal(fresh)
          setTarget({
            targetType: fresh.targetType,
            targetId: fresh.targetId,
            targetName: fresh.targetName,
          })
          setPendingEdits((old) => {
            const exists = old.some((item) => item.id === fresh.id)
            return exists
              ? old.map((item) => (item.id === fresh.id ? fresh : item))
              : [fresh, ...old]
          })
        })
        .catch((failure: unknown) => {
          setError(describeError(failure))
          setPendingEdits((old) => old.filter((item) => item.id !== proposalId))
        })
        .finally(() => setLoadingProposal(false))
    },
    [pendingEdits],
  )

  const closeDialog = useCallback(() => {
    setOpen(false)
    setError(undefined)
    setStaleConflict(false)
  }, [])

  const handleApiFailure = useCallback(
    (failure: unknown) => {
      if (failure instanceof ApiError) {
        if (failure.code === 'AI_QUOTA_EXCEEDED') {
          jio.refreshPlan?.()
          jio.openUpgradeDialog?.('quota_exceeded')
          return
        }
        if (failure.code === 'AI_BYOK_CONNECTION_REQUIRED') {
          jio.openUpgradeDialog?.('byok_required')
          return
        }
        if (failure.code === 'AI_EDIT_STALE') {
          setStaleConflict(true)
        }
      }
      setError(describeError(failure))
    },
    [jio],
  )

  const submitInstruction = useCallback(
    async (instruction: string) => {
      if (!target || submitting || stopping || submittingRef.current) return false
      const trimmed = instruction.trim()
      if (!trimmed) return false
      const rawPrefix = target.instructionPrefix ?? ''
      const prefix = rawPrefix.trim() ? rawPrefix : ''
      const finalInstruction =
        prefix && !trimmed.startsWith(prefix) ? `${prefix}${trimmed}` : trimmed
      submittingRef.current = true
      setSubmitting(true)
      setError(undefined)
      setStaleConflict(false)
      try {
        const created = await createAiEdit({
          targetType: target.targetType,
          targetId: target.targetId ?? null,
          instruction: finalInstruction,
          timeZone: target.timeZone ?? currentBrowserTimeZone(),
        })
        recentLocalStopRef.current = null
        setProposal((prev) => pickNewerProposal(prev, created))
        setPendingEdits((old) => upsertProposal(old, created))
        announceAiPlanRefresh()
        return true
      } catch (failure: unknown) {
        if (failure instanceof ApiError && failure.code === 'AI_EDIT_GENERATING') {
          const matched = await syncPendingForTarget(target)
          if (matched) {
            const currentTarget = activeTargetRef.current
            if (
              currentTarget &&
              currentTarget.targetType === target.targetType &&
              (currentTarget.targetId ?? null) === (target.targetId ?? null)
            ) {
              setProposal(matched)
              setError(undefined)
            }
            return false
          }
        }
        handleApiFailure(failure)
        return false
      } finally {
        submittingRef.current = false
        setSubmitting(false)
      }
    },
    [target, submitting, stopping, handleApiFailure, syncPendingForTarget],
  )

  const submitRefine = useCallback(
    async (instruction: string) => {
      if (!proposal || submitting || stopping || submittingRef.current) return false
      const trimmed = instruction.trim()
      if (!trimmed) return false
      submittingRef.current = true
      setSubmitting(true)
      setError(undefined)
      setStaleConflict(false)
      try {
        const next = await refineAiEdit(proposal.id, trimmed)
        recentLocalStopRef.current = null
        setProposal((prev) => pickNewerProposal(prev, next))
        setPendingEdits((old) => upsertProposal(old, next))
        announceAiPlanRefresh()
        return true
      } catch (failure: unknown) {
        if (failure instanceof ApiError && failure.code === 'AI_EDIT_GENERATING') {
          const matched = await syncPendingForTarget({
            targetType: proposal.targetType,
            targetId: proposal.targetId,
          })
          if (matched) {
            if (
              activeProposalIdRef.current === proposal.id ||
              activeProposalIdRef.current === matched.id
            ) {
              setProposal(matched)
              setError(undefined)
            }
            return false
          }
        }
        handleApiFailure(failure)
        return false
      } finally {
        submittingRef.current = false
        setSubmitting(false)
      }
    },
    [proposal, submitting, stopping, handleApiFailure, syncPendingForTarget],
  )

  const submitRebase = useCallback(async () => {
    if (!proposal || submitting || stopping || submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setError(undefined)
    setStaleConflict(false)
    try {
      const next = await rebaseAiEdit(proposal.id)
      recentLocalStopRef.current = null
      setProposal((prev) => pickNewerProposal(prev, next))
      setPendingEdits((old) => upsertProposal(old, next))
      announceAiPlanRefresh()
    } catch (failure: unknown) {
      if (failure instanceof ApiError && failure.code === 'AI_EDIT_GENERATING') {
        const matched = await syncPendingForTarget({
          targetType: proposal.targetType,
          targetId: proposal.targetId,
        })
        if (matched) {
          if (
            activeProposalIdRef.current === proposal.id ||
            activeProposalIdRef.current === matched.id
          ) {
            setProposal(matched)
            setError(undefined)
          }
          return
        }
      }
      handleApiFailure(failure)
    } finally {
      submittingRef.current = false
      setSubmitting(false)
    }
  }, [proposal, submitting, stopping, handleApiFailure, syncPendingForTarget])

  const confirmProposal = useCallback(
    async (proposalId: string) => {
      if (!proposalId || confirming || discarding || stopping) return
      setConfirming(true)
      setBusyProposalId(proposalId)
      if (activeProposalIdRef.current === proposalId) {
        setError(undefined)
      }
      try {
        abortInFlightFetch(proposalId)
        const result = await confirmAiEdit(proposalId)
        abortInFlightFetch(proposalId)
        setPendingEdits((old) => old.filter((item) => item.id !== proposalId))
        if (activeProposalIdRef.current === proposalId) {
          // Immediately purge all client-side temporary proposal and dialogue state.
          setActiveAiEditId(null)
          setProposal(undefined)
          setTarget(undefined)
          setStaleConflict(false)
          setOpen(false)
        }
        broadcastDomainRefresh(result.targetType)
        window.dispatchEvent(new CustomEvent('ji:jio-notifications'))
        toast.show({
          id: 'ai-edit-confirmed',
          tone: 'success',
          title: (
            <LocalizedText ns="jio">
              {(translate) =>
                translate(($) => $.aiEdit.confirmedToast, {
                  name: result.targetName || t(($) => $.aiEdit.title),
                })
              }
            </LocalizedText>
          ),
          description:
            result.notices.length > 0 ? (
              <LocalizedText ns="jio">
                {(translate) =>
                  translate(($) => $.aiEdit.skippedSetsNotice, {
                    count: Number(result.notices[0]) || 1,
                  })
                }
              </LocalizedText>
            ) : undefined,
        })
      } catch (failure: unknown) {
        if (activeProposalIdRef.current === proposalId) {
          handleApiFailure(failure)
        } else if (failure instanceof ApiError && failure.code === 'AI_EDIT_STALE') {
          openProposal(proposalId)
          setStaleConflict(true)
          setError(describeError(failure))
        } else if (
          failure instanceof ApiError &&
          (failure.code === 'AI_QUOTA_EXCEEDED' || failure.code === 'AI_BYOK_CONNECTION_REQUIRED')
        ) {
          handleApiFailure(failure)
        } else {
          toast.showError({ id: 'ai-edit-error', error: describeError(failure) })
        }
      } finally {
        setConfirming(false)
        setBusyProposalId(null)
      }
    },
    [
      confirming,
      discarding,
      stopping,
      handleApiFailure,
      openProposal,
      abortInFlightFetch,
      toast,
      t,
    ],
  )

  const discardProposal = useCallback(
    async (proposalId: string) => {
      if (!proposalId || confirming || discarding || stopping) return
      setDiscarding(true)
      setBusyProposalId(proposalId)
      if (activeProposalIdRef.current === proposalId) {
        setError(undefined)
      }
      try {
        abortInFlightFetch(proposalId)
        await discardAiEdit(proposalId)
        abortInFlightFetch(proposalId)
        setPendingEdits((old) => old.filter((item) => item.id !== proposalId))
        if (activeProposalIdRef.current === proposalId) {
          setActiveAiEditId(null)
          setProposal(undefined)
          setTarget(undefined)
          setStaleConflict(false)
          setOpen(false)
        }
        window.dispatchEvent(new CustomEvent('ji:jio-notifications'))
      } catch (failure: unknown) {
        if (failure instanceof ApiError && failure.status === 404) {
          abortInFlightFetch(proposalId)
          setPendingEdits((old) => old.filter((item) => item.id !== proposalId))
          if (activeProposalIdRef.current === proposalId) {
            setActiveAiEditId(null)
            setProposal(undefined)
            setTarget(undefined)
            setOpen(false)
          }
          window.dispatchEvent(new CustomEvent('ji:jio-notifications'))
          return
        }
        if (activeProposalIdRef.current === proposalId) {
          handleApiFailure(failure)
        } else {
          toast.showError({ id: 'ai-edit-error', error: describeError(failure) })
        }
      } finally {
        setDiscarding(false)
        setBusyProposalId(null)
      }
    },
    [confirming, discarding, stopping, handleApiFailure, abortInFlightFetch, toast],
  )

  const confirmCurrent = useCallback(async () => {
    if (!proposal) return
    await confirmProposal(proposal.id)
  }, [proposal, confirmProposal])

  const discardCurrent = useCallback(async () => {
    if (!proposal || confirming || discarding || stopping) {
      if (!confirming && !discarding && !stopping) {
        setOpen(false)
        setProposal(undefined)
        setTarget(undefined)
      }
      return
    }
    await discardProposal(proposal.id)
  }, [proposal, confirming, discarding, stopping, discardProposal])

  const stopCurrent = useCallback(async (): Promise<StopAiEditResult | null> => {
    if (!proposal || confirming || discarding || stopping) return null
    const proposalId = proposal.id
    setStopping(true)
    setBusyProposalId(proposalId)
    if (activeProposalIdRef.current === proposalId) {
      setError(undefined)
    }
    try {
      abortInFlightFetch(proposalId)
      const result = await stopAiEdit(proposalId)
      abortInFlightFetch(proposalId)
      if (result.proposal) {
        const nextProposal = result.proposal
        if (nextProposal.status === 'READY') {
          recentLocalStopRef.current = { id: nextProposal.id, status: 'READY', at: Date.now() }
        }
        setPendingEdits((old) => upsertProposal(old, nextProposal))
        if (activeProposalIdRef.current === proposalId) {
          setProposal((prev) => pickNewerProposal(prev, nextProposal))
        }
      } else {
        setPendingEdits((old) => old.filter((item) => item.id !== proposalId))
        if (activeProposalIdRef.current === proposalId) {
          setActiveAiEditId(null)
          setProposal(undefined)
          setStaleConflict(false)
        }
      }
      window.dispatchEvent(new CustomEvent('ji:jio-notifications'))
      return result
    } catch (failure: unknown) {
      if (failure instanceof ApiError && failure.status === 404) {
        abortInFlightFetch(proposalId)
        setPendingEdits((old) => old.filter((item) => item.id !== proposalId))
        if (activeProposalIdRef.current === proposalId) {
          setActiveAiEditId(null)
          setProposal(undefined)
          setStaleConflict(false)
        }
        window.dispatchEvent(new CustomEvent('ji:jio-notifications'))
        return { stopped: false, proposal: null }
      }
      if (activeProposalIdRef.current === proposalId) {
        handleApiFailure(failure)
      } else {
        toast.showError({ id: 'ai-edit-error', error: describeError(failure) })
      }
      return null
    } finally {
      setStopping(false)
      setBusyProposalId(null)
    }
  }, [proposal, confirming, discarding, stopping, handleApiFailure, abortInFlightFetch, toast])

  const clearError = useCallback(() => setError(undefined), [])

  const value = useMemo<AiEditContextValue>(
    () => ({
      pendingEdits,
      open,
      target,
      anchorEl,
      proposal,
      loadingProposal,
      submitting,
      confirming,
      discarding,
      stopping,
      busyProposalId,
      adjustToken,
      staleConflict,
      error,
      hasPendingFor,
      getPendingFor,
      openForTarget,
      openProposal,
      closeDialog,
      submitInstruction,
      submitRefine,
      submitRebase,
      confirmCurrent,
      discardCurrent,
      stopCurrent,
      confirmProposal,
      discardProposal,
      clearError,
    }),
    [
      pendingEdits,
      open,
      target,
      anchorEl,
      proposal,
      loadingProposal,
      submitting,
      confirming,
      discarding,
      stopping,
      busyProposalId,
      adjustToken,
      staleConflict,
      error,
      hasPendingFor,
      getPendingFor,
      openForTarget,
      openProposal,
      closeDialog,
      submitInstruction,
      submitRefine,
      submitRebase,
      confirmCurrent,
      discardCurrent,
      stopCurrent,
      confirmProposal,
      discardProposal,
      clearError,
    ],
  )

  return <AiEditContext.Provider value={value}>{children}</AiEditContext.Provider>
}
