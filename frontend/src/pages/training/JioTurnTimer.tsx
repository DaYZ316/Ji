import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import styles from './JioProcess.module.css'

/** Keep clock updates local to the disclosure label, away from reply rendering. */
export function JioTurnTimer({
  startedAt,
  finishedAt,
  running,
  status,
}: {
  startedAt?: string
  finishedAt?: string
  running: boolean
  status?: string
}) {
  const { t } = useTranslation('jio')
  const [clock, setClock] = useState(() => ({ time: Date.now(), observed: running }))
  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setClock({ time: Date.now(), observed: true })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [running])
  const start = Date.parse(startedAt ?? '')
  // A historical message's creation time is not its completion time.
  const end = clock.observed || running ? clock.time : Date.parse(finishedAt ?? '')
  const seconds =
    Number.isFinite(start) && Number.isFinite(end)
      ? Math.max(0, Math.floor((end - start) / 1000))
      : undefined
  const label =
    status ??
    t(($) =>
      running
        ? $.turnTimingActive
        : seconds === undefined
          ? $.turnProcess
          : clock.observed
            ? $.turnTimingComplete
            : $.turnTimingEstimated,
    )
  return (
    <span className={styles.turnTiming}>
      <span>{label}</span>
      {seconds !== undefined && (
        <time dateTime={`PT${seconds}S`} aria-label={t(($) => $.turnTimingSeconds, { seconds })}>
          {seconds >= 60
            ? t(($) => $.turnTimingMinutes, {
                minutes: Math.floor(seconds / 60),
                seconds: seconds % 60,
              })
            : t(($) => $.turnTimingSeconds, { seconds })}
        </time>
      )}
    </span>
  )
}
