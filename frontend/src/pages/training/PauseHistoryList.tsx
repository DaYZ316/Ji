import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import type { Pause } from './api'
import styles from './PauseHistoryList.module.css'

function formatPauseDuration(seconds: number): string {
  const total = Math.max(0, Math.round(seconds))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const secs = total % 60
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
  }
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`
}

function sameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  )
}

function formatClock(date: Date, locale: string, includeDate: boolean): string {
  if (includeDate) {
    return date.toLocaleString(locale, {
      month: 'numeric',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    })
  }
  return date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  })
}

export function PauseHistoryList({
  pauses,
  sessionStartedAt,
  nowMs,
}: {
  pauses: readonly Pause[]
  sessionStartedAt: string
  nowMs: number
}) {
  const { t } = useTranslation('training')
  const locale = getLocale()

  if (pauses.length === 0) {
    return <p className={styles.empty}>{t(($) => $.noPause)}</p>
  }

  const sessionStartDate = new Date(sessionStartedAt)

  const entries = pauses.map((item) => {
    const startDate = new Date(item.startedAt)
    const endDate = item.endedAt ? new Date(item.endedAt) : null
    const ongoing = endDate === null
    const durationSeconds = Math.max(
      0,
      Math.round(((endDate ? endDate.getTime() : nowMs) - startDate.getTime()) / 1000),
    )
    return {
      id: item.id,
      startedAt: item.startedAt,
      endedAt: item.endedAt,
      ongoing,
      durationSeconds,
      startLabel: formatClock(startDate, locale, !sameLocalDay(startDate, sessionStartDate)),
      endLabel: endDate ? formatClock(endDate, locale, !sameLocalDay(endDate, startDate)) : null,
    }
  })

  const totalSeconds = entries.reduce((sum, entry) => sum + entry.durationSeconds, 0)
  const longestSeconds = entries.reduce(
    (max, entry) => (entry.durationSeconds > max ? entry.durationSeconds : max),
    0,
  )

  return (
    <div className={styles.panel}>
      <dl className={styles.summary}>
        <div className={styles.stat} data-primary="true">
          <dt className={styles.statLabel}>{t(($) => $.pauseList.totalDuration)}</dt>
          <dd className={styles.statValue}>
            <span className={styles.figure}>{formatPauseDuration(totalSeconds)}</span>
          </dd>
        </div>
        <div className={styles.stat}>
          <dt className={styles.statLabel}>{t(($) => $.pauseList.count)}</dt>
          <dd className={styles.statValue}>
            <span className={styles.figure}>{pauses.length}</span>
            <span className={styles.unit}>{t(($) => $.pauseList.timesUnit)}</span>
          </dd>
        </div>
        {pauses.length >= 2 && (
          <div className={styles.stat}>
            <dt className={styles.statLabel}>{t(($) => $.pauseList.longest)}</dt>
            <dd className={styles.statValue}>
              <span className={styles.figure}>{formatPauseDuration(longestSeconds)}</span>
            </dd>
          </div>
        )}
      </dl>

      <ol className={styles.list}>
        {entries.map((item, idx) => (
          <li key={item.id} className={styles.row} data-ongoing={item.ongoing || undefined}>
            <div className={styles.range}>
              <span className={styles.index}>#{idx + 1}</span>
              <time className={styles.clock} dateTime={item.startedAt}>
                {item.startLabel}
              </time>
              <ArrowIcon direction="right" className={styles.arrow} aria-hidden="true" />
              {item.ongoing ? (
                <span className={styles.ongoingPill}>{t(($) => $.ongoing)}</span>
              ) : (
                <time className={styles.clock} dateTime={item.endedAt!}>
                  {item.endLabel}
                </time>
              )}
            </div>
            <span className={styles.duration}>{formatPauseDuration(item.durationSeconds)}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
