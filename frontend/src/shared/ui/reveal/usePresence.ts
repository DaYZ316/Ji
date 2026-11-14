import { useEffect, useRef, useState } from 'react'

/** Keeps conditionally mounted content for its exit transition, then unmounts it. */
export function usePresence(open: boolean, exit = 300) {
  const [mounted, setMounted] = useState(open)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => {
    if (open) {
      if (timer.current !== undefined) {
        clearTimeout(timer.current)
        timer.current = undefined
      }
      if (!mounted) queueMicrotask(() => setMounted(true))
      return
    }
    if (!mounted) return
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : exit
    timer.current = setTimeout(() => {
      timer.current = undefined
      setMounted(false)
    }, delay)
    return () => {
      if (timer.current === undefined) return
      clearTimeout(timer.current)
      timer.current = undefined
    }
  }, [open, mounted, exit])

  return { mounted, closing: mounted && !open }
}
