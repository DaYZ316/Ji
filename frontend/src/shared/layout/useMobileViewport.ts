import { useEffect, useState } from 'react'

const MOBILE_QUERY = '(max-width: 767px)'

/** Reports whether the viewport currently matches the mobile layout breakpoint (`max-width: 767px`). */
export function useIsMobile(): boolean {
  const [mobile, setMobile] = useState(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(MOBILE_QUERY).matches
      : false,
  )

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return
    const query = window.matchMedia(MOBILE_QUERY)
    const sync = () => setMobile(query.matches)
    sync()
    query.addEventListener('change', sync)
    return () => query.removeEventListener('change', sync)
  }, [])

  return mobile
}

/** Share the software keyboard inset between the app composer and sticky form actions. */
export function useMobileViewport() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    const mobile = window.matchMedia(MOBILE_QUERY)
    let frame = 0

    function sync() {
      frame = 0
      if (!viewport) return
      // Pinch zoom also shrinks the visual viewport; it must not look like a keyboard.
      const inset =
        mobile.matches && viewport.scale === 1
          ? Math.max(0, window.innerHeight - viewport.height - viewport.offsetTop)
          : 0
      const keyboard = inset > 120
      root.toggleAttribute('data-mobile-keyboard', keyboard)
      root.style.setProperty('--mobile-keyboard-inset', keyboard ? `${inset}px` : '0px')
    }

    function schedule() {
      cancelAnimationFrame(frame)
      frame = requestAnimationFrame(sync)
    }

    sync()
    viewport.addEventListener('resize', schedule)
    viewport.addEventListener('scroll', schedule)
    window.addEventListener('resize', schedule)
    mobile.addEventListener('change', schedule)
    return () => {
      cancelAnimationFrame(frame)
      viewport.removeEventListener('resize', schedule)
      viewport.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
      mobile.removeEventListener('change', schedule)
      root.removeAttribute('data-mobile-keyboard')
      root.style.removeProperty('--mobile-keyboard-inset')
    }
  }, [])
}
