import { ApiError, getAuthState, subscribeAuth } from '@/shared/api/client'
import type { ExerciseSnapshot } from '@/shared/exercises/catalog'
import type { WorkoutStatus } from '@/shared/training/currentWorkout'
import {
  type Command,
  emptyValues,
  fetchWorkoutSession,
  sendWorkoutCommand,
  sendWorkoutCommandBatch,
  type Session,
  type WorkoutItem,
  type WorkoutSet,
} from './api'

export type ExerciseDisplayMeta = {
  name: string
  snapshot: ExerciseSnapshot
}

export type QueuedCommand = {
  command: Command
  enqueuedAt: number
  attempts: number
  displayMeta?: ExerciseDisplayMeta
}

export type StorageLike = {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
  removeItem(key: string): void
}

export type WorkoutQueueSnapshot = {
  serverSession: Session
  projectedSession: Session
  queue: readonly QueuedCommand[]
  inFlight: boolean
  backoffMs: number | null
}

export const WORKOUT_QUEUE_BACKOFF_MS = [1000, 2000, 4000, 8000, 15000] as const

export function workoutQueueStorageKey(workoutId: string): string {
  return `ji.workout.queue.v1:${workoutId}`
}

export function loadPersistedQueue(
  workoutId: string,
  storage?: StorageLike | null,
): QueuedCommand[] {
  return readPersistedQueue(
    storage === undefined ? defaultStorage() : storage,
    workoutQueueStorageKey(workoutId),
  )
}

export function isOpenWorkoutStatus(status: WorkoutStatus): boolean {
  return status === 'IN_PROGRESS' || status === 'PAUSED'
}

function defaultStorage(): StorageLike | null {
  try {
    return typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage
  } catch {
    return null
  }
}

function readPersistedQueue(storage: StorageLike | null, key: string): QueuedCommand[] {
  if (!storage) return []
  try {
    const raw = storage.getItem(key)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter(
      (item): item is QueuedCommand =>
        !!item &&
        typeof item === 'object' &&
        typeof (item as QueuedCommand).enqueuedAt === 'number' &&
        typeof (item as QueuedCommand).attempts === 'number' &&
        !!(item as QueuedCommand).command &&
        typeof (item as QueuedCommand).command.operationId === 'string' &&
        typeof (item as QueuedCommand).command.action === 'string' &&
        ((item as QueuedCommand).displayMeta === undefined ||
          (typeof (item as QueuedCommand).displayMeta === 'object' &&
            (item as QueuedCommand).displayMeta !== null &&
            typeof (item as QueuedCommand).displayMeta?.name === 'string' &&
            typeof (item as QueuedCommand).displayMeta?.snapshot === 'object' &&
            (item as QueuedCommand).displayMeta?.snapshot !== null)),
    )
  } catch {
    return []
  }
}

function writePersistedQueue(
  storage: StorageLike | null,
  key: string,
  queue: readonly QueuedCommand[],
): void {
  if (!storage) return
  try {
    if (queue.length === 0) storage.removeItem(key)
    else storage.setItem(key, JSON.stringify(queue))
  } catch {
    // 浏览器隐私模式或存储受限时降级为纯内存队列，不阻断训练交互。
  }
}

function findProjectedSet(
  session: Session,
  setId: string | undefined,
): { exercise: WorkoutItem; set: WorkoutSet; index: number } | undefined {
  if (!setId) return undefined
  for (const exercise of session.exercises) {
    const index = exercise.sets.findIndex((item) => item.id === setId)
    if (index >= 0) return { exercise, set: exercise.sets[index], index }
  }
  return undefined
}

function closeOpenRests(session: Session, at: string, beforeSetId: string | null = null): void {
  for (const rest of session.rests) {
    if (rest.endedAt === null) {
      rest.endedAt = at
      rest.beforeSetId = beforeSetId
    }
  }
}

function closeOpenPauses(session: Session, at: string): void {
  for (const pause of session.pauses) {
    if (pause.endedAt === null) {
      pause.endedAt = at
    }
  }
}

function hasPendingSets(session: Session): boolean {
  return session.exercises.some((exercise) => exercise.sets.some((set) => set.status === 'PENDING'))
}

function hasOpenSets(session: Session): boolean {
  return session.exercises.some((exercise) =>
    exercise.sets.some((set) => set.status === 'PENDING' || set.status === 'RUNNING'),
  )
}

