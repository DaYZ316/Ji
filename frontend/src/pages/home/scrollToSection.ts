/**
 * Shares one smooth, reduced-motion-aware jump behavior between the cadence ticker and the
 * tempo rail so both navigation surfaces land on the same section anchors.
 */
export function scrollToSection(href: string) {
  if (!href.startsWith('#')) return
  const target = document.getElementById(href.slice(1))
  if (!target) return
  const reduced =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
  if (window.location.hash !== href) {
    window.history.pushState(null, '', href)
  }
}

/**
 * Allows plain primary-button clicks without modifiers to be handled in-page.
 */
export function isPlainAnchorClick(event: {
  defaultPrevented: boolean
  button: number
  metaKey: boolean
  ctrlKey: boolean
  shiftKey: boolean
  altKey: boolean
}) {
  return (
    !event.defaultPrevented &&
    event.button === 0 &&
    !event.metaKey &&
    !event.ctrlKey &&
    !event.shiftKey &&
    !event.altKey
  )
}
