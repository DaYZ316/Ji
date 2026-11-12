import { memo, useEffect, useRef } from 'react'
import styles from './JioReply.module.css'
import { createLivePainter } from './livePainter'
import { markLivePainted, readLive, subscribeLive } from './liveReplies'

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
    if (!node || !readLive(entryId)) return
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const painter = createLivePainter(node, {
      characterClass: styles.character,
      onGrow: () => grow.current(),
    })
    let seeded: string | undefined
    const update = () => {
      const next = readLive(entryId)
      if (!next) {
        painter.dispose()
        return
      }
      painter.setReduced(media.matches || document.hidden || next.instant)
      if (seeded !== next.initialText) {
        seeded = next.initialText
        painter.push(seeded, true)
      }
      painter.push(next.text)
      if (next.state === 'INTERRUPTED') painter.flush()
      if (next.state !== 'STREAMING') painter.finish(() => markLivePainted(entryId, next.version))
    }
    const unsubscribe = subscribeLive(entryId, update)
    media.addEventListener('change', update)
    document.addEventListener('visibilitychange', update)
    update()
    return () => {
      unsubscribe()
      media.removeEventListener('change', update)
      document.removeEventListener('visibilitychange', update)
      painter.dispose()
    }
  }, [entryId])
  return <div ref={host} className={styles.reply} aria-live="off" />
})
