import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { requestJson } from '@/shared/api/client'
import { useJio } from '@/shared/jio/context'
import { Skeleton } from '@/shared/ui/Skeleton'
import { type Plan, planPath } from './api'
import type { AgentTool, JioTask } from './jioApi'
import { planDetailRoute } from './planRoutes'
import styles from './JioSavedPlanCard.module.css'

type PlanSummaryData = {
  name: string
  exerciseCount: number
  setCount: number
}

function summarizePlan(value: unknown, planId: string): PlanSummaryData | undefined {
  if (!value || typeof value !== 'object') return undefined
  const record = value as Record<string, unknown>
  if (
    record.id !== planId ||
    typeof record.name !== 'string' ||
    !record.name.trim() ||
    !Array.isArray(record.exercises)
  )
    return undefined
  let setCount = 0
  for (const exercise of record.exercises) {
    if (
      exercise &&
      typeof exercise === 'object' &&
      'sets' in exercise &&
      Array.isArray(exercise.sets)
    )
      setCount += exercise.sets.length
  }
  return {
    name: record.name.trim(),
    exerciseCount: record.exercises.length,
    setCount,
  }
}

export function readSavedPlanFromTools(
  tools: AgentTool[],
  planId: string,
): PlanSummaryData | undefined {
  for (let index = tools.length - 1; index >= 0; index -= 1) {
    const tool = tools[index]
    if (
      tool.state !== 'SUCCEEDED' ||
      !['plan_create', 'plan_update', 'plan_copy'].includes(tool.name) ||
      !tool.result ||
      typeof tool.result !== 'object' ||
      !('data' in tool.result)
    )
      continue
    const summary = summarizePlan(tool.result.data, planId)
    if (summary) return summary
  }
  return undefined
}

export function JioSavedPlanCard({
  planId,
  active,
  tools,
  preview,
}: {
  planId: string
  active: boolean
  tools: AgentTool[]
  preview?: JioTask['preview']
}) {
  const { t } = useTranslation('jio')
  const jio = useJio()
  const [fetched, setFetched] = useState<{ planId: string; data?: PlanSummaryData }>()

  const toolSnapshot = useMemo(() => {
    const fromTools = readSavedPlanFromTools(tools, planId)
    if (fromTools) return fromTools
    if (preview && !('before' in preview)) return summarizePlan(preview, planId)
    return undefined
  }, [tools, preview, planId])

  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    void requestJson<Plan>(planPath(planId), { signal: abort.signal })
      .then((plan) => {
        if (abort.signal.aborted) return
        setFetched({
          planId,
          data: summarizePlan(plan, planId),
        })
      })
      .catch(() => {
        if (!abort.signal.aborted) setFetched({ planId, data: undefined })
      })
    return () => abort.abort()
  }, [planId, active])

  const hasResult = fetched?.planId === planId
  const summary = (hasResult ? fetched.data : undefined) ?? toolSnapshot
  const pending = !summary && !hasResult && active

  function handleOpen() {
    if (window.matchMedia('(max-width: 1099px)').matches) jio.close()
    else if (jio.displayMode === 'expanded') jio.setDisplayMode('docked')
  }

  return (
    <Link className={styles.card} to={planDetailRoute(planId)} onClick={handleOpen}>
      <span className={styles.iconBox} aria-hidden="true">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M14 3.75H7.25A2.25 2.25 0 0 0 5 6v12a2.25 2.25 0 0 0 2.25 2.25h9.5A2.25 2.25 0 0 0 19 18V8.75L14 3.75Z" />
          <path d="M14 3.75v4.5a.5.5 0 0 0 .5.5H19" />
          <path className={styles.docAccent} d="M8.75 12.25h6.5" />
          <path d="M8.75 15.75h4.5" />
        </svg>
      </span>
      <span className={styles.body}>
        {pending ? (
          <>
            <span className={styles.skeletonTitle}>
              <Skeleton />
            </span>
            <span className={styles.skeletonMeta}>
              <Skeleton />
            </span>
          </>
        ) : (
          <>
            <span className={styles.title}>
              {summary ? summary.name : t(($) => $.savedPlan.fallbackTitle)}
            </span>
            <span className={styles.meta}>
              {summary
                ? [
                    t(($) => $.savedPlan.type),
                    t(($) => $.savedPlan.exercises, { count: summary.exerciseCount }),
                    t(($) => $.sets, { count: summary.setCount }),
                  ].join(' · ')
                : t(($) => $.savedPlan.fallbackMeta)}
            </span>
          </>
        )}
      </span>
      <span className={styles.action} aria-hidden="true">
        <span className={styles.actionLabel}>{t(($) => $.savedPlan.open)}</span>
        <svg
          className={styles.actionArrow}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M7 17 18 6M7 6h11v11" />
        </svg>
      </span>
    </Link>
  )
}