export function canApplyCommand(session: Session, command: Command): boolean {
  if (!isOpenWorkoutStatus(session.status)) return false
  if (
    session.status === 'PAUSED' &&
    !['RESUME', 'END_EARLY', 'ABANDON', 'NOTES'].includes(command.action)
  ) {
    return false
  }
  const allSets = session.exercises.flatMap((exercise) => exercise.sets)
  switch (command.action) {
    case 'START_SET': {
      const hit = findProjectedSet(session, command.setId)
      if (!hit || hit.set.status !== 'PENDING') return false
      if (allSets.some((set) => set.status === 'RUNNING')) return false
      const firstPending = allSets.find((set) => set.status === 'PENDING')
      return firstPending?.id === hit.set.id
    }
    case 'COMPLETE_SET': {
      const hit = findProjectedSet(session, command.setId)
      return !!hit && hit.set.status === 'RUNNING'
    }
    case 'SKIP_SET': {
      const hit = findProjectedSet(session, command.setId)
      return !!hit && (hit.set.status === 'PENDING' || hit.set.status === 'RUNNING')
    }
    case 'SKIP_EXERCISE':
      return session.exercises.some((entry) => entry.id === command.exerciseId)
    case 'ADD_EXERCISE':
      return (
        session.exercises.length < 50 &&
        !!command.exercise &&
        command.exercise.sets.length >= 1 &&
        command.exercise.sets.length <= 30
      )
    case 'ADD_SET': {
      const exercise = session.exercises.find((entry) => entry.id === command.exerciseId)
      return !!exercise && exercise.sets.length < 30 && !!command.target
    }
    case 'REMOVE_SET': {
      const hit = findProjectedSet(session, command.setId)
      return !!hit && hit.set.status === 'PENDING' && hit.exercise.sets.length > 1
    }
    case 'REMOVE_EXERCISE': {
      const exercise = session.exercises.find((entry) => entry.id === command.exerciseId)
      return !!exercise && exercise.sets.every((set) => set.status === 'PENDING')
    }
    case 'PAUSE':
      return session.status === 'IN_PROGRESS'
    case 'RESUME':
      return session.status === 'PAUSED'
    case 'FINISH':
      return !hasOpenSets(session)
    case 'END_EARLY':
    case 'ABANDON':
    case 'NOTES':
      return true
    case 'SET_TYPE': {
      if (!command.setType) return false
      const hit = findProjectedSet(session, command.setId)
      return !!hit && ['PENDING', 'RUNNING', 'COMPLETED'].includes(hit.set.status)
    }
    case 'SET_RPE': {
      const hit = findProjectedSet(session, command.setId)
      return !!hit && (hit.set.status === 'RUNNING' || hit.set.status === 'COMPLETED')
    }
    case 'ADJUST_REMAINING_SETS': {
      const exercise = session.exercises.find((entry) => entry.id === command.exerciseId)
      return !!exercise && !!command.target && exercise.sets.some((set) => set.status === 'PENDING')
    }
    case 'REPLACE_EXERCISE': {
      const exercise = session.exercises.find((entry) => entry.id === command.exerciseId)
      if (!exercise || !command.exercise) return false
      if (command.exercise.sets.length < 1 || command.exercise.sets.length > 30) return false
      const allPending = exercise.sets.every((set) => set.status === 'PENDING')
      if (allPending) return true
      return (
        exercise.sets.some((set) => set.status === 'PENDING' || set.status === 'RUNNING') &&
        session.exercises.length < 50
      )
    }
  }
}

