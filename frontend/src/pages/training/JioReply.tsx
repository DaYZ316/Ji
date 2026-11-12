import { memo, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import {
  replyChannel,
  replyKey,
  replyScope,
  subscribeReplyScope,
  type ReplySnapshot,
} from '@/shared/jio/replyMessages'
import { getReplyDocument } from './replyDocument'
import { ReplyTree } from './ReplyTree'
import styles from './JioReply.module.css'

export const JioReply = memo(function JioReply({
  text,
  taskId,
  entryId,
  streaming = false,
  active = true,
  interrupted = false,
  onProgress,
}: {
  text: string
  taskId: string
  entryId: string
  streaming?: boolean
  active?: boolean
  interrupted?: boolean
  onProgress?: () => void
}) {
  const scope = useSyncExternalStore(subscribeReplyScope, replyScope, replyScope)
  const key = useMemo(() => replyKey(taskId, entryId, scope), [scope, taskId, entryId])
  const channel = useMemo(() => replyChannel(key), [key])
  const live = useSyncExternalStore(channel.subscribe, channel.getText, channel.getText)
  const fallback = useMemo<ReplySnapshot>(
    () => ({
      text,
      state: interrupted ? 'INTERRUPTED' : streaming ? 'STREAMING' : 'COMPLETE',
      revision: 1,
    }),
    [text, streaming, interrupted],
  )
  const source = live ?? fallback
  useEffect(() => {
    const current = channel.get()
    if (!current) channel.publish(text, fallback.state)
    else if (interrupted && current.state === 'STREAMING')
      channel.publish(current.text, 'INTERRUPTED', true)
  }, [channel, text, fallback.state, interrupted])
  const document = useMemo(() => getReplyDocument(key), [key])
  const state = useSyncExternalStore(document.subscribe, document.get, document.get)
  const [lease] = useState(() => ({}))
  const [motion, setMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches &&
      !globalThis.document.hidden,
  )
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => setMotion(!media.matches && !globalThis.document.hidden)
    media.addEventListener('change', sync)
    globalThis.document.addEventListener('visibilitychange', sync)
    return () => {
      media.removeEventListener('change', sync)
      globalThis.document.removeEventListener('visibilitychange', sync)
    }
  }, [])
  useEffect(() => {
    document.retain(lease, false)
    return () => document.release(lease)
  }, [document, lease])
  useEffect(() => {
    document.setMode(lease, active && motion && streaming && !interrupted, onProgress)
  }, [document, lease, active, motion, streaming, interrupted, onProgress])
  useEffect(() => {
    document.update(source)
  }, [document, source])
  return (
    <div className={styles.reply} data-reply-pending={state.pending || undefined}>
      {state.fallback !== undefined ? (
        <p>{state.fallback || (state.pending ? source.text : '')}</p>
      ) : (
        <>
          <ReplyTree document={document} roots={state.roots} />
          {state.tail && <span>{state.tail}</span>}
        </>
      )}
    </div>
  )
})
