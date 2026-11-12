import { memo, useEffect, useRef } from 'react'
import styles from './JioReply.module.css'
import { createLivePainter } from './livePainter'
import { readLive, subscribeLive } from './liveReplies'

/** Paints one running reply directly into the DOM; React only owns the wrapper. */
export const LiveReply = memo(function LiveReply({
  entryId,
  onGrow,
}: {
  entryId: string
  onGrow: () => void
}) {
  const host = useRef<HTMLDivElement>(null)
  const grow = useRef(onGrow)
  grow.current = onGrow
  useEffect(() => {
    const node = host.current
    const reply = readLive(entryId)
    if (!node || !reply) return
    const reduced =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches
    const painter = createLivePainter(node, { reduced, onGrow: () => grow.current() })
    painter.push(reply.text, true)
    const unsubscribe = subscribeLive(entryId, () => {
      const next = readLive(entryId)
      if (!next) return
      painter.push(next.text)
      if (next.state !== 'STREAMING') painter.flush()
    })
    const onVisibility = () => painter.flush()
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      unsubscribe()
      document.removeEventListener('visibilitychange', onVisibility)
      painter.dispose()
    }
  }, [entryId])
  return <div ref={host} className={styles.reply} aria-live="off" />
})
