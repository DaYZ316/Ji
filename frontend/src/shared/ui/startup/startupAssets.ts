import { startupProgress } from './startupProgress'

// Wait until the data-dependent content has painted before inspecting fonts/images.
export function watchStartupAssets(progress = startupProgress) {
  if (progress.isClosed()) return
  let release = progress.report('assets', false)
  let controller: AbortController | undefined
  let frame = 0
  let finished = false

  function inspect() {
    if (progress.isClosed()) return
    if (!progress.snapshot('assets').ready) {
      controller?.abort()
      controller = undefined
      cancelAnimationFrame(frame)
      if (finished) {
        finished = false
        release = progress.report('assets', false)
      }
      return
    }
    if (controller || finished) return
    const current = new AbortController()
    controller = current
    frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const images = [...document.images].filter((image) => image.loading !== 'lazy')
        const timeout = window.setTimeout(finish, 8000)

        function finish() {
          window.clearTimeout(timeout)
          if (current.signal.aborted || progress.isClosed()) return
          finished = true
          release = progress.report('assets', true)
        }

        current.signal.addEventListener('abort', () => window.clearTimeout(timeout), { once: true })
        // Asset errors use the browser fallback and settle this phase too.
        Promise.allSettled([document.fonts.ready, ...images.map((image) => image.decode())])
          .then(finish)
          .catch(finish)
      })
    })
  }

  const unsubscribe = progress.subscribe(inspect)
  inspect()
  return () => {
    unsubscribe()
    controller?.abort()
    cancelAnimationFrame(frame)
    release()
  }
}
