import type { CalendarDay, Session, WorkoutItem } from './api'
import { localDay } from './historyCalendar'

export function elapsed(startedAt: string, endedAt: string | null | undefined) {
  if (!endedAt) return 0
  return Math.max(0, Date.parse(endedAt) - Date.parse(startedAt))
}

export function sameLocalDay(first: string, second: string) {
  return localDay(new Date(first)) === localDay(new Date(second))
}

/** 总时长扣除暂停为有效时长；未闭合的暂停按训练结束时间截止。 */
export function sessionSummary(session: Session) {
  const total = elapsed(session.startedAt, session.endedAt)
  const paused = session.pauses.reduce(
    (sum, pause) => sum + elapsed(pause.startedAt, pause.endedAt ?? session.endedAt),
    0,
  )
  const rests = session.rests
    .map((rest) => rest.actualSeconds)
    .filter((value): value is number => value !== null)
  return {
    total,
    active: Math.max(0, total - paused),
    averageRest: rests.length
      ? Math.round(rests.reduce((sum, value) => sum + value, 0) / rests.length)
      : undefined,
  }
}

export function exerciseProgress(exercise: WorkoutItem) {
  return {
    completed: exercise.sets.filter((set) => set.status === 'COMPLETED').length,
    total: exercise.sets.length,
  }
}

/** 仅负重 × 次数动作计算有效容量，排除热身组，只统计已完成且两项都有实际值的组。 */
export function exerciseVolume(exercise: WorkoutItem) {
  if (exercise.recordType !== 'WEIGHT_REPS') return undefined
  let volume = 0
  let counted = false
  for (const set of exercise.sets) {
    if (set.setType === 'WARMUP') continue
    const { weight, reps } = set.actual
    if (set.status !== 'COMPLETED' || weight === null || reps === null) continue
    volume += weight * reps
    counted = true
  }
  return counted ? volume : undefined
}

export function adjacentDays(days: CalendarDay[], date: string) {
  const sorted = days.map((day) => day.date).sort()
  return {
    previous: sorted.filter((day) => day < date).at(-1),
    next: sorted.find((day) => day > date),
  }
}

export function nearestDay(days: CalendarDay[], date: string) {
  const target = Date.parse(date)
  let best: string | undefined
  let distance = Infinity
  for (const day of days) {
    const next = Math.abs(Date.parse(day.date) - target)
    if (next < distance || (next === distance && best !== undefined && day.date > best)) {
      best = day.date
      distance = next
    }
  }
  return best
}

export function statusTotals(days: CalendarDay[]) {
  return days.reduce(
    (total, day) => ({
      completed: total.completed + day.completed,
      endedEarly: total.endedEarly + day.endedEarly,
      abandoned: total.abandoned + day.abandoned,
    }),
    { completed: 0, endedEarly: 0, abandoned: 0 },
  )
}

/** 以当月最多完成组数为基准分三档，仅表达训练量，不替代状态标记。 */
export function heatLevel(sets: number, max: number) {
  if (sets <= 0 || max <= 0) return undefined
  return Math.min(3, Math.ceil((sets / max) * 3))
}
