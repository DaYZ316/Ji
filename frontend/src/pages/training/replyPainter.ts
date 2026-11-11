export type ReplyFrames = {
  now: () => number
  request: (callback: (now: number) => void) => number
  cancel: (frame: number) => void
}

const frames: ReplyFrames = {
  now: () => performance.now(),
  request: (callback) => requestAnimationFrame(callback),
  cancel: (frame) => cancelAnimationFrame(frame),
}
const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })
const SMALL_UPDATE = 4

/** Paint text between source snapshots without scheduling React or Markdown work. */
export function createReplyPainter(
  initial: string,
  paint: (text: string, pending: boolean, from: number) => void,
  time: ReplyFrames = frames,
) {
  let visible = initial
  let target = initial
  let tail = segmenter.segment(initial).containing(initial.length - 1)?.index ?? 0
  let pending: { start: number; end: number }[] = []
  let index = 0
  let frame: number | undefined
  let previous = time.now()
  let arrived = previous
  let credit = 0
  let disposed = false
  const cancel = () => {
    if (frame !== undefined) time.cancel(frame)
    frame = undefined
  }
  const flush = () => {
    cancel()
    if (disposed) return
    const changed = visible !== target || index < pending.length
    visible = target
    const last = pending.at(-1)
    if (last) tail = last.start
    else {
      tail = segmenter.segment(target).containing(target.length - 1)?.index ?? 0
    }
    pending = []
    index = 0
    credit = 0
    if (changed) paint(visible, false, visible.length)
  }
  const tick = (now: number) => {
    frame = undefined
    if (disposed) return
    if (now - arrived >= 200) {
      flush()
      return
    }
    const elapsed = Math.max(0, Math.min(64, now - previous))
    previous = now
    // Ease towards the newest snapshot. New arrivals extend the target, never reset the clock.
    credit += (pending.length - index) * (1 - Math.exp(-elapsed / 40))
    const step = Math.min(pending.length - index, Math.floor(credit))
    if (step > 0) {
      credit -= step
      index += step
      const last = pending[index - 1]
      tail = last.start
      visible = target.slice(0, last.end)
      paint(visible, index < pending.length, pending[0].start)
    }
    if (index < pending.length) frame = time.request(tick)
  }
  return {
    push(text: string, immediate = false) {
      if (disposed) return
      const replacement = !text.startsWith(target)
      if (text === target) {
        if (immediate) flush()
        return
      }
      target = text
      arrived = time.now()
      if (immediate || replacement || text.length - visible.length > 2048) {
        pending = []
        index = 0
        flush()
        return
      }
      // A token-sized arrival is shown on the next frame instead of being spread over several.
      if (text.length - visible.length <= SMALL_UPDATE) {
        pending = []
        index = 0
        flush()
        return
      }
      // Re-segment the previous final grapheme plus the pending suffix, never the whole paragraph.
      pending = Array.from(segmenter.segment(text.slice(tail)), (part) => ({
        start: tail + part.index,
        end: tail + part.index + part.segment.length,
      })).filter((part) => part.end > visible.length)
      index = 0
      if (frame === undefined && pending.length) {
        previous = time.now()
        credit = 0
        paint(visible, true, pending[0].start)
        frame = time.request(tick)
      }
    },
    flush,
    dispose() {
      disposed = true
      cancel()
    },
  }
}