function applyProjectedCommand(projected: Session, item: QueuedCommand): void {
  if (!isOpenWorkoutStatus(projected.status)) return
  const cmd = item.command
  if (
    projected.status === 'PAUSED' &&
    !['RESUME', 'END_EARLY', 'ABANDON', 'NOTES'].includes(cmd.action)
  ) {
    return
  }
  switch (cmd.action) {
    case 'START_SET': {
      if (!canApplyCommand(projected, cmd)) break
      const hit = findProjectedSet(projected, cmd.setId)
      if (!hit) break
      closeOpenRests(projected, cmd.occurredAt, hit.set.id)
      hit.set.status = 'RUNNING'
      hit.set.startedAt = cmd.occurredAt
      break
    }
    case 'COMPLETE_SET': {
      const hit = findProjectedSet(projected, cmd.setId)
      if (!hit || hit.set.status !== 'RUNNING') break
      hit.set.status = 'COMPLETED'
      hit.set.completedAt = cmd.occurredAt
      if (cmd.values) hit.set.actual = { ...cmd.values }
      if (cmd.setType != null) hit.set.setType = cmd.setType
      if (cmd.rpe !== undefined && cmd.rpe !== null) hit.set.rpe = cmd.rpe
      if (hasPendingSets(projected)) {
        projected.rests.push({
          id: `local-${cmd.operationId}`,
          afterSetId: hit.set.id,
          beforeSetId: null,
          targetSeconds: hit.set.restSeconds,
          startedAt: cmd.occurredAt,
          endedAt: null,
          actualSeconds: null,
        })
      }
      break
    }
    case 'SKIP_SET': {
      const hit = findProjectedSet(projected, cmd.setId)
      if (!hit || (hit.set.status !== 'PENDING' && hit.set.status !== 'RUNNING')) break
      hit.set.status = 'SKIPPED'
      hit.set.completedAt = cmd.occurredAt
      if (!hasOpenSets(projected)) closeOpenRests(projected, cmd.occurredAt, null)
      break
    }
    case 'SKIP_EXERCISE': {
      const exercise = projected.exercises.find((entry) => entry.id === cmd.exerciseId)
      if (!exercise) break
      for (const set of exercise.sets) {
        if (set.status === 'PENDING' || set.status === 'RUNNING') {
          set.status = 'SKIPPED'
          set.completedAt = cmd.occurredAt
        }
      }
      if (!hasOpenSets(projected)) closeOpenRests(projected, cmd.occurredAt, null)
      break
    }
    case 'ADD_SET': {
      const exercise = projected.exercises.find((entry) => entry.id === cmd.exerciseId)
      if (!exercise || !cmd.target) break
      exercise.sets.push({
        id: `local-${cmd.operationId}-set`,
        position: exercise.sets.length,
        status: 'PENDING',
        target: { ...cmd.target.values },
        actual: emptyValues(),
        restSeconds: cmd.target.restSeconds ?? exercise.restSeconds,
        startedAt: null,
        completedAt: null,
        setType: cmd.target.setType ?? 'NORMAL',
        rpe: null,
        previous: null,
      })
      break
    }
    case 'REMOVE_SET': {
      const hit = findProjectedSet(projected, cmd.setId)
      if (!hit || hit.set.status !== 'PENDING' || hit.exercise.sets.length <= 1) break
      hit.exercise.sets.splice(hit.index, 1)
      hit.exercise.sets.forEach((set, idx) => {
        set.position = idx
      })
      if (!hasOpenSets(projected)) closeOpenRests(projected, cmd.occurredAt, null)
      break
    }
    case 'ADD_EXERCISE': {
      const input = cmd.exercise
      if (!input) break
      const meta = item.displayMeta
      projected.exercises.push({
        id: `local-${cmd.operationId}-exercise`,
        exerciseId: input.exerciseId,
        name: meta?.name ?? '',
        recordType: input.recordType,
        restSeconds: input.restSeconds,
        notes: input.notes,
        snapshot: meta?.snapshot ?? {
          id: input.exerciseId,
          name: meta?.name ?? '',
          origin: 'SYSTEM',
          status: 'ACTIVE',
          recordType: input.recordType,
        },
        sets: input.sets.map((target, idx) => ({
          id: `local-${cmd.operationId}-set-${idx}`,
          position: idx,
          status: 'PENDING',
          target: { ...target.values },
          actual: emptyValues(),
          restSeconds: target.restSeconds ?? input.restSeconds,
          startedAt: null,
          completedAt: null,
          setType: target.setType ?? 'NORMAL',
          rpe: null,
          previous: null,
        })),
      })
      break
    }
    case 'REMOVE_EXERCISE': {
      const idx = projected.exercises.findIndex((entry) => entry.id === cmd.exerciseId)
      if (idx < 0) break
      if (projected.exercises[idx].sets.some((set) => set.status !== 'PENDING')) break
      projected.exercises.splice(idx, 1)
      if (!hasOpenSets(projected)) closeOpenRests(projected, cmd.occurredAt, null)
      break
    }
    case 'PAUSE': {
      if (projected.status !== 'IN_PROGRESS') break
      projected.status = 'PAUSED'
      projected.pauses.push({
        id: `local-${cmd.operationId}`,
        startedAt: cmd.occurredAt,
        endedAt: null,
      })
      break
    }
    case 'RESUME': {
      if (projected.status !== 'PAUSED') break
      projected.status = 'IN_PROGRESS'
      closeOpenPauses(projected, cmd.occurredAt)
      break
    }
    case 'FINISH':
    case 'END_EARLY':
    case 'ABANDON': {
      if (cmd.action === 'FINISH' && hasOpenSets(projected)) break
      closeOpenPauses(projected, cmd.occurredAt)
      closeOpenRests(projected, cmd.occurredAt, null)
      for (const exercise of projected.exercises) {
        for (const set of exercise.sets) {
          if (set.status === 'RUNNING') set.status = 'UNFINISHED'
        }
      }
      projected.endedAt = cmd.occurredAt
      projected.status =
        cmd.action === 'FINISH'
          ? 'COMPLETED'
          : cmd.action === 'ABANDON'
            ? 'ABANDONED'
            : 'ENDED_EARLY'
      break
    }
    case 'NOTES': {
      projected.notes = cmd.notes ?? ''
      break
    }
    case 'SET_TYPE': {
      const hit = findProjectedSet(projected, cmd.setId)
      if (!hit || !cmd.setType) break
      if (!['PENDING', 'RUNNING', 'COMPLETED'].includes(hit.set.status)) break
      hit.set.setType = cmd.setType
      break
    }
    case 'SET_RPE': {
      const hit = findProjectedSet(projected, cmd.setId)
      if (!hit || (hit.set.status !== 'RUNNING' && hit.set.status !== 'COMPLETED')) break
      hit.set.rpe = cmd.rpe ?? null
      break
    }
    case 'ADJUST_REMAINING_SETS': {
      const exercise = projected.exercises.find((entry) => entry.id === cmd.exerciseId)
      if (!exercise || !cmd.target) break
      for (const set of exercise.sets) {
        if (set.status !== 'PENDING') continue
        set.target = { ...cmd.target.values }
        if (cmd.target.restSeconds != null) set.restSeconds = cmd.target.restSeconds
      }
      break
    }
    case 'REPLACE_EXERCISE': {
      const idx = projected.exercises.findIndex((entry) => entry.id === cmd.exerciseId)
      const input = cmd.exercise
      if (idx < 0 || !input) break
      const currentExercise = projected.exercises[idx]
      if (!currentExercise.sets.some((s) => s.status === 'PENDING' || s.status === 'RUNNING')) {
        break
      }
      const allPending = currentExercise.sets.every((set) => set.status === 'PENDING')
      if (!allPending && projected.exercises.length >= 50) break
      const meta = item.displayMeta
      const replacementSets: WorkoutSet[] = input.sets.map((target, setIdx) => ({
        id: `local-${cmd.operationId}-set-${setIdx}`,
        position: setIdx,
        status: 'PENDING',
        target: { ...target.values },
        actual: emptyValues(),
        restSeconds: target.restSeconds ?? input.restSeconds,
        startedAt: null,
        completedAt: null,
        setType: target.setType ?? 'NORMAL',
        rpe: null,
        previous: null,
      }))
      if (allPending) {
        currentExercise.exerciseId = input.exerciseId
        currentExercise.recordType = input.recordType
        currentExercise.restSeconds = input.restSeconds
        currentExercise.notes = input.notes
        currentExercise.name = meta?.name ?? ''
        currentExercise.snapshot = meta?.snapshot ?? {
          id: input.exerciseId,
          name: meta?.name ?? '',
          origin: 'SYSTEM',
          status: 'ACTIVE',
          recordType: input.recordType,
        }
        currentExercise.sets = replacementSets
      } else {
        for (const set of currentExercise.sets) {
          if (set.status === 'PENDING' || set.status === 'RUNNING') {
            set.status = 'SKIPPED'
            set.completedAt = cmd.occurredAt
          }
        }
        projected.exercises.splice(idx + 1, 0, {
          id: `local-${cmd.operationId}-exercise`,
          exerciseId: input.exerciseId,
          name: meta?.name ?? '',
          recordType: input.recordType,
          restSeconds: input.restSeconds,
          notes: input.notes,
          snapshot: meta?.snapshot ?? {
            id: input.exerciseId,
            name: meta?.name ?? '',
            origin: 'SYSTEM',
            status: 'ACTIVE',
            recordType: input.recordType,
          },
          sets: replacementSets,
        })
      }
      break
    }
  }
}

