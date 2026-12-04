import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useOutputPreferences } from '@/shared/jio/outputPreferences'
import type { Reasoning } from './jioApi'
import { JioProcess } from './JioProcess'
import { JioMarkdown } from './JioMarkdown'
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
  useEffect(() => {
    onProgress?.()
  }, [reasoning?.text, reasoning?.state, onProgress])
  if (!reasoning?.text) return null
  const state =
    reasoning.state === 'STREAMING'
      ? interrupted
        ? 'INTERRUPTED'
        : settled
          ? 'COMPLETE'
          : 'STREAMING'
      : reasoning.state
  const running = state === 'STREAMING'
  return (
    <JioProcess
      running={running}
      expand={expandReasoning}
      onProgress={onProgress}
      title={
        <>
          {reasoning.kind === 'SUMMARY' ? t(($) => $.reasoningSummary) + ' · ' : ''}
          {t(($) =>
            running
              ? $.reasoningActive
              : state === 'INTERRUPTED'
                ? $.reasoningInterrupted
                : $.reasoningComplete,
          )}
        </>
      }
    >
      <div className={styles.reasoning}>
        <JioMarkdown text={reasoning.text} streaming={running} compact onRendered={onProgress} />
      </div>
    </JioProcess>
  )
}
