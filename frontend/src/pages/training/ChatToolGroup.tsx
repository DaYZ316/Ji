import { memo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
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

function RetryIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M4.5 11.5a7.5 7.5 0 0 1 13.1-4.9L19.5 8.5M19.5 4.5v4h-4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M19.5 12.5a7.5 7.5 0 0 1-13.1 4.9L4.5 15.5M4.5 19.5v-4h4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function ToolStateIcon({ state, recovered }: { state: AgentTool['state']; recovered?: boolean }) {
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
  if (state === 'FAILED' && recovered) {
    return (
      <span className={styles.rowIcon} data-tone="muted" aria-hidden="true">
        <RetryIcon />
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

function HeaderIcon({
  running,
  hasFailure,
  hasSuccess,
  allRecovered,
}: {
  running: boolean
  hasFailure: boolean
  hasSuccess: boolean
  allRecovered: boolean
}) {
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
  if (allRecovered) {
    return (
      <span className={styles.headerGlyph} data-tone="muted">
        <RetryIcon />
      </span>
    )
  }
  if (hasSuccess) {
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
  return (
    <span className={styles.headerGlyph} data-tone="muted">
      <svg viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="2" />
        <path d="M8.5 12h7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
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
              <GlossaryText text={item} exercises />
            </li>
          ))}
          {remaining > 0 && <li className={styles.itemChipMore}>+{remaining}</li>}
        </ul>
      )}
      {display.note && (
        <p className={styles.note}>
          <GlossaryText text={display.note} exercises />
        </p>
      )}
      {display.detailText && (
        <p className={styles.detail}>
          <GlossaryText text={display.detailText} exercises />
        </p>
      )}
      {display.sources && display.sources.length > 0 && <WebSourceList sources={display.sources} />}
      {display.claims && display.claims.length > 0 && (
        <ul className={styles.claimList}>
          {display.claims.map((claim, index) => (
            <li key={index} className={styles.claimItem}>
              <p className={styles.claimText}>
                <GlossaryText text={claim.claim} exercises />
              </p>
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
  recoveredToolIds,
  defaultOpen,
  onProgress,
}: {
  tools: AgentTool[]
  running: boolean
  recoveredToolIds?: readonly string[]
  defaultOpen?: boolean
  onProgress?: () => void
}) {
  const { t } = useTranslation('jio')
  const { expandTools } = useOutputPreferences()

  if (!tools.length) return null

  const recoveredSet = new Set(recoveredToolIds)
  const isRecovered = (tool: AgentTool) => tool.state === 'FAILED' && recoveredSet.has(tool.id)

  const items = tools.map((tool) => ({ tool, display: describeTool(tool, t) }))
  const activeIndex = items.findIndex((item) => item.tool.state === 'NEW')
  const activeItem = activeIndex >= 0 ? items[activeIndex] : undefined
  const stepRunning = running && !!activeItem
  const unresolvedFailedCount = tools.filter(
    (tool) => tool.state === 'FAILED' && !isRecovered(tool),
  ).length
  const recoveredCount = tools.filter(isRecovered).length
  const doneCount = tools.filter((tool) => tool.state === 'SUCCEEDED').length
  const allRecovered = recoveredCount === tools.length
  const single = items.length === 1 ? items[0] : undefined
  const hasSingleOverview = single
    ? Boolean(single.display.subject || single.display.badge || hasToolDetailBody(single.display))
    : true

  let title: string
  if (single) {
    if (stepRunning || single.tool.state === 'SUCCEEDED') {
      title = single.display.label
    } else if (isRecovered(single.tool)) {
      title = `${single.display.label} · ${t(($) => $.toolRetried)}`
    } else {
      title = `${single.display.label} · ${t(($) => $.toolStates[single.tool.state])}`
    }
  } else if (stepRunning && activeItem) {
    const finishedCount = tools.filter((tool) => tool.state !== 'NEW').length
    title = t(($) => $.toolStepProgress, {
      name: activeItem.display.label,
      current: Math.min(finishedCount + 1, tools.length),
      total: tools.length,
    })
  } else if (unresolvedFailedCount > 0 && doneCount > 0) {
    title = t(($) => $.toolStepsPartial, { done: doneCount, failed: unresolvedFailedCount })
  } else if (unresolvedFailedCount > 0) {
    title = t(($) => $.toolStepsFailed, { count: unresolvedFailedCount })
  } else if (doneCount > 0) {
    title = t(($) => $.toolStepsDone, { count: doneCount })
  } else if (recoveredCount > 0) {
    title = t(($) => $.toolStepsRecovered, { count: recoveredCount })
  } else {
    title = t(($) => $.toolGroupComplete)
  }

  return (
    <JioProcess
      variant="card"
      running={stepRunning}
      expand={expandTools}
      defaultOpen={defaultOpen}
      collapsible={hasSingleOverview}
      icon={
        <HeaderIcon
          running={stepRunning}
          hasFailure={unresolvedFailedCount > 0}
          hasSuccess={doneCount > 0}
          allRecovered={allRecovered}
        />
      }
      title={title}
      onProgress={onProgress}
    >
      {single ? (
        hasSingleOverview ? (
          <div
            className={styles.singleOverview}
            data-state={isRecovered(single.tool) ? 'RECOVERED' : single.tool.state}
          >
            {(single.display.subject || single.display.badge) && (
              <div className={styles.overviewHead}>
                {single.display.subject && (
                  <span className={styles.overviewTitle}>
                    <GlossaryText text={single.display.subject} exercises />
                  </span>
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
            const recovered = isRecovered(tool)
            const isRowRunning = running && tool.state === 'NEW'
            const statusLabel = isRowRunning
              ? t(($) => $.toolRunning)
              : tool.state === 'SUCCEEDED'
                ? undefined
                : recovered
                  ? t(($) => $.toolRetried)
                  : t(($) => $.toolStates[tool.state])
            const showBody = hasToolDetailBody(display)
            return (
              <li
                key={tool.id}
                className={styles.row}
                data-state={recovered ? 'RECOVERED' : tool.state}
              >
                <div className={styles.rowHead}>
                  <ToolStateIcon state={tool.state} recovered={recovered} />
                  <span className={styles.name} data-shimmer={isRowRunning || undefined}>
                    {display.label}
                  </span>
                  {display.subject && (
                    <span className={styles.subject}>
                      <GlossaryText text={display.subject} exercises />
                    </span>
                  )}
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
