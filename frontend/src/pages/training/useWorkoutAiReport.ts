import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import { type ChatEvent, getNotices, readNotice } from '@/shared/jio/chatApi'
import { useJio } from '@/shared/jio/context'
import { registerActiveNoticeHandler } from '@/shared/jio/unread'
import { useJioStreamStatus } from '@/shared/jio/useJioEvents'
import {
  announceWorkoutReportUpdated,
  fetchWorkoutAiReportState,
  startWorkoutAiReport,
  type WorkoutAiReport,
  type WorkoutAiReportStatus,
} from '@/shared/training/workoutAiReport'
import { useToast } from '@/shared/ui/toast/toastContext'

type AiReportState = {
  key: string
  loaded: boolean
  status: WorkoutAiReportStatus
  report: WorkoutAiReport | null
  starting: boolean
}

const EMPTY_AI_REPORT: AiReportState = {
  key: '',
  loaded: false,
  status: 'NONE',
  report: null,
  starting: false,
}

export function useWorkoutAiReport({
  workoutId,
  cacheKey,
  enabled,
}: {
  workoutId: string
  cacheKey: string
  enabled: boolean
}) {
  const { t } = useTranslation('training')
  const toast = useToast()
  const toastRef = useRef(toast)
  useEffect(() => {
    toastRef.current = toast
  }, [toast])

  const jio = useJio()
  const streamStatus = useJioStreamStatus()
  const fastAiEnabled = jio.fastAiEnabled ?? jio.aiEnabled
  const refreshAiPlan = jio.refreshPlan

  const [state, setState] = useState<AiReportState>(EMPTY_AI_REPORT)
  const stateRef = useRef(state)
  useEffect(() => {
    stateRef.current = state
  }, [state])

  const active = enabled && !!workoutId
  const current: AiReportState =
    state.key === cacheKey
      ? state
      : {
          key: cacheKey,
          loaded: false,
          status: 'NONE',
          report: null,
          starting: false,
        }
  const isGeneratingRef = useRef(false)
  useEffect(() => {
    isGeneratingRef.current = current.status === 'GENERATING'
  }, [current.status])

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      if (!active) return
      const res = await fetchWorkoutAiReportState(workoutId, signal)
      if (signal?.aborted) return
      setState((old) => ({
        key: cacheKey,
        loaded: true,
        status: res.status,
        report: res.report,
        starting: res.status === 'GENERATING' ? false : old.key === cacheKey ? old.starting : false,
      }))
      if (res.status === 'READY') {
        refreshAiPlan?.()
        announceWorkoutReportUpdated()
      }
    },
    [active, workoutId, cacheKey, refreshAiPlan],
  )

  const generate = useCallback(async () => {
    if (!active || !fastAiEnabled) return
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    setState({
      key: cacheKey,
      loaded: true,
      status: 'GENERATING',
      report: null,
      starting: true,
    })
    try {
      const res = await startWorkoutAiReport(workoutId, timeZone)
      setState({
        key: cacheKey,
        loaded: true,
        status: res.status,
        report: res.report,
        starting: false,
      })
      if (res.status === 'READY') {
        refreshAiPlan?.()
        announceWorkoutReportUpdated()
      }
    } catch (error: unknown) {
      setState({
        key: cacheKey,
        loaded: true,
        status: 'NONE',
        report: null,
        starting: false,
      })
      toastRef.current.showError({
        id: 'training-ai-report',
        error: describeError(error),
      })
    }
  }, [active, fastAiEnabled, cacheKey, workoutId, refreshAiPlan])

  // 按需拉取已保存的小迹练后报告状态（不主动触发 AI 消耗）
  useEffect(() => {
    if (!active) return
    const existing = stateRef.current
    if (existing.key === cacheKey && existing.loaded && existing.status === 'READY') return

    const controller = new AbortController()
    void fetchWorkoutAiReportState(workoutId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return
        setState({
          key: cacheKey,
          loaded: true,
          status: res.status,
          report: res.report,
          starting: false,
        })
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setState((old) =>
          old.key === cacheKey && old.loaded
            ? old
            : {
                key: cacheKey,
                loaded: true,
                status: 'NONE',
                report: null,
                starting: false,
              },
        )
      })
    return () => controller.abort()
  }, [active, workoutId, cacheKey])

  // 停留在当前练后报告可见区时自动关闭本场报告红点并同步状态
  useEffect(() => {
    if (!active) return
    const unregister = registerActiveNoticeHandler(
      (event) =>
        event.kind === 'NOTIFICATION' &&
        !event.data.read &&
        event.data.kind === 'WORKOUT_REPORT' &&
        event.data.workoutId === workoutId,
    )
    const onStream = (rawEvent: Event) => {
      const event = (rawEvent as CustomEvent<ChatEvent>).detail
      if (
        !event ||
        event.kind !== 'NOTIFICATION' ||
        event.data.kind !== 'WORKOUT_REPORT' ||
        event.data.workoutId !== workoutId
      ) {
        return
      }
      void refresh().then(() => {
        if (event.data.outcome === 'FAILED') {
          refreshAiPlan?.()
          toastRef.current.show({
            id: `workout-report-failed:${workoutId}`,
            tone: 'warning',
            title: t(($) => $.report.aiReportFailedToast),
          })
        }
      })
    }
    const onReconnected = () => {
      if (isGeneratingRef.current) {
        void refresh()
      }
    }
    window.addEventListener('ji:jio-stream', onStream)
    window.addEventListener('ji:jio-stream-reconnected', onReconnected)
    return () => {
      unregister()
      window.removeEventListener('ji:jio-stream', onStream)
      window.removeEventListener('ji:jio-stream-reconnected', onReconnected)
    }
  }, [active, workoutId, refresh, refreshAiPlan, t])

  // 展示练后报告时自动将本场未读报告通知标为已读
  useEffect(() => {
    if (!active || document.visibilityState !== 'visible') return
    const abort = new AbortController()
    void getNotices(0, abort.signal)
      .then(async (page) => {
        for (const notice of page.items) {
          if (
            !notice.readAt &&
            notice.content.kind === 'WORKOUT_REPORT' &&
            notice.content.workoutId === workoutId
          ) {
            await readNotice(notice.id, abort.signal)
          }
        }
      })
      .catch(() => undefined)
    return () => abort.abort()
  }, [active, workoutId])

  // 仅在 SSE 降级时兜底轮询
  useEffect(() => {
    if (!active || current.status !== 'GENERATING' || streamStatus !== 'degraded') return
    let cancelled = false
    const timerId = window.setInterval(() => {
      if (cancelled || document.visibilityState === 'hidden' || !navigator.onLine) return
      void fetchWorkoutAiReportState(workoutId)
        .then((res) => {
          if (cancelled || res.status === 'GENERATING') return
          setState({
            key: cacheKey,
            loaded: true,
            status: res.status,
            report: res.report,
            starting: false,
          })
          if (res.status === 'READY') {
            refreshAiPlan?.()
            announceWorkoutReportUpdated()
          }
        })
        .catch(() => undefined)
    }, 10000)
    return () => {
      cancelled = true
      window.clearInterval(timerId)
    }
  }, [active, current.status, streamStatus, workoutId, cacheKey, refreshAiPlan])

  return {
    loaded: current.loaded,
    status: current.status,
    report: current.report,
    starting: current.starting,
    fastAiEnabled,
    generate,
  }
}