export function projectSession(serverSession: Session, queue: readonly QueuedCommand[]): Session {
  const projected = structuredClone(serverSession)
  for (const item of queue) {
    if (!isOpenWorkoutStatus(projected.status)) break
    applyProjectedCommand(projected, item)
  }

  let completedCount = 0
  let totalCount = 0
  for (const exercise of projected.exercises) {
    for (const set of exercise.sets) {
      totalCount++
      if (set.status === 'COMPLETED') completedCount++
    }
  }
  projected.completedSets = completedCount
  projected.totalSets = totalCount
  return projected
}

function pruneUnapplicableQueue(
  baseSession: Session,
  queue: readonly QueuedCommand[],
): QueuedCommand[] {
  const sim = structuredClone(baseSession)
  const kept: QueuedCommand[] = []
  for (const entry of queue) {
    if (!canApplyCommand(sim, entry.command)) continue
    kept.push(entry)
    applyProjectedCommand(sim, entry)
  }
  return kept
}

export type WorkoutCommandQueueHandlers = {
  onSessionConfirm?: (
    session: Session,
    command: Command,
    remappedIds?: ReadonlyMap<string, string>,
  ) => void
  onServerSync?: (session: Session) => void
  onConflictNotice?: (reason: 'finished' | 'rebased', session: Session) => void
  onError?: (error: unknown, droppedCommand?: Command) => void
  onBackgroundStatusChange?: (session: Session) => void
}

export type WorkoutCommandQueueOptions = WorkoutCommandQueueHandlers & {
  workoutId: string
  initialSession: Session
  sendCommand?: (workoutId: string, command: Command, signal: AbortSignal) => Promise<Session>
  sendCommandBatch?: (
    workoutId: string,
    commands: readonly Command[],
    signal: AbortSignal,
  ) => Promise<Session>
  fetchSession?: (workoutId: string, signal: AbortSignal) => Promise<Session>
  storage?: StorageLike | null
  now?: () => number
  setTimer?: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>
  clearTimer?: (id: ReturnType<typeof setTimeout>) => void
}

const MAX_REBASE_ATTEMPTS = 3
const MAX_BATCH_SIZE = 50
const ID_CREATING_ACTIONS = new Set<Command['action']>([
  'ADD_SET',
  'ADD_EXERCISE',
  'REPLACE_EXERCISE',
])

function collectRemappedIds(
  prevSession: Session,
  confirmed: Session,
  command: Command,
): Map<string, string> {
  const map = new Map<string, string>()

  if (command.action === 'ADD_SET' && command.exerciseId) {
    const prevExercise = prevSession.exercises.find((entry) => entry.id === command.exerciseId)
    const nextExercise = confirmed.exercises.find((entry) => entry.id === command.exerciseId)
    if (nextExercise) {
      const prevSetIds = new Set(prevExercise?.sets.map((set) => set.id) ?? [])
      const addedSet =
        nextExercise.sets.find(
          (set) => !prevSetIds.has(set.id) && set.position === (prevExercise?.sets.length ?? -1),
        ) ?? nextExercise.sets.filter((set) => !prevSetIds.has(set.id)).at(-1)
      if (addedSet) {
        map.set(`local-${command.operationId}-set`, addedSet.id)
      }
    }
  } else if (command.action === 'ADD_EXERCISE' && command.exercise) {
    const prevExIds = new Set(prevSession.exercises.map((entry) => entry.id))
    const targetExerciseId = command.exercise.exerciseId
    const addedExercise =
      confirmed.exercises
        .slice(prevSession.exercises.length)
        .find((entry) => !prevExIds.has(entry.id) && entry.exerciseId === targetExerciseId) ??
      confirmed.exercises
        .filter((entry) => !prevExIds.has(entry.id) && entry.exerciseId === targetExerciseId)
        .at(-1) ??
      confirmed.exercises.filter((entry) => !prevExIds.has(entry.id)).at(-1)
    if (addedExercise) {
      map.set(`local-${command.operationId}-exercise`, addedExercise.id)
      const count = Math.min(command.exercise.sets.length, addedExercise.sets.length)
      for (let idx = 0; idx < count; idx++) {
        map.set(`local-${command.operationId}-set-${idx}`, addedExercise.sets[idx].id)
      }
    }
  } else if (command.action === 'REPLACE_EXERCISE' && command.exerciseId && command.exercise) {
    const prevExercise = prevSession.exercises.find((entry) => entry.id === command.exerciseId)
    const wasAllPending = prevExercise
      ? prevExercise.sets.every((set) => set.status === 'PENDING')
      : false
    if (wasAllPending) {
      const nextExercise = confirmed.exercises.find((entry) => entry.id === command.exerciseId)
      if (nextExercise) {
        const count = Math.min(command.exercise.sets.length, nextExercise.sets.length)
        for (let idx = 0; idx < count; idx++) {
          map.set(`local-${command.operationId}-set-${idx}`, nextExercise.sets[idx].id)
        }
      }
    } else {
      const prevExIds = new Set(prevSession.exercises.map((entry) => entry.id))
      const sourceIndex = confirmed.exercises.findIndex((entry) => entry.id === command.exerciseId)
      const candidateAtNext = sourceIndex >= 0 ? confirmed.exercises[sourceIndex + 1] : undefined
      const targetExerciseId = command.exercise.exerciseId
      const insertedExercise =
        (candidateAtNext &&
        !prevExIds.has(candidateAtNext.id) &&
        candidateAtNext.exerciseId === targetExerciseId
          ? candidateAtNext
          : undefined) ??
        confirmed.exercises
          .filter((entry) => !prevExIds.has(entry.id) && entry.exerciseId === targetExerciseId)
          .at(-1) ??
        confirmed.exercises.filter((entry) => !prevExIds.has(entry.id)).at(-1)
      if (insertedExercise) {
        map.set(`local-${command.operationId}-exercise`, insertedExercise.id)
        const count = Math.min(command.exercise.sets.length, insertedExercise.sets.length)
        for (let idx = 0; idx < count; idx++) {
          map.set(`local-${command.operationId}-set-${idx}`, insertedExercise.sets[idx].id)
        }
      }
    }
  }

  return map
}

