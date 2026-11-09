import { useEffect, useRef, useState } from 'react'

const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })

/** Smooth only live additions; persisted history and authoritative replacements appear immediately. */
export function useStreamingReply(
  text: string,
  streaming: boolean,
  active: boolean,
  interrupted: boolean,
) {
  const [visible, setVisible] = useState(text)
  const displayed = useRef(text)
  const wasStreaming = useRef(streaming)

  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const continuing = streaming || wasStreaming.current
    wasStreaming.current = streaming
    let frame = 0
    let disposed = false
    const flush = () => {
      if (disposed) return
      cancelAnimationFrame(frame)
      displayed.current = text
      setVisible(text)
    }
    if (
      !continuing ||
      !active ||
      interrupted ||
      document.hidden ||
      motion.matches ||
      !text.startsWith(displayed.current)
    ) {
      queueMicrotask(flush)
      return () => {
        disposed = true
      }
    }

    // Segment only the pending suffix: emoji, combining marks and CJK stay intact.
    const start = displayed.current.length
    const boundaries = Array.from(
      segmenter.segment(text.slice(start)),
      (part) => start + part.index + part.segment.length,
    )
    let count = 0
    let credit = 0
    let previous = performance.now()
    const advance = (now: number) => {
      const elapsed = Math.min(now - previous, 64)
      previous = now
      // A short, adaptive buffer absorbs SSE bursts without building a long typing queue.
      credit += (elapsed / 1000) * Math.max(48, (boundaries.length - count) / 0.12)
      const step = Math.floor(credit)
      if (step > 0) {
        credit -= step
        count = Math.min(count + step, boundaries.length)
        displayed.current = text.slice(0, boundaries[count - 1])
        setVisible(displayed.current)
      }
      if (count < boundaries.length) frame = requestAnimationFrame(advance)
    }
    if (boundaries.length) frame = requestAnimationFrame(advance)
    const syncVisibility = () => {
      if (document.hidden) flush()
    }
    const syncMotion = () => {
      if (motion.matches) flush()
    }
    document.addEventListener('visibilitychange', syncVisibility)
    motion.addEventListener('change', syncMotion)
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', syncVisibility)
      motion.removeEventListener('change', syncMotion)
    }
  }, [text, streaming, active, interrupted])

  return visible
}
