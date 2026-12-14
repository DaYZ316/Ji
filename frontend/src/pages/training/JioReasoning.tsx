import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import type { Reasoning } from './jioApi'
import { JioProcess } from './JioProcess'
import { JioMarkdown } from '@/shared/jio/JioMarkdown'
import styles from './JioProcess.module.css'

export function JioReasoning({
  reasoning,
  interrupted,
  settled = false,
  onProgress,
}: {
  reasoning?: Reasoning
  interrupted?: boolean
  settled?: boolean
  onProgress?: () => void
}) {
  const { t } = useTranslation('jio')
  const { expandReasoning } = useOutputPreferences()
  const [nowMs, setNowMs] = useState<number>()

  const state =
    reasoning?.state === 'STREAMING'
      ? interrupted
        ? 'INTERRUPTED'
        : settled
          ? 'COMPLETE'
          : 'STREAMING'
      : reasoning?.state
  const running = state === 'STREAMING'
  const startedAtMs = reasoning?.startedAtMs

  useEffect(() => {
    onProgress?.()
  }, [reasoning?.text, reasoning?.state, onProgress])

  useEffect(() => {
    if (!running || startedAtMs === undefined) return
    const update = () => setNowMs(Date.now())
    const immediate = setTimeout(update, 0)
    const timer = setInterval(update, 1000)
    return () => {
      clearTimeout(immediate)
      clearInterval(timer)
    }
  }, [running, startedAtMs])

  if (!reasoning?.text) return null

  const formatDuration = (ms: number) => {
    const totalSeconds = Math.max(1, Math.round(ms / 1000))
    if (totalSeconds < 60) return t(($) => $.turnTimingSeconds, { seconds: totalSeconds })
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    return t(($) => $.turnTimingMinutes, { minutes, seconds })
  }

  let label: string
  if (running) {
    if (startedAtMs !== undefined) {
      const elapsed = formatDuration(
        nowMs !== undefined ? Math.max(1000, nowMs - startedAtMs) : 1000,
      )
      label = t(($) => $.reasoningActiveDuration, { duration: elapsed })
    } else {
      label = t(($) => $.reasoningActive)
    }
  } else if (state === 'INTERRUPTED') {
    label = t(($) => $.reasoningInterrupted)
  } else if (reasoning.durationMs !== undefined) {
    const totalSeconds = Math.max(1, Math.round(reasoning.durationMs / 1000))
    if (totalSeconds < 60) {
      label = t(($) => $.reasoningDurationSeconds, { seconds: totalSeconds })
    } else {
      const minutes = Math.floor(totalSeconds / 60)
      const seconds = totalSeconds % 60
      label = t(($) => $.reasoningDurationMinutes, { minutes, seconds })
    }
  } else {
    label =
      reasoning.kind === 'SUMMARY' ? t(($) => $.reasoningSummary) : t(($) => $.reasoningProcess)
  }

  const title =
    reasoning.kind === 'SUMMARY' && (running || reasoning.durationMs !== undefined) ? (
      <>
        {t(($) => $.reasoningSummary)} · {label}
      </>
    ) : (
      label
    )

  return (
    <JioProcess
      variant="thought"
      running={running}
      expand={expandReasoning}
      collapsible={Boolean(reasoning.text.trim())}
      onProgress={onProgress}
      title={title}
    >
      <div className={styles.reasoning}>
        <JioMarkdown
          text={reasoning.text}
          streaming={running}
          compact
          tone="muted"
          onRendered={onProgress}
        />
      </div>
    </JioProcess>
  )
}
