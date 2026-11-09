export type ReplyClock = {
  now: () => number
  set: (callback: () => void, delay: number) => ReturnType<typeof setTimeout>
  clear: (timer: ReturnType<typeof setTimeout>) => void
}

const clock: ReplyClock = {
  now: () => performance.now(),
  set: (callback, delay) => setTimeout(callback, delay),
  clear: (timer) => clearTimeout(timer),
}

/** One pending snapshot, one timer, no per-character typing backlog. */
export function createReplyScheduler(
  initial: string,
  publish: (text: string) => void,
  time: ReplyClock = clock,
) {
  let visible = initial
  let target = initial
  let last = time.now()
  let timer: ReturnType<typeof setTimeout> | undefined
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
    push(text: string, immediate = false) {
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
