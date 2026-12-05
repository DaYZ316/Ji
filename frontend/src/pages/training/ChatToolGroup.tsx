import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import type { AgentTool } from './jioApi'
import { JioProcess } from './JioProcess'
import { describeTool } from './toolDetails'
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

export const ChatToolGroup = memo(function ChatToolGroup({
  tools,
  running,
  defaultOpen,
  onProgress,
}: {
  tools: AgentTool[]
  running: boolean
  defaultOpen?: boolean
  onProgress?: () => void
}) {
  const { t } = useTranslation('jio')
  const { expandTools } = useOutputPreferences()

  if (!tools.length) return null

  const items = tools.map((tool) => ({ tool, display: describeTool(tool, t) }))
  const activeIndex = items.findIndex((item) => item.tool.state === 'NEW')
  const activeItem = activeIndex >= 0 ? items[activeIndex] : undefined
  const stepRunning = running && !!activeItem
  const failedCount = tools.filter((tool) => tool.state === 'FAILED').length
  const doneCount = tools.filter((tool) => tool.state === 'SUCCEEDED').length

  let title: string
  if (stepRunning && activeItem) {
    const finishedCount = tools.filter((tool) => tool.state !== 'NEW').length
    const activeSummary = activeItem.display.subject
      ? `${activeItem.display.label} · ${activeItem.display.subject}`
      : activeItem.display.label
    title =
      tools.length > 1
        ? t(($) => $.toolStepProgress, {
            name: activeSummary,
            current: Math.min(finishedCount + 1, tools.length),
            total: tools.length,
          })
        : activeSummary
  } else if (items.length === 1 && items[0]) {
    const single = items[0]
    const summary = single.display.subject
      ? `${single.display.label} · ${single.display.subject}`
      : single.display.label
    title =
      single.tool.state === 'SUCCEEDED'
        ? summary
        : `${summary} · ${t(($) => $.toolStates[single.tool.state])}`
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
      defaultOpen={defaultOpen}
      icon={<HeaderIcon running={stepRunning} hasFailure={failedCount > 0} />}
      title={title}
      onProgress={onProgress}
    >
      <ul className={styles.list}>
        {items.map(({ tool, display }) => {
          const isRowRunning = running && tool.state === 'NEW'
          const statusLabel = isRowRunning
            ? t(($) => $.toolRunning)
            : tool.state === 'SUCCEEDED'
              ? undefined
              : t(($) => $.toolStates[tool.state])
          return (
            <li key={tool.id} className={styles.row} data-state={tool.state}>
              <div className={styles.rowHead}>
                <ToolStateIcon state={tool.state} />
                <span className={styles.name} data-shimmer={isRowRunning || undefined}>
                  {display.label}
                </span>
                {display.subject && <span className={styles.subject}>{display.subject}</span>}
                {(display.badge || statusLabel) && (
                  <span className={styles.trailing}>
                    {display.badge && <span className={styles.meta}>{display.badge}</span>}
                    {statusLabel && <span className={styles.state}>{statusLabel}</span>}
                  </span>
                )}
              </div>
              {display.errorMessage && <p className={styles.errorDetail}>{display.errorMessage}</p>}
              {display.detailText && <p className={styles.detail}>{display.detailText}</p>}
              {display.claims && display.claims.length > 0 && (
                <ul className={styles.claimList}>
                  {display.claims.map((claim, index) => (
                    <li key={index} className={styles.claimItem}>
                      <span className={styles.claimText}>{claim.claim}</span>
                      {claim.sources.length > 0 && (
                        <span className={styles.claimSources}>
                          {claim.sources.map((source, sIndex) => (
                            <span key={sIndex} className={styles.claimSourceItem}>
                              {sIndex > 0 ? ' · ' : ''}
                              {source.url ? (
                                <a
                                  href={source.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={styles.claimLink}
                                >
                                  {source.title}
                                </a>
                              ) : (
                                <span>{source.title}</span>
                              )}
                            </span>
                          ))}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          )
        })}
      </ul>
    </JioProcess>
  )
})
