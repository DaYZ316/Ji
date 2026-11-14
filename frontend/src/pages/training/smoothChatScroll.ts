export function smoothChatScroll(node: HTMLElement, onScrollUp: () => void) {
  const desktop = window.matchMedia('(hover: hover) and (pointer: fine)')
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
  const controller = new AbortController()
  const { signal } = controller
  const maximum = () => Math.max(0, node.scrollHeight - node.clientHeight)
  let frame = 0
  let target = node.scrollTop
  let current = target
  let lastWritten = target
  let previousTime = 0

  const stop = () => {
    cancelAnimationFrame(frame)
    frame = 0
    current = target = lastWritten = node.scrollTop
  }
  const tick = (time: number) => {
    const dt = Math.min((time - previousTime) / 1000, 0.05)
    previousTime = time
    target = Math.max(0, Math.min(maximum(), target))
    current += (target - current) * (1 - Math.exp(-12 * dt))
    if (Math.abs(target - current) < 0.1) current = target
    node.scrollTo({ top: current, behavior: 'instant' })
    lastWritten = node.scrollTop
    frame = current === target ? 0 : requestAnimationFrame(tick)
  }
  node.addEventListener(
    'wheel',
    (event) => {
      if (
        !desktop.matches ||
        reduced.matches ||
        !event.cancelable ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.shiftKey ||
        !event.deltaY ||
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
      )
        return
      const element = event.target instanceof Element ? event.target : null
      if (
        element?.closest(
          'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="dialog"], [role="menu"], [role="listbox"]',
        )
      )
        return
      for (let child = element; child && child !== node; child = child.parentElement) {
        if (
          child.scrollHeight > child.clientHeight + 1 &&
          /auto|scroll/.test(getComputedStyle(child).overflowY)
        )
          return
      }
      if (maximum() === 0) return
      event.preventDefault()
      if (event.deltaY < 0) onScrollUp()
      // Reverse from the visible position instead of finishing the previous direction first.
      if (!frame || event.deltaY * (target - current) < 0) target = current = node.scrollTop
      const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? node.clientHeight : 1
      target = Math.max(0, Math.min(maximum(), target + event.deltaY * unit))
      if (!frame) {
        previousTime = performance.now()
        frame = requestAnimationFrame(tick)
      }
    },
    { passive: false, signal },
  )
  node.addEventListener(
    'scroll',
    () => {
      if (Math.abs(node.scrollTop - lastWritten) > 1) stop()
    },
    { passive: true, signal },
  )
  window.addEventListener('pointerdown', stop, { passive: true, capture: true, signal })
  window.addEventListener('touchstart', stop, { passive: true, capture: true, signal })
  window.addEventListener('keydown', stop, { signal })
  window.addEventListener('resize', stop, { signal })
  desktop.addEventListener('change', stop, { signal })
  reduced.addEventListener('change', stop, { signal })
  return () => {
    stop()
    controller.abort()
  }
}
