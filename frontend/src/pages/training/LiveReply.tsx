import {memo, useCallback, useEffect, useRef, useState} from 'react'
import {JioMarkdown} from './JioMarkdown'
import {JioCopyButton} from './JioCopyButton'
import {markLivePainted, readLive, subscribeLive} from './liveReplies'
import styles from './JioReply.module.css'

/** One reply subscribes to live text; the surrounding timeline never re-renders per token. */
export const LiveReply = memo(function LiveReply({
                                                   entryId,
                                                   onGrow,
                                                 }: {
  entryId: string
  onGrow: () => void
}) {
  const [snapshot, setSnapshot] = useState(() => ({reply: readLive(entryId), animate: false}))
  const grow = useRef(onGrow)
  useEffect(() => {
    grow.current = onGrow
  }, [onGrow])
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame = 0
    const commit = () => {
      frame = 0
      const reply = readLive(entryId)
      if (reply)
        setSnapshot({
          reply,
          animate:
            !media.matches &&
            !document.hidden &&
            !reply.instant &&
            reply.text !== reply.initialText,
        })
    }
    const update = () => {
      if (document.hidden || media.matches || readLive(entryId)?.instant) {
        cancelAnimationFrame(frame)
        commit()
      } else frame ||= requestAnimationFrame(commit)
    }
    const unsubscribe = subscribeLive(entryId, update)
    media.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    update()
    return () => {
      unsubscribe()
      cancelAnimationFrame(frame)
      media.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
    }
  }, [entryId])
  const reply = snapshot.reply
  const onRendered = useCallback(() => {
    grow.current()
    if (reply && reply.state !== 'STREAMING') markLivePainted(entryId, reply.version)
  }, [entryId, reply])
  if (!reply) return null
  return (
    <div className={styles.reply} aria-live="off">
      <JioMarkdown
        text={reply.text}
        streaming={reply.state === 'STREAMING'}
        animate={snapshot.animate}
        onRendered={onRendered}
      />
      {reply.state !== 'STREAMING' && reply.text && (
        <div className={styles.messageActions}>
          <JioCopyButton text={reply.text}/>
        </div>
      )}
    </div>
  )
})
