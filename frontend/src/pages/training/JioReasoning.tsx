import {useEffect, useMemo, useSyncExternalStore} from 'react'
import {useTranslation} from 'react-i18next'
import {type Reasoning, replyChannel, replyKey, replyScope, subscribeReplyScope,} from '@/shared/jio/replyMessages'
import {useOutputPreferences} from '@/shared/jio/outputPreferences'
import {JioProcess} from './JioProcess'
import {JioMarkdown} from './JioMarkdown'
import styles from './JioProcess.module.css'

export function JioReasoning({
                               taskId,
                               entryId,
                               reasoning,
                               interrupted,
                               onProgress,
                             }: {
  taskId: string
  entryId: string
  reasoning?: Reasoning
  interrupted?: boolean
  onProgress?: () => void
}) {
  const {t} = useTranslation('jio')
  const {expandReasoning} = useOutputPreferences()
  const scope = useSyncExternalStore(subscribeReplyScope, replyScope, replyScope)
  const channel = useMemo(
    () => replyChannel(replyKey(taskId, entryId, scope)),
    [taskId, entryId, scope],
  )
  const snapshot = useSyncExternalStore(channel.subscribe, channel.get, channel.get)
  const value = snapshot?.reasoning ?? reasoning
  useEffect(() => {
    onProgress?.()
  }, [value, onProgress])
  if (!value?.text) return null
  const state = interrupted && value.state === 'STREAMING' ? 'INTERRUPTED' : value.state
  const running = state === 'STREAMING'
  return (
    <JioProcess
      running={running}
      expand={expandReasoning}
      onProgress={onProgress}
      title={
        <>
          {value.kind === 'SUMMARY' ? t(($) => $.reasoningSummary) + ' · ' : ''}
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
        <JioMarkdown text={value.text} streaming={running} compact onRendered={onProgress}/>
      </div>
    </JioProcess>
  )
}
