import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import type { AgentTool } from './jioApi'
import { JioProcess } from './JioProcess'
import { describeTool, type ToolDisplay, type WebSourceDetail } from './toolDetails'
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

function SiteAvatar({ faviconUrl, host }: { faviconUrl?: string; host?: string }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null)
  if (faviconUrl && failedSrc !== faviconUrl) {
    return (
      <span className={styles.siteAvatar} aria-hidden="true">
        <img
          src={faviconUrl}
          alt=""
          width={14}
          height={14}
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          className={styles.siteAvatarImg}
          onError={() => setFailedSrc(faviconUrl)}
        />
      </span>
    )
  }
  if (host) {
    return (
      <span className={styles.siteAvatar} aria-hidden="true">
        <span className={styles.siteAvatarFallback}>{host[0]?.toUpperCase() ?? 'W'}</span>
      </span>
    )
  }
  return (
    <span className={styles.siteAvatar} aria-hidden="true">
      <svg viewBox="0 0 16 16" fill="none" className={styles.siteAvatarGlobe}>
        <circle cx="8" cy="8" r="5.5" stroke="currentColor" strokeWidth="1.4" />
        <path
          d="M2.8 8h10.4M8 2.5a8.5 8.5 0 0 1 0 11M8 2.5a8.5 8.5 0 0 0 0 11"
          stroke="currentColor"
          strokeWidth="1.3"
        />
      </svg>
    </span>
  )
}

function WebSourceList({ sources }: { sources: WebSourceDetail[] }) {
  if (!sources.length) return null
  return (
    <ul className={styles.sourceList}>
      {sources.map((source, index) => {
        const metaLine = [source.host, source.meta].filter(Boolean).join(' · ')
        return (
          <li key={source.url ?? `${source.title}-${index}`} className={styles.sourceCard}>
            <div className={styles.sourceHead}>
              <SiteAvatar faviconUrl={source.faviconUrl} host={source.host} />
              <div className={styles.sourceHeaderText}>
                {source.url ? (
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.sourceLink}
                  >
                    <span>{source.title}</span>
                    <svg
                      viewBox="0 0 12 12"
                      fill="none"
                      aria-hidden="true"
                      className={styles.sourceArrow}
                    >
                      <path
                        d="M3.5 8.5 8.5 3.5M4.5 3.5h4v4"
                        stroke="currentColor"
                        strokeWidth="1.3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </a>
                ) : (
                  <span className={styles.sourceTitle}>{source.title}</span>
                )}
                {metaLine && <span className={styles.sourceMeta}>{metaLine}</span>}
              </div>
            </div>
            {source.snippet && <p className={styles.sourceSnippet}>{source.snippet}</p>}
          </li>
        )
      })}
    </ul>
  )
}

function hasToolDetailBody(display: ToolDisplay): boolean {
  return Boolean(
    display.errorMessage ||
    display.items?.length ||
    display.note ||
    display.detailText ||
    display.sources?.length ||
    display.claims?.length,
  )
}

function ToolDetailBody({ display }: { display: ToolDisplay }) {
  const remaining =
    display.itemsTotal !== undefined && display.items && display.itemsTotal > display.items.length
      ? display.itemsTotal - display.items.length
      : 0

  return (
    <>
      {display.errorMessage && <p className={styles.errorDetail}>{display.errorMessage}</p>}
      {display.items && display.items.length > 0 && (
        <ul className={styles.chipList}>
          {display.items.map((item, index) => (
            <li key={`${item}-${index}`} className={styles.itemChip}>
              {item}
            </li>
          ))}
          {remaining > 0 && <li className={styles.itemChipMore}>+{remaining}</li>}
        </ul>
      )}
      {display.note && <p className={styles.note}>{display.note}</p>}
      {display.detailText && <p className={styles.detail}>{display.detailText}</p>}
      {display.sources && display.sources.length > 0 && <WebSourceList sources={display.sources} />}
      {display.claims && display.claims.length > 0 && (
        <ul className={styles.claimList}>
          {display.claims.map((claim, index) => (
            <li key={index} className={styles.claimItem}>
              <p className={styles.claimText}>{claim.claim}</p>
              {claim.applicability && (
                <p className={styles.claimApplicability}>{claim.applicability}</p>
              )}
              {claim.sources.length > 0 && <WebSourceList sources={claim.sources} />}
            </li>
          ))}
        </ul>
      )}
    </>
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
  const single = items.length === 1 ? items[0] : undefined
  const hasSingleOverview = single
    ? Boolean(single.display.subject || single.display.badge || hasToolDetailBody(single.display))
    : true

  let title: string
  if (single) {
    title =
      stepRunning || single.tool.state === 'SUCCEEDED'
        ? single.display.label
        : `${single.display.label} · ${t(($) => $.toolStates[single.tool.state])}`
  } else if (stepRunning && activeItem) {
    const finishedCount = tools.filter((tool) => tool.state !== 'NEW').length
    title = t(($) => $.toolStepProgress, {
      name: activeItem.display.label,
      current: Math.min(finishedCount + 1, tools.length),
      total: tools.length,
    })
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
      collapsible={hasSingleOverview}
      icon={<HeaderIcon running={stepRunning} hasFailure={failedCount > 0} />}
      title={title}
      onProgress={onProgress}
    >
      {single ? (
        hasSingleOverview ? (
          <div className={styles.singleOverview} data-state={single.tool.state}>
            {(single.display.subject || single.display.badge) && (
              <div className={styles.overviewHead}>
                {single.display.subject && (
                  <span className={styles.overviewTitle}>{single.display.subject}</span>
                )}
                {single.display.badge && (
                  <span className={styles.overviewBadge}>{single.display.badge}</span>
                )}
              </div>
            )}
            <ToolDetailBody display={single.display} />
          </div>
        ) : null
      ) : (
        <ul className={styles.list}>
          {items.map(({ tool, display }) => {
            const isRowRunning = running && tool.state === 'NEW'
            const statusLabel = isRowRunning
              ? t(($) => $.toolRunning)
              : tool.state === 'SUCCEEDED'
                ? undefined
                : t(($) => $.toolStates[tool.state])
            const showBody = hasToolDetailBody(display)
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
                {showBody && (
                  <div className={styles.rowBody}>
                    <ToolDetailBody display={display} />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </JioProcess>
  )
})
