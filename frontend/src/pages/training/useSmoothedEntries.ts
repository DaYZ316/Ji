import { useCallback, useEffect, useRef, useState } from 'react'
import type { Entry } from './jioApi'

const START_DELAY = 300
const FINISH_DELAY = 200
const FRAME_INTERVAL = 1000 / 30
const segmenter = new Intl.Segmenter('zh', { granularity: 'grapheme' })
type Playback = {
  text: string
  ends: number[]
  count: number
  progress: number
  readyAt: number
  lastAt: number
  finishAt?: number
  finishRate?: number
}
type Control = {
  receive: (entry: Entry) => void
  sync: (entries: Entry[]) => void
  reset: () => void
}
const textOf = (entry?: Entry) =>
  entry && typeof entry.content !== 'string' ? (entry.content.rationale ?? '') : ''
const visibleText = (playback: Playback) =>
  playback.text.slice(0, playback.ends[playback.count - 1] ?? 0)

export function useSmoothedEntries(
  entries: Entry[],
  scope: string,
  enabled: boolean,
  interrupted: boolean,
) {
  const [display, setDisplay] = useState(() => ({ scope, texts: new Map<string, string>() }))
  const control = useRef<Control>(undefined)
  const receive = useCallback((entry: Entry) => control.current?.receive(entry), [])
  const reset = useCallback(() => control.current?.reset(), [])

  useEffect(() => {
    const known = new Map<string, Entry>()
    const playing = new Map<string, Playback>()
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    let frame: number | undefined
    let lastPaint = -Infinity
    const allowed = () =>
      enabled && !interrupted && document.visibilityState !== 'hidden' && !reduced.matches
    const publish = () =>
      setDisplay({
        scope,
        texts: new Map([...playing].map(([id, playback]) => [id, visibleText(playback)])),
      })
    const clear = () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame)
      frame = undefined
      playing.clear()
      publish()
    }
    const schedule = () => {
      const pending = [...playing.values()].some((p) => p.count < p.ends.length)
      if (!pending && frame !== undefined) {
        window.cancelAnimationFrame(frame)
        frame = undefined
      } else if (pending && frame === undefined) frame = window.requestAnimationFrame(tick)
    }
    const tick = (now: number) => {
      frame = undefined
      if (!allowed()) {
        clear()
        return
      }
      const finishing = [...playing.values()].some(
        (playback) => playback.finishAt !== undefined && now >= playback.finishAt,
      )
      if (now - lastPaint < FRAME_INTERVAL && !finishing) {
        schedule()
        return
      }
      lastPaint = now
      let changed = false
      for (const [id, playback] of playing) {
        const elapsed = Math.max(0, now - Math.max(playback.lastAt, playback.readyAt))
        playback.lastAt = now
        const remaining = playback.ends.length - playback.count
        const rate = playback.finishRate ?? Math.max(8, remaining / (START_DELAY / 1000))
        playback.progress += (elapsed / 1000) * rate
        const count =
          playback.finishAt !== undefined && now >= playback.finishAt
            ? playback.ends.length
            : Math.min(playback.ends.length, playback.count + Math.floor(playback.progress))
        playback.progress -= Math.floor(playback.progress)
        if (count !== playback.count) changed = true
        playback.count = count
        if (playback.finishAt !== undefined && count === playback.ends.length) {
          playing.delete(id)
          changed = true
        }
      }
      if (changed) publish()
      schedule()
    }
    const update = (entry: Entry, live: boolean) => {
      // Only live events start playback; snapshots seed history or advance an existing queue.
      const previous = known.get(entry.id)
      known.set(entry.id, entry)
      const state = typeof entry.content !== 'string' ? entry.content.streamState : undefined
      const text = textOf(entry)
      let playback = playing.get(entry.id)
      if (
        !allowed() ||
        entry.kind !== 'ASSISTANT' ||
        !['STREAMING', 'COMPLETE'].includes(state ?? '') ||
        !text.startsWith(playback?.text ?? textOf(previous))
      ) {
        return playing.delete(entry.id)
      }
      const now = performance.now()
      if (!playback) {
        if (!live || state !== 'STREAMING' || text === textOf(previous)) return false
        playback = {
          text: textOf(previous),
          ends: [],
          count: 0,
          progress: 0,
          readyAt: now + START_DELAY,
          lastAt: now,
        }
        playing.set(entry.id, playback)
      }
      if (playback.text !== text || playback.ends.length === 0) {
        const visible = playback.ends.length ? visibleText(playback).length : playback.text.length
        if (playback.count === playback.ends.length) {
          playback.lastAt = now
          playback.progress = 0
        }
        playback.text = text
        playback.ends = Array.from(
          segmenter.segment(text),
          (part) => part.index + part.segment.length,
        )
        const boundary = playback.ends.findIndex((end) => end >= visible)
        playback.count = visible === 0 ? 0 : boundary + 1
      }
      if (state === 'COMPLETE') {
        if (playback.count === playback.ends.length) return playing.delete(entry.id)
        playback.readyAt = now
        if (playback.finishAt === undefined) {
          playback.lastAt = now
          playback.finishAt = now + FINISH_DELAY
        }
        playback.finishRate =
          (playback.ends.length - playback.count) /
          Math.max(0.001, (playback.finishAt - now) / 1000)
      }
      return true
    }
    control.current = {
      receive(entry) {
        if (update(entry, true)) publish()
        schedule()
      },
      sync(next) {
        const ids = new Set(next.map((entry) => entry.id))
        let changed = false
        for (const id of known.keys()) {
          if (!ids.has(id)) {
            known.delete(id)
            changed = playing.delete(id) || changed
          }
        }
        for (const entry of next) changed = update(entry, false) || changed
        if (changed) publish()
        schedule()
      },
      reset: clear,
    }
    const onPreference = () => {
      if (!allowed()) clear()
    }
    publish()
    document.addEventListener('visibilitychange', onPreference)
    reduced.addEventListener('change', onPreference)
    return () => {
      if (frame !== undefined) window.cancelAnimationFrame(frame)
      control.current = undefined
      document.removeEventListener('visibilitychange', onPreference)
      reduced.removeEventListener('change', onPreference)
    }
  }, [scope, enabled, interrupted])

  useEffect(() => {
    control.current?.sync(entries)
  }, [entries, scope, enabled, interrupted])

  const displayEntries =
    enabled && !interrupted && display.scope === scope
      ? entries.map((entry) => {
          const text = display.texts.get(entry.id)
          return text !== undefined &&
            typeof entry.content !== 'string' &&
            ['STREAMING', 'COMPLETE'].includes(entry.content.streamState ?? '') &&
            (entry.content.rationale ?? '').startsWith(text)
            ? { ...entry, content: { ...entry.content, rationale: text } }
            : entry
        })
      : entries
  return { displayEntries, receive, reset }
}
