import { memo, useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import type { AgentTool } from './jioApi'
import { JioProcess } from './JioProcess'
import styles from './ChatToolGroup.module.css'

function SpinnerIcon() {
  return (
    <svg className={styles.spinner} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.6" />
      <path
        d="M8 2.5a5.5 5.5 0 0 1 5.5 5.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  )
}

function ToolStateIcon({ state }: { state: AgentTool['state'] }) {
  if (state === 'NEW') {
    return (
      <span className={styles.rowIcon} data-tone="active" aria-hidden="true">
        <SpinnerIcon />
      </span>
    )
  }
  if (state === 'SUCCEEDED') {
    return (
      <span className={styles.rowIcon} data-tone="positive" aria-hidden="true">
        <svg viewBox="0 0 16 16" fill="none">
          <path
            d="m3.5 8.5 3 3 6-6.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    )
  }
  if (state === 'FAILED') {
    return (
      <span className={styles.rowIcon} data-tone="negative" aria-hidden="true">
        <svg viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="m6 6 4 4m0-4-4 4"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </span>
    )
  }
  return (
    <span className={styles.rowIcon} data-tone="muted" aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
        <path d="M5.5 8h5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </span>
  )
}

function HeaderIcon({ running, hasFailure }: { running: boolean; hasFailure: boolean }) {
  if (running) {
    return (
      <span className={styles.headerGlyph} data-tone="active">
        <SpinnerIcon />
      </span>
    )
  }
  if (hasFailure) {
    return (
      <span className={styles.headerGlyph} data-tone="negative">
        <svg viewBox="0 0 16 16" fill="none">
          <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
          <path
            d="M8 5v3.5m0 2.5h.01"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
        </svg>
      </span>
    )
  }
  return (
    <span className={styles.headerGlyph} data-tone="muted">
      <svg viewBox="0 0 16 16" fill="none">
        <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.5" />
        <path
          d="m5.5 8.2 1.8 1.8 3.2-3.6"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  )
}

function researchClaimCount(tool: AgentTool): number | undefined {
  if (tool.name !== 'research_advice' || tool.state !== 'SUCCEEDED') return undefined
  if (!tool.result || typeof tool.result !== 'object') return undefined
  const data = (tool.result as { data?: unknown }).data
  if (!data || typeof data !== 'object') return undefined
  const claims = (data as { claims?: unknown }).claims
  return Array.isArray(claims) && claims.length > 0 ? claims.length : undefined
}

export const ChatToolGroup = memo(function ChatToolGroup({
  tools,
  running,
  onProgress,
}: {
  tools: AgentTool[]
  running: boolean
  onProgress?: () => void
}) {
  const { t } = useTranslation('jio')
  const { expandTools } = useOutputPreferences()
  const names = useMemo(
    () => t(($) => $.toolNames, { returnObjects: true }) as Record<string, string>,
    [t],
  )

  if (!tools.length) return null

  const toolLabel = (tool: AgentTool) => names[tool.name] ?? t(($) => $.toolUnknown)
  const activeTool = tools.find((tool) => tool.state === 'NEW')
  const stepRunning = running && !!activeTool
  const failedCount = tools.filter((tool) => tool.state === 'FAILED').length
  const doneCount = tools.filter((tool) => tool.state === 'SUCCEEDED').length

  let title: string
  if (stepRunning && activeTool) {
    const finishedCount = tools.filter((tool) => tool.state !== 'NEW').length
    title =
      tools.length > 1
        ? t(($) => $.toolStepProgress, {
            name: toolLabel(activeTool),
            current: Math.min(finishedCount + 1, tools.length),
            total: tools.length,
          })
        : toolLabel(activeTool)
  } else if (tools.length === 1 && tools[0]) {
    const single = tools[0]
    title =
      single.state === 'SUCCEEDED'
        ? toolLabel(single)
        : `${toolLabel(single)} · ${t(($) => $.toolStates[single.state])}`
  } else if (failedCount > 0) {
    title = t(($) => $.toolStepsPartial, { done: doneCount, failed: failedCount })
  } else {
    title = t(($) => $.toolStepsDone, { count: tools.length })
  }

  return (
    <JioProcess
      variant="card"
      running={stepRunning}
      expand={expandTools}
      icon={<HeaderIcon running={stepRunning} hasFailure={failedCount > 0} />}
      title={title}
      onProgress={onProgress}
    >
      <ul className={styles.list}>
        {tools.map((tool) => {
          const isRowRunning = running && tool.state === 'NEW'
          const claims = researchClaimCount(tool)
          const statusLabel = isRowRunning
            ? t(($) => $.toolRunning)
            : tool.state === 'SUCCEEDED'
              ? undefined
              : t(($) => $.toolStates[tool.state])
          return (
            <li key={tool.id} className={styles.row} data-state={tool.state}>
              <ToolStateIcon state={tool.state} />
              <span className={styles.name} data-shimmer={isRowRunning || undefined}>
                {toolLabel(tool)}
              </span>
              {claims !== undefined && (
                <span className={styles.meta}>{t(($) => $.researchClaims, { count: claims })}</span>
              )}
              {statusLabel && <span className={styles.state}>{statusLabel}</span>}
            </li>
          )
        })}
      </ul>
    </JioProcess>
  )
})
