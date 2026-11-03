// Auris's exponential easing, applied only to document scrolling on desktop.
export function smoothPageScroll() {
  const desktop = window.matchMedia('(hover: hover) and (pointer: fine)')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const root = document.documentElement
  const scroller = () => document.scrollingElement ?? root
  const maximum = () => Math.max(0, scroller().scrollHeight - root.clientHeight)
  let frame = 0
  let target = scroller().scrollTop
  let current = target
  let lastWritten = target
  let previousTime = 0

  const stop = () => {
    window.cancelAnimationFrame(frame)
    frame = 0
    current = target = lastWritten = scroller().scrollTop
  }
  const locked = () =>
    document.body.hasAttribute('data-scroll-locked') ||
    [root, document.body].some((node) => /hidden|clip/.test(getComputedStyle(node).overflowY))

  const blocked = (event: Event) => {
    const element = event.target instanceof Element ? event.target : null
    if (
      locked() ||
      element?.closest(
        'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="dialog"], [role="menu"], [role="listbox"], [role="scrollbar"]',
      )
    )
      return true
    for (let node = element; node && node !== document.body; node = node.parentElement) {
      if (
        node.scrollHeight > node.clientHeight + 1 &&
        /auto|scroll/.test(getComputedStyle(node).overflowY)
      )
        return true
    }
    return false
  }
  const tick = (time: number) => {
    if (locked()) {
      stop()
      return
    }
    const dt = Math.min((time - previousTime) / 1000, 0.05)
    previousTime = time
    target = Math.min(maximum(), Math.max(0, target))
    current += (target - current) * (1 - Math.exp(-12 * dt))
    if (Math.abs(target - current) < 0.1) current = target
    // scrollTop can be rounded by the browser; compare against the actual result.
    window.scrollTo({ top: current, behavior: 'instant' })
    lastWritten = scroller().scrollTop
    frame = current === target ? 0 : window.requestAnimationFrame(tick)
  }
  const moveTo = (value: number) => {
    target = Math.max(0, Math.min(maximum(), value))
    if (!frame) {
      current = scroller().scrollTop
      previousTime = performance.now()
      frame = window.requestAnimationFrame(tick)
    }
  }
  const enabled = () => desktop.matches && !reduced.matches
  const wheel = (event: WheelEvent) => {
    if (
      !enabled() ||
      event.defaultPrevented ||
      event.ctrlKey ||
      Math.abs(event.deltaX) > Math.abs(event.deltaY) ||
      blocked(event)
    )
      return
    if (!frame) target = scroller().scrollTop
    if (maximum() === 0) return
    event.preventDefault()
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? root.clientHeight : 1
    moveTo(target + event.deltaY * unit)
  }
  const key = (event: KeyboardEvent) => {
    if (
      !enabled() ||
      event.defaultPrevented ||
      event.altKey ||
      event.ctrlKey ||
      event.metaKey ||
      blocked(event)
    )
      return
    if (
      event.target instanceof Element &&
      event.target.closest('button, a, [role="slider"], [role="combobox"]')
    )
      return
    const delta: Record<string, number> = {
      ArrowDown: 100,
      ArrowUp: -100,
      PageDown: root.clientHeight,
      PageUp: -root.clientHeight,
      ' ': root.clientHeight * (event.shiftKey ? -1 : 1),
    }
    if (!(event.key in delta) && event.key !== 'Home' && event.key !== 'End') return
    if (!frame) target = scroller().scrollTop
    if (maximum() === 0) return
    event.preventDefault()
    moveTo(event.key === 'Home' ? 0 : event.key === 'End' ? maximum() : target + delta[event.key])
  }
  const onScroll = () => {
    if (Math.abs(scroller().scrollTop - lastWritten) > 1) stop()
  }
  window.addEventListener('wheel', wheel, { passive: false })
  window.addEventListener('keydown', key)
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('pointerdown', stop, { passive: true, capture: true })
  window.addEventListener('resize', stop)
  desktop.addEventListener('change', stop)
  reduced.addEventListener('change', stop)
  return () => {
    stop()
    window.removeEventListener('wheel', wheel)
    window.removeEventListener('keydown', key)
    window.removeEventListener('scroll', onScroll)
    window.removeEventListener('pointerdown', stop, true)
    window.removeEventListener('resize', stop)
    desktop.removeEventListener('change', stop)
    reduced.removeEventListener('change', stop)
  }
}
