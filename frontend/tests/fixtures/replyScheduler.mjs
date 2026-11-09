const clock = {
  now: () => performance.now(),
  set: (callback, delay) => setTimeout(callback, delay),
  clear: (timer) => clearTimeout(timer),
}
/** One pending snapshot, one timer, no per-character typing backlog. */
export function createReplyScheduler(initial, publish, time = clock) {
  let visible = initial
  let target = initial
  let last = time.now()
  let timer
  let disposed = false
  const cancel = () => {
    if (timer !== undefined) time.clear(timer)
    timer = undefined
  }
  const flush = () => {
    cancel()
    if (disposed || visible === target) return
    visible = target
    last = time.now()
    publish(visible)
  }
  const schedule = () => {
    if (disposed || timer !== undefined || visible === target) return
    timer = time.set(
      () => {
        timer = undefined
        const delay = (target.length > 8000 ? 100 : 50) - (time.now() - last)
        if (delay > 0) schedule()
        else flush()
      },
      Math.max(0, (target.length > 8000 ? 100 : 50) - (time.now() - last)),
    )
  }
  return {
    push(text, immediate = false) {
      if (disposed) return
      const replacement = !text.startsWith(target)
      target = text
      if (immediate || replacement) flush()
      else schedule()
    },
    flush,
    dispose() {
      disposed = true
      cancel()
    },
  }
}
