import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import type { AgentTool } from './jioApi'
import { JioProcess } from './JioProcess'
import { describeTool, type ToolDisplay, type WebSourceDetail } from './toolDetails'
import styles from './ChatToolGroup.module.css'

function SpinnerIcon() {
  return (
    <svg className={styles.spinner} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle
        cx="12"
        cy="12"
        r="8.5"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="2.2"
      />
      <path
        d="M12 3.5a8.5 8.5 0 0 1 8.5 8.5"
        stroke="currentColor"
        strokeWidth="2.2"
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
        <svg viewBox="0 0 24 24" fill="none">
          <path
            d="m5 12.5 4.5 4.5 9.5-10"
            stroke="currentColor"
            strokeWidth="2.2"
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
        <svg viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
          <path
            d="m9.2 9.2 5.6 5.6m0-5.6-5.6 5.6"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    )
  }
  return (
    <span className={styles.rowIcon} data-tone="muted" aria-hidden="true">
      <svg viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
        <path d="M8.5 12h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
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
        <svg viewBox="0 0 24 24" fill="none">
          <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
          <path
            d="M12 8v5m0 3.2h.01"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </span>
    )
  }
  return (
    <span className={styles.headerGlyph} data-tone="positive">
      <svg viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
        <path
          d="m8.5 12.2 2.4 2.4 4.8-5.2"
          stroke="currentColor"
          strokeWidth="2"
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
      <svg viewBox="0 0 24 24" fill="none" className={styles.siteAvatarGlobe}>
        <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" />
        <path
          d="M3.8 12h16.4M12 3.5a12.5 12.5 0 0 1 0 17M12 3.5a12.5 12.5 0 0 0 0 17"
          stroke="currentColor"
          strokeWidth="1.8"
        />
      </svg>
    </span>
  )
}

function WebSourceList({ sources }: { sources: WebSourceDetail[] }) {
  if (!sources.length) return null
  return (
    <ul className={styles.sourceList}>
      {sources.map((source, index) => (
        <li key={source.url ?? `${source.title}-${index}`} className={styles.sourceCard}>
          {source.url ? (
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className={styles.sourceLink}
            >
              <SiteAvatar faviconUrl={source.faviconUrl} host={source.host} />
              <span className={styles.sourceTitle}>{source.title}</span>
              <svg
                viewBox="0 0 16 16"
                fill="none"
                aria-hidden="true"
                className={styles.sourceArrow}
              >
                <path
                  d="M4.5 11.5 11.5 4.5M5.5 4.5h6v6"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </a>
          ) : (
            <div className={styles.sourceStatic}>
              <SiteAvatar faviconUrl={source.faviconUrl} host={source.host} />
              <span className={styles.sourceTitle}>{source.title}</span>
            </div>
          )}
        </li>
      ))}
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
