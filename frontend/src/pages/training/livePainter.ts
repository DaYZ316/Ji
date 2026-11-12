export type LiveFrames = {
  request: (callback: (time: number) => void) => number
  cancel: (frame: number) => void
}
type PainterOptions = {
  reduced?: boolean
  characterClass: string
  onGrow?: () => void
  frames?: LiveFrames
}
const frames: LiveFrames = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (frame) => cancelAnimationFrame(frame),
}
const segmenter = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })
const graphemes = (text: string) => Array.from(segmenter.segment(text), (part) => part.segment)

/** Stable text stays in one Text node; only the fading tail has per-grapheme elements. */
export function createLivePainter(host: HTMLElement, options: PainterOptions) {
  const scheduler = options.frames ?? frames
  const solid = host.ownerDocument.createTextNode('')
  let tail: { node: HTMLSpanElement; text: string; born: number }[] = []
  let target = ''
  let parts: string[] = []
  let shown = 0
  let frame: number | undefined
  let nextAt: number | undefined
  let previousAt: number | undefined
  let interval = 25
  let reduced = !!options.reduced
  let disposed = false
  let finished: (() => void) | undefined
  host.replaceChildren(solid)

  const cancel = () => {
    if (frame !== undefined) scheduler.cancel(frame)
    frame = undefined
  }
  const settle = () => {
    if (shown !== parts.length || tail.length) return
    const callback = finished
    finished = undefined
    callback?.()
  }
  const reset = (text: string) => {
    solid.data = text
    tail = []
    host.replaceChildren(solid)
    nextAt = previousAt = undefined
    interval = 25
  }
  const flush = () => {
    if (disposed) return
    cancel()
    reset(target)
    shown = parts.length
    options.onGrow?.()
    settle()
  }
  const schedule = () => {
    if (!disposed && frame === undefined && (shown < parts.length || tail.length))
      frame = scheduler.request(step)
  }
  const step = (time: number) => {
    frame = undefined
    if (disposed) return
    if (reduced) {
      flush()
      return
    }
    const elapsed = previousAt === undefined ? 0 : Math.max(0, time - previousAt)
    previousAt = time
    const wanted = Math.max(8, Math.min(25, 1200 / Math.max(1, parts.length - shown)))
    interval += (wanted - interval) * (1 - Math.exp(-elapsed / 120))
    // A stalled frame must not backdate a whole burst to fully opaque characters.
    if (nextAt === undefined || time - nextAt > 64) nextAt = time
    let grew = false
    while (shown < parts.length && nextAt <= time) {
      const text = parts[shown++]
      const node = host.ownerDocument.createElement('span')
      node.className = options.characterClass
      node.textContent = text
      host.append(node)
      tail.push({ node, text, born: nextAt })
      nextAt += interval
      grew = true
    }
    for (const character of tail) {
      const progress = Math.max(0, Math.min(1, (time - character.born) / 200))
      character.node.style.setProperty('--reply-character-opacity', String(1 - (1 - progress) ** 3))
    }
    while (tail.length && time - tail[0].born >= 200) {
      const character = tail.shift()!
      solid.appendData(character.text)
      character.node.remove()
    }
    if (shown === parts.length) {
      nextAt = undefined
      interval = 25
    }
    if (grew) options.onGrow?.()
    settle()
    schedule()
  }
  return {
    push(next: string, snap = false) {
      if (disposed || (next === target && !snap)) return
      finished = undefined
      let common = 0
      let extendsVisible = false
      if (next.startsWith(target) && parts.length) {
        const last = parts.length - 1
        const previous = parts[last]
        const suffix = graphemes(next.slice(target.length - previous.length))
        common = Math.min(shown, last)
        if (shown > last) {
          if (previous === suffix[0]) common++
          else extendsVisible = !!suffix[0]?.startsWith(previous)
        }
        parts.length = last
        for (const part of suffix) parts.push(part)
      } else {
        const nextParts = graphemes(next)
        while (common < shown && parts[common] === nextParts[common]) common++
        extendsVisible = !!nextParts[common]?.startsWith(parts[common])
        parts = nextParts
      }
      if (snap) {
        reset(next)
        shown = parts.length
      } else if (common < shown) {
        // A combining mark / ZWJ may extend the last already-visible grapheme.
        if (extendsVisible) common++
        reset(parts.slice(0, common).join(''))
        shown = common
      }
      target = next
      if (snap || reduced) flush()
      else if (shown === parts.length && !tail.length) cancel()
      else schedule()
    },
    finish(callback: () => void) {
      if (disposed) return
      finished = callback
      settle()
      schedule()
    },
    setReduced(value: boolean) {
      reduced = value
      if (value) flush()
    },
    flush,
    dispose() {
      disposed = true
      finished = undefined
      cancel()
      tail = []
      parts = []
      target = ''
      host.replaceChildren()
    },
  }
}
