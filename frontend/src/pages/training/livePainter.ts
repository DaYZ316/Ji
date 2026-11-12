export type LiveFrames = {
  request: (callback: () => void) => number
  cancel: (frame: number) => void
}
type PainterOptions = {
  reduced?: boolean
  onGrow?: () => void
  frames?: LiveFrames
}
const frames: LiveFrames = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (frame) => cancelAnimationFrame(frame),
}
const segmenter =
  typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })
    : undefined
function graphemes(text: string) {
  if (!segmenter) return Array.from(text)
  return Array.from(segmenter.segment(text), (part) => part.segment)
}
function hidden() {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden'
}

/** Reveals a text prefix on frames; network chunks never schedule React work. */
export function createLivePainter(
  host: { textContent: string | null },
  options: PainterOptions = {},
) {
  const scheduler = options.frames ?? frames
  let target = ''
  let visible = ''
  let frame: number | undefined
  let disposed = false
  const cancel = () => {
    if (frame !== undefined) scheduler.cancel(frame)
    frame = undefined
  }
  const paint = (next: string) => {
    if (host.textContent !== next) host.textContent = next
    options.onGrow?.()
  }
  const flush = () => {
    cancel()
    if (disposed) return
    visible = target
    paint(visible)
  }
  const step = () => {
    frame = undefined
    if (disposed) return
    if (options.reduced || hidden()) {
      flush()
      return
    }
    const pending = target.slice(visible.length)
    if (!pending) return
    const parts = graphemes(pending)
    // A token-sized arrival shows at once; a burst catches up over a few frames.
    const count =
      parts.length <= 4
        ? parts.length
        : Math.min(parts.length, Math.max(1, Math.round(parts.length * 0.2)))
    visible += parts.slice(0, count).join('')
    paint(visible)
    if (visible !== target) frame = scheduler.request(step)
  }
  return {
    push(next: string, snap = false) {
      if (disposed) return
      if (snap) {
        cancel()
        visible = next
        target = next
        paint(visible)
        return
      }
      if (!next.startsWith(visible)) {
        cancel()
        visible = ''
        paint('')
      }
      target = next
      if (options.reduced) {
        flush()
        return
      }
      if (frame === undefined) frame = scheduler.request(step)
    },
    flush,
    dispose() {
      disposed = true
      cancel()
    },
  }
}
