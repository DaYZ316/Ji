export function createCountdown(duration: number, expire: () => void) {
  let remaining = duration
  let started = 0
  let timer: ReturnType<typeof setTimeout> | undefined

  function pause() {
    if (timer === undefined) return
    clearTimeout(timer)
    timer = undefined
    remaining = Math.max(0, remaining - (Date.now() - started))
  }

  return {
    pause,
    resume() {
      if (timer !== undefined || duration === 0) return
      started = Date.now()
      timer = setTimeout(() => {
        timer = undefined
        remaining = 0
        expire()
      }, remaining)
    },
  }
}
