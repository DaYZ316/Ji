import { useEffect, useRef, useState } from 'react'
import { createReplyScheduler } from './replyScheduler'

export function useStreamingReply(
  text: string,
  streaming: boolean,
  active: boolean,
  interrupted: boolean,
) {
  const [initial] = useState(text)
  const [visible, setVisible] = useState(initial)
  const [animations, setAnimations] = useState(
    () =>
      typeof document !== 'undefined' &&
      !document.hidden &&
      !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  const scheduler = useRef<ReturnType<typeof createReplyScheduler>>(undefined)
  useEffect(() => {
    const current = createReplyScheduler(initial, setVisible)
    scheduler.current = current
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)')
    const sync = () => {
      const allowed = !document.hidden && !motion.matches
      setAnimations(allowed)
      if (!allowed) current.flush()
    }
    document.addEventListener('visibilitychange', sync)
    motion.addEventListener('change', sync)
    return () => {
      current.dispose()
      document.removeEventListener('visibilitychange', sync)
      motion.removeEventListener('change', sync)
    }
  }, [initial])
  useEffect(() => {
    scheduler.current?.push(
      text,
      !streaming ||
        !active ||
        interrupted ||
        document.hidden ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    )
  }, [text, streaming, active, interrupted])
  return {
    visible: !streaming || !active || interrupted ? text : visible,
    animate: animations && streaming && active && !interrupted,
  }
}
