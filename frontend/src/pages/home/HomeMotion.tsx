import { Fragment, useLayoutEffect, useRef, useState } from 'react'
import styles from './HomeMotion.module.css'

const DIGIT_REEL_CELLS = [
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '0',
  '1',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
] as const

const TRAILING_PUNCT_RE = /^[.,!?;:，。！？；：、）】》」』”’]$/
const LATIN_WORD_CHAR_RE = /^[A-Za-z0-9–—'\-/+%]$/

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export type HeadingSegment = {
  text: string
  className?: string
  emphasis?: boolean
  breakAfter?: boolean
}

type GlyphCluster =
  | { kind: 'space'; value: string }
  | { kind: 'single'; char: string }
  | { kind: 'word'; chars: string[] }

function tokenizeSegment(text: string): GlyphCluster[] {
  const chars = Array.from(text)
  const clusters: GlyphCluster[] = []
  let index = 0

  while (index < chars.length) {
    const ch = chars[index]
    if (ch === ' ') {
      clusters.push({ kind: 'space', value: ' ' })
      index += 1
      continue
    }

    // Group contiguous Latin/numeric characters into a non-breaking word cluster.
    if (LATIN_WORD_CHAR_RE.test(ch)) {
      const word: string[] = [ch]
      index += 1
      while (index < chars.length && LATIN_WORD_CHAR_RE.test(chars[index])) {
        word.push(chars[index])
        index += 1
      }
      while (index < chars.length && TRAILING_PUNCT_RE.test(chars[index])) {
        word.push(chars[index])
        index += 1
      }
      clusters.push({ kind: 'word', chars: word })
      continue
    }

    // Keep trailing punctuation attached to the preceding CJK glyph so lines never start with punctuation.
    if (index + 1 < chars.length && TRAILING_PUNCT_RE.test(chars[index + 1])) {
      const pair: string[] = [ch]
      index += 1
      while (index < chars.length && TRAILING_PUNCT_RE.test(chars[index])) {
        pair.push(chars[index])
        index += 1
      }
      clusters.push({ kind: 'word', chars: pair })
      continue
    }

    clusters.push({ kind: 'single', char: ch })
    index += 1
  }

  return clusters
}

function countVisibleGlyphs(segments: readonly HeadingSegment[]) {
  let count = 0
  for (const segment of segments) {
    for (const ch of Array.from(segment.text)) {
      if (ch !== ' ') count += 1
    }
  }
  return count
}

type PlannedCluster =
  { kind: 'space' } | { kind: 'single'; char: string } | { kind: 'word'; chars: string[] }

type PlannedSegment = {
  className?: string
  emphasis?: boolean
  breakAfter?: boolean
  clusters: PlannedCluster[]
}

function buildHeadingLayout(
  segments: readonly HeadingSegment[],
  baseDelay: number,
  stepMs: number,
  maxSpanMs: number,
) {
  const totalGlyphs = countVisibleGlyphs(segments)
  const effectiveStep =
    totalGlyphs > 1 ? Math.min(stepMs, Math.max(12, Math.round(maxSpanMs / (totalGlyphs - 1)))) : 0
  const delays: number[] = []
  let cursor = 0
  let extraDelay = 0

  const planned: PlannedSegment[] = segments.map((segment) => {
    const rawClusters = tokenizeSegment(segment.text)
    const clusters: PlannedCluster[] = rawClusters.map((cluster) => {
      if (cluster.kind === 'space') return { kind: 'space' }

      if (cluster.kind === 'single') {
        delays.push(baseDelay + cursor * effectiveStep + extraDelay)
        cursor += 1
        if (segment.emphasis) extraDelay += 50
        return { kind: 'single', char: cluster.char }
      }

      for (let i = 0; i < cluster.chars.length; i += 1) {
        delays.push(baseDelay + cursor * effectiveStep + extraDelay)
        cursor += 1
      }
      return { kind: 'word', chars: cluster.chars }
    })

    if (segment.emphasis && rawClusters.some((c) => c.kind === 'word')) {
      extraDelay += 45
    }

    return {
      className: segment.className,
      emphasis: segment.emphasis,
      breakAfter: segment.breakAfter,
      clusters,
    }
  })

  return {
    plainText: segments.map((segment) => segment.text).join(''),
    planned,
    delaysCsv: delays.join(','),
  }
}

export type SplitHeadingProps = {
  as?: 'h1' | 'h2' | 'h3'
  id?: string
  className?: string
  segments: readonly HeadingSegment[]
  active: boolean
  baseDelay?: number
  stepMs?: number
  maxSpanMs?: number
}

/**
 * Renders a semantic heading with character-by-character baseline curtain reveal while preserving
 * natural word wrapping in Chinese and English and clean screen-reader output via aria-label.
 */
export function SplitHeading({
  as = 'h2',
  id,
  className,
  segments,
  active,
  baseDelay = 0,
  stepMs = 34,
  maxSpanMs = 480,
}: SplitHeadingProps) {
  const rootRef = useRef<HTMLSpanElement>(null)
  const { plainText, planned, delaysCsv } = buildHeadingLayout(
    segments,
    baseDelay,
    stepMs,
    maxSpanMs,
  )
  const contentKey = segments
    .map(
      (segment) =>
        `${segment.text}\u0001${segment.className ?? ''}\u0001${segment.emphasis ? '1' : '0'}\u0001${segment.breakAfter ? '1' : '0'}`,
    )
    .join('\u0000')

  const [revealPhase, setRevealPhase] = useState<{
    status: 'idle' | 'animating' | 'settled'
    contentKey: string | null
  }>(() => ({
    status: active ? 'animating' : 'idle',
    contentKey: active ? contentKey : null,
  }))

  if (active && revealPhase.status === 'idle') {
    setRevealPhase({ status: 'animating', contentKey })
  } else if (revealPhase.status === 'animating' && revealPhase.contentKey !== contentKey) {
    setRevealPhase({ status: 'settled', contentKey: null })
  }

  const revealState =
    !active || revealPhase.status === 'idle'
      ? undefined
      : revealPhase.status === 'animating'
        ? 'true'
        : 'settled'

  useLayoutEffect(() => {
    const root = rootRef.current
    if (!root) return
    const delays = delaysCsv ? delaysCsv.split(',') : []
    const nodes = root.querySelectorAll<HTMLElement>('[data-split-char]')
    for (let i = 0; i < nodes.length; i += 1) {
      nodes[i].style.setProperty('--char-delay', `${delays[i] ?? '0'}ms`)
    }
  }, [delaysCsv, contentKey])

  const Tag = as

  return (
    <Tag id={id} className={className} aria-label={plainText}>
      <span
        ref={rootRef}
        className={styles.splitRoot}
        data-revealed={revealState}
        aria-hidden="true"
      >
        {planned.map((segment, segIdx) => {
          const charClass = segment.emphasis ? `${styles.char} ${styles.charEmphasis}` : styles.char
          const items = segment.clusters.map((cluster, clusterIdx) => {
            if (cluster.kind === 'space') {
              return <Fragment key={`sp-${clusterIdx}`}> </Fragment>
            }
            if (cluster.kind === 'single') {
              return (
                <span key={`c-${clusterIdx}`} className={charClass} data-split-char="">
                  {cluster.char}
                </span>
              )
            }
            return (
              <span key={`w-${clusterIdx}`} className={styles.word}>
                {cluster.chars.map((char, charIdx) => (
                  <span key={`wc-${charIdx}`} className={charClass} data-split-char="">
                    {char}
                  </span>
                ))}
              </span>
            )
          })

          const content = segment.className ? (
            <span className={segment.className}>{items}</span>
          ) : (
            <Fragment>{items}</Fragment>
          )

          return (
            <Fragment key={`seg-${segIdx}`}>
              {content}
              {segment.breakAfter ? <br /> : null}
            </Fragment>
          )
        })}
      </span>
    </Tag>
  )
}

type RollingToken =
  | { kind: 'digit'; digit: number; key: string; staggerIndex: number; spin: boolean }
  | { kind: 'static'; char: string; key: string }

function formatRollingValue(
  value: number | string,
  decimals?: number,
  format?: (value: number) => string,
) {
  if (typeof value === 'string') return value
  const normalized = Number.isFinite(value) ? value : 0
  if (format) return format(normalized)
  if (decimals !== undefined) return normalized.toFixed(decimals)
  return String(normalized)
}

function buildRollingTokens(text: string, allowSpin: boolean): RollingToken[] {
  const chars = Array.from(text)
  const digitPositions: number[] = []
  chars.forEach((ch, idx) => {
    if (ch >= '0' && ch <= '9') digitPositions.push(idx)
  })
  const totalDigits = digitPositions.length
  let digitCursor = 0

  return chars.map((ch, idx) => {
    if (ch >= '0' && ch <= '9') {
      const currentDigitIndex = digitCursor
      const placeFromRight = totalDigits - 1 - currentDigitIndex
      digitCursor += 1
      const digit = Number(ch)
      const spin = allowSpin && totalDigits > 1 && currentDigitIndex > 0
      return {
        kind: 'digit',
        digit,
        key: `place-${placeFromRight}`,
        staggerIndex: currentDigitIndex,
        spin,
      }
    }
    return {
      kind: 'static',
      char: ch,
      key: `static-${idx}-${ch}`,
    }
  })
}

function DigitReel({
  digit,
  spin,
  active,
  delayMs,
  durationMs,
}: {
  digit: number
  spin: boolean
  active: boolean
  delayMs: number
  durationMs: number
}) {
  const trackRef = useRef<HTMLSpanElement>(null)
  const enteredRef = useRef(false)
  const [decadeOffset] = useState(() => (spin ? 10 : 0))
  const targetSlot = decadeOffset + digit

  useLayoutEffect(() => {
    const node = trackRef.current
    if (!node) return

    if (prefersReducedMotion()) {
      enteredRef.current = true
      node.style.setProperty('--digit-delay', '0ms')
      node.style.setProperty('--digit-duration', '0ms')
      node.style.setProperty('--digit-slot', String(targetSlot))
      return
    }

    if (!active) {
      node.style.setProperty('--digit-delay', '0ms')
      node.style.setProperty('--digit-duration', '0ms')
      node.style.setProperty('--digit-slot', '0')
      return
    }

    if (enteredRef.current) {
      node.style.setProperty('--digit-delay', '0ms')
      node.style.setProperty('--digit-duration', '420ms')
      node.style.setProperty('--digit-slot', String(targetSlot))
      return
    }

    // Ensure at least one painted frame at 0 so elements mounting already active (e.g. tab switches) roll smoothly.
    node.style.setProperty('--digit-delay', '0ms')
    node.style.setProperty('--digit-duration', '0ms')
    node.style.setProperty('--digit-slot', '0')

    let frameB = 0
    const frameA = requestAnimationFrame(() => {
      frameB = requestAnimationFrame(() => {
        const current = trackRef.current
        if (!current) return
        enteredRef.current = true
        current.style.setProperty('--digit-delay', `${delayMs}ms`)
        current.style.setProperty('--digit-duration', `${durationMs}ms`)
        current.style.setProperty('--digit-slot', String(targetSlot))
      })
    })

    return () => {
      cancelAnimationFrame(frameA)
      cancelAnimationFrame(frameB)
    }
  }, [active, delayMs, durationMs, targetSlot])

  return (
    <span className={styles.digitWindow}>
      <span className={styles.digitGhost}>{digit}</span>
      <span ref={trackRef} className={styles.digitTrack}>
        {DIGIT_REEL_CELLS.map((cell, idx) => (
          <span key={idx} className={styles.digitCell}>
            {cell}
          </span>
        ))}
      </span>
    </span>
  )
}

export type RollingNumberProps = {
  value: number | string
  active?: boolean
  delay?: number
  duration?: number
  staggerMs?: number
  decimals?: number
  spin?: boolean
  format?: (value: number) => string
}

/**
 * Renders numeric readouts as a mechanical vertical digit reel that rolls into place on viewport
 * reveal and smoothly updates changed digits on subsequent interactions.
 */
export function RollingNumber({
  value,
  active = true,
  delay = 0,
  duration = 920,
  staggerMs = 60,
  decimals,
  spin = true,
  format,
}: RollingNumberProps) {
  const formatted = formatRollingValue(value, decimals, format)
  const tokens = buildRollingTokens(formatted, spin)

  return (
    <span className={styles.rollingRoot}>
      <span className={styles.srOnly}>{formatted}</span>
      <span className={styles.rollingVisual} aria-hidden="true">
        {tokens.map((token) =>
          token.kind === 'digit' ? (
            <DigitReel
              key={token.key}
              digit={token.digit}
              spin={token.spin}
              active={active}
              delayMs={delay + token.staggerIndex * staggerMs}
              durationMs={duration}
            />
          ) : (
            <span key={token.key} className={styles.rollingStatic}>
              {token.char}
            </span>
          ),
        )}
      </span>
    </span>
  )
}