function rewriteQueuedCommandIds(
  queue: QueuedCommand[],
  idMap: ReadonlyMap<string, string>,
): boolean {
  if (idMap.size === 0) return false
  let changed = false
  for (const entry of queue) {
    const { exerciseId, setId } = entry.command
    const mappedExerciseId = exerciseId ? idMap.get(exerciseId) : undefined
    const mappedSetId = setId ? idMap.get(setId) : undefined
    if (mappedExerciseId !== undefined || mappedSetId !== undefined) {
      entry.command = {
        ...entry.command,
        ...(mappedExerciseId !== undefined ? { exerciseId: mappedExerciseId } : {}),
        ...(mappedSetId !== undefined ? { setId: mappedSetId } : {}),
      }
      changed = true
    }
  }
  return changed
}

function isPermanentClientError(error: unknown): boolean {
  if (!(error instanceof ApiError)) return false
  if (error.status === 401 || error.status === 408 || error.status === 429) return false
  if (error.status === 403 && error.code === 'CSRF_INVALID') return false
  return error.status >= 400 && error.status < 500
}

function latestEventTimestamp(session: Session): number {
  const rawTimes: (string | null | undefined)[] = [session.startedAt, session.endedAt]
  for (const exercise of session.exercises) {
    for (const set of exercise.sets) {
      rawTimes.push(set.startedAt, set.completedAt)
    }
  }
  for (const rest of session.rests) {
    rawTimes.push(rest.startedAt, rest.endedAt)
  }
  for (const pause of session.pauses) {
    rawTimes.push(pause.startedAt, pause.endedAt)
  }
  let max = 0
  for (const value of rawTimes) {
    if (!value) continue
    const parsed = Date.parse(value)
    if (Number.isFinite(parsed) && parsed > max) max = parsed
  }
  return max
}

function rebaseQueueTimestamps(queue: QueuedCommand[], latest: Session): boolean {
  if (queue.length === 0) return false
  let changed = false
  const minTs = latestEventTimestamp(latest)
  const serverNowMs = Date.parse(latest.serverNow)
  const fallbackTs = Number.isFinite(serverNowMs) ? Math.max(minTs, serverNowMs) : minTs
  const maxTs = Number.isFinite(serverNowMs) ? Math.max(minTs, serverNowMs + 4000) : Infinity

  const headTs = Date.parse(queue[0].command.occurredAt)
  let prevTs: number
  if (!Number.isFinite(headTs) || headTs > maxTs) {
    prevTs = fallbackTs
  } else if (headTs < minTs) {
    prevTs = minTs
  } else {
    prevTs = headTs
  }
  const nextHeadIso = new Date(prevTs).toISOString()
  if (queue[0].command.occurredAt !== nextHeadIso) {
    queue[0].command = { ...queue[0].command, occurredAt: nextHeadIso }
    changed = true
  }

  for (let i = 1; i < queue.length; i += 1) {
    const curTs = Date.parse(queue[i].command.occurredAt)
    const upper = Math.max(prevTs, maxTs)
    let clampedTs: number
    if (!Number.isFinite(curTs) || curTs < prevTs) {
      clampedTs = prevTs
    } else if (curTs > upper) {
      clampedTs = Math.max(prevTs, fallbackTs)
    } else {
      clampedTs = curTs
    }
    const nextIso = new Date(clampedTs).toISOString()
    if (queue[i].command.occurredAt !== nextIso) {
      queue[i].command = { ...queue[i].command, occurredAt: nextIso }
      changed = true
    }
    prevTs = clampedTs
  }
  return changed
}

export class WorkoutCommandQueue {
  readonly workoutId: string
  readonly storageKey: string
  private readonly storage: StorageLike | null
  private readonly sendCommand: (
    workoutId: string,
    command: Command,
    signal: AbortSignal,
  ) => Promise<Session>
  private readonly sendCommandBatch?: (
    workoutId: string,
    commands: readonly Command[],
    signal: AbortSignal,
  ) => Promise<Session>
  private readonly fetchSession: (workoutId: string, signal: AbortSignal) => Promise<Session>
  private readonly now: () => number
  private readonly setTimer: (fn: () => void, ms: number) => ReturnType<typeof setTimeout>
  private readonly clearTimer: (id: ReturnType<typeof setTimeout>) => void
  private onSessionConfirm?: (
    session: Session,
    command: Command,
    remappedIds?: ReadonlyMap<string, string>,
  ) => void
  private onServerSync?: (session: Session) => void
  private onConflictNotice?: (reason: 'finished' | 'rebased', session: Session) => void
  private onError?: (error: unknown, droppedCommand?: Command) => void
  private onBackgroundStatusChange?: (session: Session) => void

