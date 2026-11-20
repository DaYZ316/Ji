import type { Pause } from './api'

export function activeSeconds(start: string, end: number, pauses: readonly Pause[]): number {
  const begin = Date.parse(start)
  let milliseconds = Math.max(0, end - begin)
  for (const pause of pauses) {
    const left = Math.max(begin, Date.parse(pause.startedAt))
    const right = Math.min(end, pause.endedAt ? Date.parse(pause.endedAt) : end)
    milliseconds -= Math.max(0, right - left)
  }
  return Math.max(0, milliseconds / 1000)
}

export function timerLabel(seconds: number) {
  const whole = Math.floor(Math.abs(seconds))
  const minutes = Math.floor(whole / 60)
  return (
    (seconds < 0 ? '+' : '') +
    String(minutes).padStart(2, '0') +
    ':' +
    String(whole % 60).padStart(2, '0')
  )
}

export function shortTimerLabel(seconds: number) {
  const whole = Math.floor(Math.abs(seconds))
  const minutes = Math.floor(whole / 60)
  return (seconds < 0 ? '+' : '') + minutes + ':' + String(whole % 60).padStart(2, '0')
}
