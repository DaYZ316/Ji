import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { announceAiPlanRefresh } from '@/shared/account/aiPlan'
import { announceNutritionUpdated } from '@/shared/nutrition/api'
import { dispatchWeeklyScheduleUpdated } from '@/shared/training/weeklySchedule'
import { useJio } from '@/shared/jio/context'
import { setActiveAiEditId } from '@/shared/jio/unread'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useToast } from '@/shared/ui/toast/toastContext'
import {
  type AiEditProposal,
  type AiEditTargetType,
  confirmAiEdit,
  createAiEdit,
  currentBrowserTimeZone,
  discardAiEdit,
  getAiEditProposal,
  listPendingAiEdits,
  rebaseAiEdit,
  refineAiEdit,
} from './api'

import { AiEditContext, type AiEditContextValue, type AiEditTargetRequest } from './context'

function matchesTarget(
  item: AiEditProposal,
  targetType: AiEditTargetType,
  targetId?: string | null,
) {
  return item.targetType === targetType && (item.targetId ?? null) === (targetId ?? null)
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

  const [pendingEdits, setPendingEdits] = useState<AiEditProposal[]>([])
  const [open, setOpen] = useState(false)
  const [target, setTarget] = useState<AiEditTargetRequest>()
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null)
  const [proposal, setProposal] = useState<AiEditProposal>()
  const [loadingProposal, setLoadingProposal] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [discarding, setDiscarding] = useState(false)
  const [busyProposalId, setBusyProposalId] = useState<string | null>(null)
  const [adjustToken, setAdjustToken] = useState(0)
  const [staleConflict, setStaleConflict] = useState(false)
  const [error, setError] = useState<ErrorDescription>()

  const activeProposalIdRef = useRef<string | undefined>(undefined)

  useEffect(() => {
    activeProposalIdRef.current = open ? proposal?.id : undefined
  }, [open, proposal?.id])

  useEffect(() => {
    if (!userId) {
      setActiveAiEditId(null)
      return
    }
    const abort = new AbortController()
    const load = () => {
      void listPendingAiEdits(abort.signal)
        .then((list) => {
          if (abort.signal.aborted) return
          setPendingEdits(list)
          const currentId = activeProposalIdRef.current
          if (currentId) {
            const matched = list.find((item) => item.id === currentId)
            if (matched) setProposal(matched)
          }
        })
        .catch(() => undefined)
    }
    load()
    window.addEventListener('ji:ai-edit-updated', load)
    window.addEventListener('ji:jio-notifications', load)
    return () => {
      abort.abort()
      window.removeEventListener('ji:ai-edit-updated', load)
      window.removeEventListener('ji:jio-notifications', load)
    }
  }, [userId])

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
  }, [pendingEdits, proposal?.id, proposal?.status])

  // Keep polling background generation even when navigating across pages or closing the mini-window.
  useEffect(() => {
    if (!userId || !generatingIdsKey) return
    const watchedIds = new Set(generatingIdsKey.split(','))
    const abort = new AbortController()
    const poll = () => {
      void listPendingAiEdits(abort.signal)
        .then((list) => {
          if (abort.signal.aborted) return
          setPendingEdits(list)
          const currentId = activeProposalIdRef.current
          if (currentId) {
            const matched = list.find((item) => item.id === currentId)
            if (matched) setProposal(matched)
          }
          const resolved = Array.from(watchedIds).some((id) => {
            const found = list.find((item) => item.id === id)
            return !found || found.status !== 'GENERATING'
          })
          if (resolved) {
            announceAiPlanRefresh()
          }
        })
        .catch(() => undefined)
    }
    const timer = setInterval(poll, 2500)
    return () => {
      abort.abort()
      clearInterval(timer)
    }
  }, [userId, generatingIdsKey])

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
          .catch(() => undefined)
          .finally(() => setLoadingProposal(false))
      } else {
        setProposal(undefined)
        setLoadingProposal(false)
        setOpen(true)
      }
    },
    [pendingEdits],
  )

  const openProposal = useCallback(
    (
      proposalId: string,
      nextAnchorEl?: HTMLElement | null,
      options?: { adjust?: boolean },
    ) => {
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
      if (!target || submitting) return false
      const trimmed = instruction.trim()
      if (!trimmed) return false
      setSubmitting(true)
      setError(undefined)
      setStaleConflict(false)
      try {
        const created = await createAiEdit({
          targetType: target.targetType,
          targetId: target.targetId ?? null,
          instruction: trimmed,
          timeZone: target.timeZone ?? currentBrowserTimeZone(),
        })
        setProposal(created)
        setPendingEdits((old) => [
          created,
          ...old.filter((item) => !matchesTarget(item, created.targetType, created.targetId)),
        ])
        announceAiPlanRefresh()
        return true
      } catch (failure: unknown) {
        handleApiFailure(failure)
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [target, submitting, handleApiFailure],
  )

  const submitRefine = useCallback(
    async (instruction: string) => {
      if (!proposal || submitting) return false
      const trimmed = instruction.trim()
      if (!trimmed) return false
      setSubmitting(true)
      setError(undefined)
      setStaleConflict(false)
      try {
        const next = await refineAiEdit(proposal.id, trimmed)
        setProposal(next)
        setPendingEdits((old) => old.map((item) => (item.id === next.id ? next : item)))
        announceAiPlanRefresh()
        return true
      } catch (failure: unknown) {
        handleApiFailure(failure)
        return false
      } finally {
        setSubmitting(false)
      }
    },
    [proposal, submitting, handleApiFailure],
  )

  const submitRebase = useCallback(async () => {
    if (!proposal || submitting) return
    setSubmitting(true)
    setError(undefined)
    setStaleConflict(false)
    try {
      const next = await rebaseAiEdit(proposal.id)
      setProposal(next)
      setPendingEdits((old) => old.map((item) => (item.id === next.id ? next : item)))
      announceAiPlanRefresh()
    } catch (failure: unknown) {
      handleApiFailure(failure)
    } finally {
      setSubmitting(false)
    }
  }, [proposal, submitting, handleApiFailure])

  const confirmProposal = useCallback(
    async (proposalId: string) => {
      if (!proposalId || confirming || discarding) return
      setConfirming(true)
      setBusyProposalId(proposalId)
      if (activeProposalIdRef.current === proposalId) {
        setError(undefined)
      }
      try {
        const result = await confirmAiEdit(proposalId)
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
    [confirming, discarding, handleApiFailure, openProposal, toast, t],
  )

  const discardProposal = useCallback(
    async (proposalId: string) => {
      if (!proposalId || confirming || discarding) return
      setDiscarding(true)
      setBusyProposalId(proposalId)
      if (activeProposalIdRef.current === proposalId) {
        setError(undefined)
      }
      try {
        await discardAiEdit(proposalId)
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
    [confirming, discarding, handleApiFailure, toast],
  )

  const confirmCurrent = useCallback(async () => {
    if (!proposal) return
    await confirmProposal(proposal.id)
  }, [proposal, confirmProposal])

  const discardCurrent = useCallback(async () => {
    if (!proposal || confirming || discarding) {
      setOpen(false)
      setProposal(undefined)
      setTarget(undefined)
      return
    }
    await discardProposal(proposal.id)
  }, [proposal, confirming, discarding, discardProposal])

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
      confirmProposal,
      discardProposal,
      clearError,
    ],
  )

  return <AiEditContext.Provider value={value}>{children}</AiEditContext.Provider>
}