  private serverSession: Session
  private projectedSession: Session
  private queue: QueuedCommand[]
  private inFlight = false
  private backoffMs: number | null = null
  private backoffTimer: ReturnType<typeof setTimeout> | null = null
  private activeController: AbortController | null = null
  private disposed = false
  private readonly rebaseCounts = new Map<string, number>()
  private readonly listeners = new Set<() => void>()
  private snapshot: WorkoutQueueSnapshot

  constructor(options: WorkoutCommandQueueOptions) {
    this.workoutId = options.workoutId
    this.storageKey = workoutQueueStorageKey(options.workoutId)
    this.storage = options.storage === undefined ? defaultStorage() : options.storage
    this.sendCommand = options.sendCommand ?? sendWorkoutCommand
    this.sendCommandBatch =
      options.sendCommandBatch ?? (options.sendCommand ? undefined : sendWorkoutCommandBatch)
    this.fetchSession = options.fetchSession ?? fetchWorkoutSession
    this.now = options.now ?? (() => Date.now())
    this.setTimer = options.setTimer ?? ((fn, ms) => globalThis.setTimeout(fn, ms))
    this.clearTimer = options.clearTimer ?? ((id) => globalThis.clearTimeout(id))
    this.onSessionConfirm = options.onSessionConfirm
    this.onServerSync = options.onServerSync
    this.onConflictNotice = options.onConflictNotice
    this.onError = options.onError
    this.onBackgroundStatusChange = options.onBackgroundStatusChange

    this.serverSession = options.initialSession
    this.queue = isOpenWorkoutStatus(options.initialSession.status)
      ? readPersistedQueue(this.storage, this.storageKey)
      : []
    if (!isOpenWorkoutStatus(options.initialSession.status)) {
      writePersistedQueue(this.storage, this.storageKey, [])
    }
    this.projectedSession = projectSession(this.serverSession, this.queue)
    this.snapshot = this.createSnapshot()
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener)
    return () => {
      this.listeners.delete(listener)
    }
  }

  getSnapshot(): WorkoutQueueSnapshot {
    return this.snapshot
  }

  isIdle(): boolean {
    return this.queue.length === 0 && !this.inFlight
  }

  setHandlers(handlers: WorkoutCommandQueueHandlers): void {
    this.onSessionConfirm = handlers.onSessionConfirm
    this.onServerSync = handlers.onServerSync
    this.onConflictNotice = handlers.onConflictNotice
    this.onError = handlers.onError
    this.onBackgroundStatusChange = handlers.onBackgroundStatusChange
  }

  getBackgroundStatusHandler(): ((session: Session) => void) | undefined {
    return this.onBackgroundStatusChange
  }

  enqueue(command: Command, displayMeta?: ExerciseDisplayMeta): void {
    if (this.disposed) return
    if (!isOpenWorkoutStatus(this.projectedSession.status)) return
    const entry: QueuedCommand = displayMeta
      ? { command, enqueuedAt: this.now(), attempts: 0, displayMeta }
      : { command, enqueuedAt: this.now(), attempts: 0 }
    this.queue.push(entry)
    this.persist()
    this.refreshSnapshot()
    this.wake()
  }

  enqueueBatch(
    entries: ReadonlyArray<{ command: Command; displayMeta?: ExerciseDisplayMeta }>,
  ): boolean {
    if (this.disposed || entries.length === 0) return false
    if (!isOpenWorkoutStatus(this.projectedSession.status)) return false
    const sim = structuredClone(this.projectedSession)
    const prepared: QueuedCommand[] = []
    for (const { command, displayMeta } of entries) {
      if (!canApplyCommand(sim, command)) return false
      const queued: QueuedCommand = displayMeta
        ? { command, enqueuedAt: this.now(), attempts: 0, displayMeta }
        : { command, enqueuedAt: this.now(), attempts: 0 }
      applyProjectedCommand(sim, queued)
      prepared.push(queued)
    }
    this.queue.push(...prepared)
    this.persist()
    this.refreshSnapshot()
    this.wake()
    return true
  }

  updateServerSession(next: Session): void {
    if (this.disposed) return
    if (next.version < this.serverSession.version) return
    this.serverSession = next
    if (!isOpenWorkoutStatus(next.status) && this.queue.length > 0) {
      this.queue = []
      this.persist()
    }
    this.refreshSnapshot()
  }

  wake(): void {
    if (this.disposed) return
    this.clearBackoffTimer()
    if (this.queue.length > 0 && !this.inFlight) {
      void this.drain()
    }
  }

  async drain(): Promise<void> {
    if (this.disposed || this.inFlight || this.queue.length === 0) return
    this.clearBackoffTimer()
    this.inFlight = true
    this.refreshSnapshot()
    let forceSingle = false

    try {
      while (!this.disposed && this.queue.length > 0) {
        if (
          !forceSingle &&
          this.sendCommandBatch &&
          this.queue.length >= 2 &&
          this.queue[0].attempts === 0
        ) {
          const batch: QueuedCommand[] = []
          for (const entry of this.queue) {
            if (batch.length >= MAX_BATCH_SIZE) break
            if (entry.attempts !== 0) break
            if (ID_CREATING_ACTIONS.has(entry.command.action)) break
            if (
              entry.command.setId?.startsWith('local-') ||
              entry.command.exerciseId?.startsWith('local-')
            ) {
              break
            }
            batch.push(entry)
          }
          if (batch.length >= 2) {
            const controller = new AbortController()
            this.activeController = controller
            try {
              const baseVersion = this.serverSession.version
              for (let idx = 0; idx < batch.length; idx += 1) {
                const entry = batch[idx]
                entry.command = { ...entry.command, version: baseVersion + idx }
                entry.attempts = 1
              }
              this.persist()
              const prevStatus = this.serverSession.status
              const confirmed = await this.sendCommandBatch(
                this.workoutId,
                batch.map((entry) => entry.command),
                controller.signal,
              )
              if (this.disposed || controller.signal.aborted) return
              this.serverSession = confirmed
              this.queue.splice(0, batch.length)
              for (const entry of batch) {
                this.rebaseCounts.delete(entry.command.operationId)
              }
              this.persist()
              this.refreshSnapshot()
              for (const entry of batch) {
                this.onSessionConfirm?.(confirmed, entry.command)
              }
              if (confirmed.status !== prevStatus) {
                this.onBackgroundStatusChange?.(confirmed)
              }
              forceSingle = false
              continue
            } catch (error: unknown) {
              if (this.disposed || controller.signal.aborted) return
              if (error instanceof ApiError && error.status === 401) {
                this.onError?.(error)
                break
              }
              if (isPermanentClientError(error)) {
                for (const entry of batch) {
                  entry.attempts = 0
                }
                this.persist()
                forceSingle = true
                continue
              }
              this.scheduleBackoff(batch[0])
              break
            } finally {
              if (this.activeController === controller) {
                this.activeController = null
              }
            }
          }
        }

        const head = this.queue[0]
        if (head.attempts === 0 && head.command.version !== this.serverSession.version) {
          head.command = { ...head.command, version: this.serverSession.version }
        }
        head.attempts += 1
        this.persist()

        const controller = new AbortController()
        this.activeController = controller
        try {
          const prevSession = this.serverSession
          const confirmed = await this.sendCommand(this.workoutId, head.command, controller.signal)
          if (this.disposed || controller.signal.aborted) return
          const remappedIds = collectRemappedIds(prevSession, confirmed, head.command)
          this.serverSession = confirmed
          this.queue.shift()
          this.rebaseCounts.delete(head.command.operationId)
          rewriteQueuedCommandIds(this.queue, remappedIds)
          this.persist()
          this.refreshSnapshot()
          this.onSessionConfirm?.(
            confirmed,
            head.command,
            remappedIds.size > 0 ? remappedIds : undefined,
          )
          if (confirmed.status !== prevSession.status) {
            this.onBackgroundStatusChange?.(confirmed)
          }
          forceSingle = false
        } catch (error: unknown) {
          if (this.disposed || controller.signal.aborted) return

          if (error instanceof ApiError && error.status === 409) {
            if (
              error.code === 'TRAINING_VERSION_CONFLICT' ||
              error.code === 'TRAINING_TIME_INVALID'
            ) {
              const prevStatus = this.serverSession.status
              let latest: Session
              try {
                latest = await this.fetchSession(this.workoutId, controller.signal)
              } catch (syncError: unknown) {
                if (this.disposed || controller.signal.aborted) return
                this.scheduleBackoff(head)
                this.onError?.(syncError)
                break
              }
              if (this.disposed || controller.signal.aborted) return
              this.serverSession = latest
              this.onServerSync?.(latest)
              if (latest.status !== prevStatus) {
                this.onBackgroundStatusChange?.(latest)
              }
              if (!isOpenWorkoutStatus(latest.status)) {
                this.queue = []
                this.persist()
                this.refreshSnapshot()
                this.onConflictNotice?.('finished', latest)
                break
              }
              if (!canApplyCommand(latest, head.command)) {
                this.queue.shift()
                this.rebaseCounts.delete(head.command.operationId)
                this.queue = pruneUnapplicableQueue(latest, this.queue)
                this.persist()
                this.refreshSnapshot()
                this.onConflictNotice?.('rebased', latest)
                continue
              }
              const rebaseCount = this.rebaseCounts.get(head.command.operationId) ?? 0
              const prevHeadOccurredAt = head.command.occurredAt
              const versionChanged = head.command.version !== latest.version
              rebaseQueueTimestamps(this.queue, latest)
              const headTimeChanged = head.command.occurredAt !== prevHeadOccurredAt
              const canRebaseTime =
                error.code !== 'TRAINING_TIME_INVALID' || versionChanged || headTimeChanged
              if (canRebaseTime && rebaseCount < MAX_REBASE_ATTEMPTS) {
                this.rebaseCounts.set(head.command.operationId, rebaseCount + 1)
                head.command = { ...head.command, version: latest.version }
                head.attempts = 0
                this.persist()
                this.refreshSnapshot()
                if (error.code === 'TRAINING_VERSION_CONFLICT') {
                  this.onConflictNotice?.('rebased', latest)
                }
                continue
              }
              this.queue.shift()
              this.rebaseCounts.delete(head.command.operationId)
              this.queue = pruneUnapplicableQueue(latest, this.queue)
              this.persist()
              this.refreshSnapshot()
              this.onError?.(error, head.command)
              continue
            }

            if (error.code === 'TRAINING_FINISHED') {
              const prevStatus = this.serverSession.status
              try {
                const latest = await this.fetchSession(this.workoutId, controller.signal)
                if (this.disposed || controller.signal.aborted) return
                this.serverSession = latest
                this.onServerSync?.(latest)
                if (latest.status !== prevStatus) {
                  this.onBackgroundStatusChange?.(latest)
                }
                this.queue = []
                this.persist()
                this.refreshSnapshot()
                this.onConflictNotice?.('finished', latest)
              } catch (syncError: unknown) {
                if (this.disposed || controller.signal.aborted) return
                this.onError?.(syncError)
              }
              break
            }
          }

          if (isPermanentClientError(error)) {
            this.queue.shift()
            this.rebaseCounts.delete(head.command.operationId)
            const prevStatus = this.serverSession.status
            try {
              const latest = await this.fetchSession(this.workoutId, controller.signal)
              if (this.disposed || controller.signal.aborted) return
              this.serverSession = latest
              this.queue = pruneUnapplicableQueue(latest, this.queue)
              this.onServerSync?.(latest)
              if (latest.status !== prevStatus) {
                this.onBackgroundStatusChange?.(latest)
              }
            } catch {
              // 刷新失败时基于现有 serverSession 裁剪所有不可执行的后续依赖，避免级联报错。
              this.queue = pruneUnapplicableQueue(this.serverSession, this.queue)
            }
            this.persist()
            this.refreshSnapshot()
            this.onError?.(error, head.command)
            continue
          }

          if (error instanceof ApiError && error.status === 401) {
            this.onError?.(error)
            break
          }

          // 网络异常、5xx 或 403 CSRF_INVALID：保持队头命令版本与载荷不变，按指数退避自动重试以保证后端幂等重放。
          this.scheduleBackoff(head)
          break
        } finally {
          if (this.activeController === controller) {
            this.activeController = null
          }
        }
      }
    } finally {
      this.inFlight = false
      this.refreshSnapshot()
    }
  }

  private scheduleBackoff(head: QueuedCommand): void {
    this.persist()
    const delay =
      WORKOUT_QUEUE_BACKOFF_MS[
        Math.min(Math.max(1, head.attempts) - 1, WORKOUT_QUEUE_BACKOFF_MS.length - 1)
      ]
    this.backoffMs = delay
    this.backoffTimer = this.setTimer(() => {
      this.backoffTimer = null
      this.backoffMs = null
      void this.drain()
    }, delay)
    this.refreshSnapshot()
  }

  dispose(): void {
    this.disposed = true
    this.clearBackoffTimer()
    this.activeController?.abort()
    this.activeController = null
    this.listeners.clear()
  }

  private clearBackoffTimer(): void {
    if (this.backoffTimer !== null) {
      this.clearTimer(this.backoffTimer)
      this.backoffTimer = null
    }
    this.backoffMs = null
  }

  private persist(): void {
    writePersistedQueue(this.storage, this.storageKey, this.queue)
  }

  private createSnapshot(): WorkoutQueueSnapshot {
    return {
      serverSession: this.serverSession,
      projectedSession: this.projectedSession,
      queue: [...this.queue],
      inFlight: this.inFlight,
      backoffMs: this.backoffMs,
    }
  }

  private refreshSnapshot(): void {
    this.projectedSession = projectSession(this.serverSession, this.queue)
    this.snapshot = this.createSnapshot()
    for (const listener of this.listeners) {
      listener()
    }
  }
}

