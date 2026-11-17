import { useEffect } from 'react'

/** Share the software keyboard inset between the app composer and sticky form actions. */
export function useMobileViewport() {
  useEffect(() => {
    const viewport = window.visualViewport
    if (!viewport) return
    const root = document.documentElement
    const mobile = window.matchMedia('(max-width: 767px)')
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