const activeQueues = new Map<string, WorkoutCommandQueue>()
const attachedWorkouts = new Set<string>()
const detachedCleanups = new Map<string, () => void>()
let authCleanupAttached = false

export function disposeAllWorkoutQueues(): void {
  for (const cleanup of detachedCleanups.values()) {
    cleanup()
  }
  detachedCleanups.clear()
  attachedWorkouts.clear()
  for (const queue of activeQueues.values()) {
    queue.dispose()
  }
  activeQueues.clear()
}

function ensureAuthCleanupListener(): void {
  if (authCleanupAttached) return
  authCleanupAttached = true
  subscribeAuth(() => {
    if (getAuthState().status === 'anonymous') {
      disposeAllWorkoutQueues()
    }
  })
}

export function acquireWorkoutQueue(options: WorkoutCommandQueueOptions): WorkoutCommandQueue {
  ensureAuthCleanupListener()
  const existing = activeQueues.get(options.workoutId)
  if (existing) {
    detachedCleanups.get(options.workoutId)?.()
    detachedCleanups.delete(options.workoutId)
    attachedWorkouts.add(options.workoutId)
    existing.setHandlers({
      onSessionConfirm: options.onSessionConfirm,
      onServerSync: options.onServerSync,
      onConflictNotice: options.onConflictNotice,
      onError: options.onError,
      onBackgroundStatusChange: options.onBackgroundStatusChange,
    })
    existing.updateServerSession(options.initialSession)
    return existing
  }
  const queue = new WorkoutCommandQueue(options)
  activeQueues.set(options.workoutId, queue)
  attachedWorkouts.add(options.workoutId)
  return queue
}

export function releaseWorkoutQueue(workoutId: string, queue: WorkoutCommandQueue): void {
  if (activeQueues.get(workoutId) !== queue) return
  attachedWorkouts.delete(workoutId)
  const bgHandler = queue.getBackgroundStatusHandler()
  queue.setHandlers({ onBackgroundStatusChange: bgHandler })

  const finalizeIfIdle = () => {
    if (attachedWorkouts.has(workoutId) || activeQueues.get(workoutId) !== queue) return false
    if (!queue.isIdle()) return false
    detachedCleanups.get(workoutId)?.()
    detachedCleanups.delete(workoutId)
    queue.dispose()
    activeQueues.delete(workoutId)
    return true
  }

  if (finalizeIfIdle()) return

  const unsubscribe = queue.subscribe(() => {
    finalizeIfIdle()
  })
  const wake = () => queue.wake()
  const onVisibility = () => {
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      queue.wake()
    }
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', wake)
  }
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility)
  }
  detachedCleanups.set(workoutId, () => {
    unsubscribe()
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', wake)
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibility)
    }
  })
}
