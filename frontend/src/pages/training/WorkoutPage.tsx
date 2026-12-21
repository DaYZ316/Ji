import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react'
import { flushSync } from 'react-dom'
import { useLocation, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { formatDate } from '@/shared/i18n/format'
import { describeError, requestJson } from '@/shared/api/client'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { DatePicker } from '@/shared/ui/DatePicker'
import { ImageViewer } from '@/shared/ui/ImageViewer'
import { DisclosureLabel } from '@/shared/ui/DisclosureLabel'
import disclosureStyles from '@/shared/ui/DisclosureLabel.module.css'
import { AddIcon } from '@/shared/ui/AddIcon'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import type { ContextExercise } from '@/shared/ui/glossary/exerciseMatcher'
import { ExerciseTerm } from '@/shared/ui/glossary/ExerciseTerm'
import { GlossaryTerm } from '@/shared/ui/glossary/GlossaryTerm'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { ExercisePicker } from '@/shared/exercises/ExercisePicker'
import type { ExerciseChoice, RecordType } from '@/shared/exercises/catalog'
import { useToast } from '@/shared/ui/toast/toastContext'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import {
  cancelRestNotification,
  handlesRestAudioNatively,
  hasNativeRestBridge,
  isNativeRestAlertActive,
  requestRestNotificationPermission,
  scheduleRestNotification,
  setNativeWorkoutForeground,
} from '@/shared/training/restNotification'
import {
  isTrainingAudioSupported,
  playTrainingCue,
  previewTrainingVibration,
  startRestEndAlert,
  stopRestEndAlert,
  syncNativeRestAlertActive,
  unlockTrainingAudio,
  useActiveRestAlert,
  useTrainingAudioUnlock,
} from '@/shared/training/soundEngine'
import {
  updateTrainingSoundPreferences,
  useTrainingSoundPreferences,
} from '@/shared/training/soundPreferences'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { MuscleDistributionChart } from '@/shared/training/MuscleDistributionChart'
import {
  announceWorkoutReportUpdated,
  type WorkoutAiReport,
  type WorkoutAiReportStatus,
} from '@/shared/training/workoutAiReport'
import { useTrainingResource } from './useTrainingResource'
import { useWorkoutAiReport } from './useWorkoutAiReport'
import { WorkoutAiReportCard } from './WorkoutAiReportCard'
import { usePageExitWarning } from './usePageExitWarning'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { usePresence } from '@/shared/ui/reveal/usePresence'
import {
  type Command,
  correctWorkoutRecord,
  defaultTarget,
  emptyValues,
  fetchSetAdjustment,
  fetchWorkoutExerciseSubstitutes,
  fetchWorkoutSubstitutes,
  fetchWorkoutSummary,
  type PreviousSet,
  type Session,
  type SetAdjustmentSuggestion,
  type SetCorrectionInput,
  type SetType,
  stamp,
  type Target,
  type Values,
  type WorkoutItem,
  workoutPath,
  type WorkoutReport,
  type WorkoutSet,
  type WorkoutSubstituteOption,
} from './api'
import { toOptimisticSnapshot } from './substitutePool'
import { WorkoutSubstitutePanel } from './WorkoutSubstitutePanel'
import {
  acquireWorkoutQueue,
  type ExerciseDisplayMeta,
  isOpenWorkoutStatus,
  loadPersistedQueue,
  projectSession,
  releaseWorkoutQueue,
  type WorkoutCommandQueue,
  type WorkoutQueueSnapshot,
} from './workoutCommandQueue'
import { activeSeconds, shortTimerLabel, timerLabel } from './timing'
import { exerciseLines, exerciseName } from './exerciseName'
import { ExerciseGuideButton, ExerciseGuideOverlay } from './ExerciseGuide'
import { historyLocation, historyReturnTo, localDay } from './historyCalendar'
import { countTutorialParts } from './planReadingModel'
import { WorkoutActions, type WorkoutAction } from './WorkoutActions'
import { WorkoutDateDialog } from './WorkoutDateDialog'
import { PauseHistoryList } from './PauseHistoryList'
import { RestHistoryChart } from './RestHistoryChart'
import { valueFieldLimits, valueFields, type ValueField } from './values'
import { WorkoutNumberSheet } from './WorkoutNumberSheet'
import { NumberField } from '@/shared/ui/NumberField'
import { BackLink } from '@/shared/ui/BackLink'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { TextButton, TextButtonLink } from '@/shared/ui/TextButton'
import styles from './WorkoutPage.module.css'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { JioIcon } from '@/shared/jio/JioIcon'
import { useJio } from '@/shared/jio/context'
import { AiEditButton } from '@/shared/jio/aiEdit/AiEditButton'
import { useAiEdit } from '@/shared/jio/aiEdit/context'
import { EditActionMenu } from '@/shared/jio/aiEdit/EditActionMenu'
import { useCurrentWorkout } from '@/shared/training/currentWorkout'

const nowMs = () => Date.now()
const SET_TYPE_CYCLE: readonly SetType[] = ['NORMAL', 'WARMUP', 'DROP', 'FAILURE']
const RPE_OPTIONS = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10] as const

type SetCorrectionDraft = {
  values: Values
  setType: SetType
  rpe: number | null
}

type RecordCorrectionDraft = {
  date: string
  notes: string
  sets: Record<string, SetCorrectionDraft>
}

function buildCorrectionDraft(source: Session): RecordCorrectionDraft {
  const sets: Record<string, SetCorrectionDraft> = {}
  for (const exercise of source.exercises) {
    for (const item of exercise.sets) {
      if (item.status === 'COMPLETED') {
        sets[item.id] = {
          values: { ...item.actual },
          setType: item.setType ?? 'NORMAL',
          rpe: item.rpe ?? null,
        }
      }
    }
  }
  return {
    date: localDay(new Date(source.startedAt)),
    notes: source.notes ?? '',
    sets,
  }
}

const PHASE_CHANGING_ACTIONS = new Set<Command['action']>([
  'START_SET',
  'COMPLETE_SET',
  'SKIP_SET',
  'SKIP_EXERCISE',
  'PAUSE',
  'RESUME',
  'FINISH',
  'END_EARLY',
  'ABANDON',
])

function pruneChangedServerDrafts(
  previous: Session | undefined,
  next: Session,
  drafts: Record<string, Values>,
): Record<string, Values> {
  const keys = Object.keys(drafts)
  if (keys.length === 0) return drafts
  const prevTargets = new Map<string, Values>()
  if (previous) {
    for (const exercise of previous.exercises) {
      for (const set of exercise.sets) {
        prevTargets.set(set.id, set.target)
      }
    }
  }
  const nextTargets = new Map<string, Values>()
  for (const exercise of next.exercises) {
    for (const set of exercise.sets) {
      nextTargets.set(set.id, set.target)
    }
  }
  let changed = false
  const result = { ...drafts }
  for (const setId of keys) {
    const nextTarget = nextTargets.get(setId)
    const prevTarget = prevTargets.get(setId)
    if (
      !nextTarget ||
      (prevTarget &&
        (prevTarget.reps !== nextTarget.reps ||
          prevTarget.weight !== nextTarget.weight ||
          prevTarget.durationSeconds !== nextTarget.durationSeconds ||
          prevTarget.distanceMeters !== nextTarget.distanceMeters))
    ) {
      delete result[setId]
      changed = true
    }
  }
  return changed ? result : drafts
}

function latestSessionTimestamp(session: Session): number {
  const rawTimes: (string | null | undefined)[] = [
    session.serverNow,
    session.startedAt,
    session.endedAt,
  ]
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

function formatSetCompactSummary(
  recordType: RecordType,
  values: Values,
  units: { reps: string; weight: string; durationSeconds: string; distanceMeters: string },
): string {
  switch (recordType) {
    case 'WEIGHT_REPS':
    case 'ASSISTED_REPS': {
      if (values.weight !== null && values.reps !== null) {
        return `${values.weight}${units.weight} × ${values.reps}`
      }
      if (values.weight !== null) return `${values.weight}${units.weight}`
      if (values.reps !== null) return `${values.reps}${units.reps}`
      return ''
    }
    case 'BODYWEIGHT_REPS':
      return values.reps !== null ? `${values.reps}${units.reps}` : ''
    case 'DURATION':
      return values.durationSeconds !== null
        ? `${values.durationSeconds}${units.durationSeconds}`
        : ''
    case 'WEIGHT_DURATION': {
      if (values.weight !== null && values.durationSeconds !== null) {
        return `${values.weight}${units.weight} × ${values.durationSeconds}${units.durationSeconds}`
      }
      if (values.weight !== null) return `${values.weight}${units.weight}`
      if (values.durationSeconds !== null) {
        return `${values.durationSeconds}${units.durationSeconds}`
      }
      return ''
    }
    case 'DISTANCE_DURATION': {
      if (values.distanceMeters !== null && values.durationSeconds !== null) {
        return `${values.distanceMeters}${units.distanceMeters} × ${values.durationSeconds}${units.durationSeconds}`
      }
      if (values.distanceMeters !== null) {
        return `${values.distanceMeters}${units.distanceMeters}`
      }
      if (values.durationSeconds !== null) {
        return `${values.durationSeconds}${units.durationSeconds}`
      }
      return ''
    }
  }
}

function nextAddedSetTarget(exercise: WorkoutItem, drafts: Record<string, Values>): Target {
  const last = exercise.sets.at(-1)
  if (!last) return defaultTarget()
  const draft = drafts[last.id]
  const hasActual = Object.values(last.actual).some((item) => item !== null)
  const source = draft ?? (hasActual ? last.actual : last.target)
  return {
    values: { ...source },
    restSeconds: last.restSeconds !== exercise.restSeconds ? last.restSeconds : null,
    setType: last.setType && last.setType !== 'WARMUP' ? last.setType : 'NORMAL',
  }
}

function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || typeof navigator === 'undefined') return
    const wakeLock = (
      navigator as Navigator & {
        wakeLock?: { request(type: 'screen'): Promise<{ release(): Promise<void> }> }
      }
    ).wakeLock
    if (!wakeLock) return
    let sentinel: { release(): Promise<void> } | null = null
    let disposed = false

    const acquire = async () => {
      if (disposed || document.visibilityState !== 'visible') return
      try {
        sentinel = await wakeLock.request('screen')
        if (disposed) {
          void sentinel.release().catch(() => undefined)
          sentinel = null
        }
      } catch {
        // 权限受限或省电模式时静默降级，不干扰训练流程
      }
    }

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void acquire()
      else if (sentinel) {
        void sentinel.release().catch(() => undefined)
        sentinel = null
      }
    }

    void acquire()
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      disposed = true
      document.removeEventListener('visibilitychange', handleVisibility)
      if (sentinel) {
        void sentinel.release().catch(() => undefined)
        sentinel = null
      }
    }
  }, [active])
}

function formatPreviousHint(
  recordType: RecordType,
  previous: PreviousSet | null | undefined,
  units: { reps: string; weight: string; durationSeconds: string; distanceMeters: string },
): string | undefined {
  if (!previous) return undefined
  const v = previous.values
  switch (recordType) {
    case 'WEIGHT_REPS':
    case 'ASSISTED_REPS': {
      if (v.weight !== null && v.reps !== null) return `${v.weight}${units.weight} × ${v.reps}`
      if (v.weight !== null) return `${v.weight}${units.weight}`
      if (v.reps !== null) return `${v.reps}${units.reps}`
      return undefined
    }
    case 'BODYWEIGHT_REPS':
      return v.reps !== null ? `${v.reps}${units.reps}` : undefined
    case 'DURATION':
      return v.durationSeconds !== null ? `${v.durationSeconds}${units.durationSeconds}` : undefined
    case 'WEIGHT_DURATION': {
      if (v.weight !== null && v.durationSeconds !== null)
        return `${v.weight}${units.weight} × ${v.durationSeconds}${units.durationSeconds}`
      if (v.weight !== null) return `${v.weight}${units.weight}`
      if (v.durationSeconds !== null) return `${v.durationSeconds}${units.durationSeconds}`
      return undefined
    }
    case 'DISTANCE_DURATION': {
      if (v.distanceMeters !== null && v.durationSeconds !== null)
        return `${v.distanceMeters}${units.distanceMeters} × ${v.durationSeconds}${units.durationSeconds}`
      if (v.distanceMeters !== null) return `${v.distanceMeters}${units.distanceMeters}`
      if (v.durationSeconds !== null) return `${v.durationSeconds}${units.durationSeconds}`
      return undefined
    }
  }
}

function applyPreviousValues(
  recordType: RecordType,
  current: Values,
  previous: PreviousSet,
): Values {
  const next = { ...current }
  for (const field of valueFields(recordType)) {
    if (previous.values[field] !== null) next[field] = previous.values[field]
  }
  return next
}

function hasUsablePrevious(
  recordType: RecordType,
  previous: PreviousSet | null | undefined,
): boolean {
  if (!previous) return false
  return valueFields(recordType).some((field) => previous.values[field] !== null)
}

function muscleDisplayName(
  muscle: string,
  t: ReturnType<typeof useTranslation<'training'>>['t'],
): string {
  switch (muscle) {
    case 'CHEST':
      return t(($) => $.muscles.CHEST)
    case 'BACK':
      return t(($) => $.muscles.BACK)
    case 'SHOULDERS':
      return t(($) => $.muscles.SHOULDERS)
    case 'BICEPS':
      return t(($) => $.muscles.BICEPS)
    case 'TRICEPS':
      return t(($) => $.muscles.TRICEPS)
    case 'FOREARMS':
      return t(($) => $.muscles.FOREARMS)
    case 'GLUTES':
      return t(($) => $.muscles.GLUTES)
    case 'QUADRICEPS':
      return t(($) => $.muscles.QUADRICEPS)
    case 'HAMSTRINGS':
      return t(($) => $.muscles.HAMSTRINGS)
    case 'CALVES':
      return t(($) => $.muscles.CALVES)
    case 'CORE':
      return t(($) => $.muscles.CORE)
    case 'ADDUCTORS':
      return t(($) => $.muscles.ADDUCTORS)
    case 'ABDUCTORS':
      return t(($) => $.muscles.ABDUCTORS)
    case 'FULL_BODY':
      return t(($) => $.muscles.FULL_BODY)
    case 'NECK':
      return t(($) => $.muscles.NECK)
    default:
      return muscle
  }
}

function nudgeSetValue(current: Values, field: 'weight' | 'reps', delta: number): Values {
  const limits = valueFieldLimits(field)
  const base = current[field] ?? 0
  const raw = base + delta
  const clamped = Math.max(limits.min, Math.min(limits.max, raw))
  const next = field === 'reps' ? Math.round(clamped) : Math.round(clamped * 1000) / 1000
  return { ...current, [field]: next }
}

function buildAdjustedValues(
  recordType: RecordType,
  base: Values,
  suggestion: SetAdjustmentSuggestion,
): Values {
  const next = { ...base }
  const fields = valueFields(recordType)
  if (fields.includes('weight') && suggestion.suggestedWeight !== null) {
    next.weight = suggestion.suggestedWeight
  }
  if (fields.includes('reps') && suggestion.suggestedReps !== null) {
    next.reps = suggestion.suggestedReps
  }
  return next
}

export function WorkoutPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation('training')
  const resource = useTrainingResource<Session>(workoutPath(id))
  return (
    <Shell wide hideMobileNavigation>
      <LoadingRegion
        pending={!resource.loaded}
        label={t(($) => $.loadingWorkout)}
        fallback={<WorkoutSkeleton />}
      >
        {resource.data && <Workout key={id} initial={resource.data} />}
      </LoadingRegion>
    </Shell>
  )
}

function WorkoutSkeleton() {
  const sessionReveal = useReveal<HTMLElement>(true)
  const lineupReveal = useReveal<HTMLElement>()
  return (
    <div className={styles.workoutSkeleton} aria-hidden="true">
      <PageHeader
        back={
          <span className={styles.headerButtonSkeleton}>
            <Skeleton />
          </span>
        }
        title={
          <span className={styles.workoutTitleSkeleton}>
            <Skeleton />
          </span>
        }
        description={
          <span className={styles.workoutStatusSkeleton}>
            <Skeleton />
          </span>
        }
        actions={
          <span className={styles.headerButtonSkeleton}>
            <Skeleton />
          </span>
        }
      />
      <div className={styles.workspace}>
        <aside ref={sessionReveal} className={styles.telemetryAside}>
          <div className={styles.telemetryCard}>
            <div className={styles.telemetryTop}>
              <div className={styles.phaseStage}>
                <Skeleton />
                <Skeleton />
              </div>
              <div className={styles.focusControls}>
                <Skeleton shape="circle" />
                <Skeleton shape="circle" />
                <Skeleton />
              </div>
            </div>
            <div className={styles.telemetryFocus}>
              <div className={styles.telemetryFocusHeader}>
                <Skeleton />
                <Skeleton />
              </div>
            </div>
            <div className={styles.cadenceBlock}>
              <Skeleton />
              <Skeleton />
            </div>
            <dl className={styles.telemetryStats}>
              {[0, 1].map((reading) => (
                <div key={reading} className={styles.telemetryStat}>
                  <dt>
                    <Skeleton />
                  </dt>
                  <dd>
                    <Skeleton />
                  </dd>
                </div>
              ))}
            </dl>
            <div className={styles.telemetryAction}>
              <Skeleton />
            </div>
          </div>
          <div className={styles.exerciseRail}>
            <div className={styles.railHeader}>
              <Skeleton />
            </div>
            <ol className={styles.railList}>
              {[0, 1, 2].map((item) => (
                <li key={item}>
                  <Skeleton />
                </li>
              ))}
            </ol>
            <div className={styles.railAdd}>
              <Skeleton />
            </div>
          </div>
        </aside>
        <div className={styles.stageMain}>
          <section ref={lineupReveal} className={styles.lineup}>
            <div className={styles.sectionHeading}>
              <div className={styles.sectionHeadingMain}>
                <Skeleton />
                <Skeleton />
              </div>
            </div>
            <ol className={styles.exerciseList}>
              {[0, 1].map((exercise) => (
                <li key={exercise} className={styles.exerciseItem}>
                  <div className={styles.exerciseCard}>
                    <div className={styles.exerciseHeader}>
                      <div className={styles.exerciseToggle}>
                        <span className={styles.exerciseIdentity}>
                          <span className={styles.exerciseThumb}>
                            <Skeleton shape="rectangle" />
                          </span>
                          <span className={styles.exerciseName}>
                            <Skeleton />
                            <Skeleton />
                          </span>
                        </span>
                        <span className={styles.chevron}>
                          <Skeleton shape="circle" />
                        </span>
                      </div>
                    </div>
                    {exercise === 0 && <WorkoutSetSkeleton />}
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      </div>
    </div>
  )
}

function WorkoutSetSkeleton() {
  return (
    <div className={styles.exerciseBody}>
      <div className={styles.setHeader}>
        <Skeleton />
        <div className={styles.logFields}>
          <Skeleton />
          <Skeleton />
        </div>
        <Skeleton />
      </div>
      <ol className={styles.setRows}>
        {[0, 1].map((set) => (
          <li key={set} className={styles.setRow}>
            <Skeleton />
            <div className={styles.logFields}>
              <Skeleton />
              <Skeleton />
            </div>
            <div className={styles.rowActions}>
              <Skeleton shape="circle" />
            </div>
          </li>
        ))}
      </ol>
    </div>
  )
}

function Workout({ initial }: { initial: Session }) {
  const [params, setParams] = useSearchParams()
  const location = useLocation()
  const jio = useJio()
  const aiEdit = useAiEdit()
  const { t: jioText } = useTranslation('jio')
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const toast = useToast()
  const { update: updateCurrentWorkout } = useCurrentWorkout()

  const [snapshot, setSnapshot] = useState<WorkoutQueueSnapshot>(() => {
    const persisted = isOpenWorkoutStatus(initial.status) ? loadPersistedQueue(initial.id) : []
    return {
      serverSession: initial,
      projectedSession: projectSession(initial, persisted),
      queue: persisted,
      inFlight: false,
      backoffMs: null,
    }
  })
  const [syncClock, setSyncClock] = useState(() => ({
    serverNow: initial.serverNow,
    receivedAt: nowMs(),
  }))
  const session = snapshot.projectedSession
  const serverOpen = isOpenWorkoutStatus(snapshot.serverSession.status)
  const finishingPending =
    serverOpen && !isOpenWorkoutStatus(session.status) && snapshot.queue.length > 0
  const open = serverOpen
  const paused = session.status === 'PAUSED'
  const canCorrect =
    !open &&
    snapshot.queue.length === 0 &&
    (session.status === 'COMPLETED' || session.status === 'ENDED_EARLY')
  const [correctionDraft, setCorrectionDraft] = useState<RecordCorrectionDraft | null>(() =>
    canCorrect && params.get('edit') === '1' ? buildCorrectionDraft(session) : null,
  )
  const [correctingSaving, setCorrectingSaving] = useState(false)
  const correcting = canCorrect && correctionDraft !== null
  const correctionDateId = useId()
  const correctionNotesId = useId()
  const [dateDialogOpen, setDateDialogOpen] = useState(false)

  const [now, setNow] = useState(() => nowMs())
  const [offline, setOffline] = useState(() => !navigator.onLine)
  const [conflict, setConflict] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, Values>>({})
  const [notesExpanded, setNotesExpanded] = useState(false)
  const notesButtonRef = useRef<HTMLButtonElement>(null)
  const [numberSheet, setNumberSheet] = useState<{
    exerciseId: string
    setId: string
    field: ValueField
  } | null>(null)
  const notesBodyId = useId()
  const soundPrefs = useTrainingSoundPreferences()
  const sound = soundPrefs.enabled
  const vibration = soundPrefs.vibrationEnabled
  const restAlertActive = useActiveRestAlert()
  const [finishAction, setFinishAction] = useState<'FINISH' | 'END_EARLY' | 'ABANDON'>('FINISH')
  const [finishOpen, setFinishOpen] = useState(false)
  const finishSubmittedRef = useRef(false)
  const [expandedRpeSetId, setExpandedRpeSetId] = useState<string | null>(null)
  const [openGuides, setOpenGuides] = useState<Set<string>>(() => new Set())
  const [jumpExerciseId, setJumpExerciseId] = useState<string | undefined>(undefined)

  // 添加动作原生弹窗与连续加入提示状态
  const [pickerOpen, setPickerOpen] = useState(false)
  const [pickerMounted, setPickerMounted] = useState(false)
  const [pickerAddedCount, setPickerAddedCount] = useState(0)
  const [addedBannerName, setAddedBannerName] = useState('')
  const [addedBannerVisible, setAddedBannerVisible] = useState(false)

  // 示范大图预览弹窗状态
  const [viewerImage, setViewerImage] = useState<{
    src: string
    alt: string
    open: boolean
  }>()

  // 极速平替浮层状态
  const [substituteTargetId, setSubstituteTargetId] = useState<string | null>(null)
  const [substituteOpenSeq, setSubstituteOpenSeq] = useState(0)
  const [substituteState, setSubstituteState] = useState<{
    workoutExerciseId: string
    loading: boolean
    options: WorkoutSubstituteOption[]
    error?: string
  } | null>(null)

  // 内联 AI 组间负荷调整建议状态
  const [adjustmentChip, setAdjustmentChip] = useState<{
    workoutExerciseId: string
    completedSetId: string
    suggestion: SetAdjustmentSuggestion
    remainingCount: number
    baseTarget: Values
  } | null>(null)

  // 课后战报与小迹练后报告状态
  const [reportState, setReportState] = useState<{
    key: string
    report?: WorkoutReport
  }>({ key: '' })
  const [reportPromptOpen, setReportPromptOpen] = useState(false)
  const promptReportOnFinishRef = useRef(false)
  const autoGenerateHandledRef = useRef(false)
  const aiReportRef = useRef<HTMLDivElement>(null)

  const pickerId = useId()
  const pickerDialog = useRef<HTMLDialogElement>(null)
  const pickerBannerTimer = useRef<number | undefined>(undefined)
  const viewerRef = useRef<HTMLDialogElement>(null)
  const focusPanel = useRef<HTMLElement>(null)
  const mobileDockFocusRef = useRef<HTMLElement | null>(null)
  const lineup = useRef<HTMLElement>(null)
  const exerciseRefs = useRef(new Map<string, HTMLLIElement>())
  const mobileRailListRef = useRef<HTMLDivElement>(null)
  const mobileRailRefs = useRef(new Map<string, HTMLButtonElement>())
  const queueRef = useRef<WorkoutCommandQueue | null>(null)
  const initialRef = useRef(initial)
  const pendingSyncRef = useRef(false)
  const synchronizeRef = useRef<(() => void) | null>(null)
  const deferSnapshotSyncRef = useRef(false)
  const lastOccurredRef = useRef<number>(
    (() => {
      const timestamps = [
        latestSessionTimestamp(initial),
        ...snapshot.queue.map((item) => Date.parse(item.command.occurredAt)),
      ].filter(Number.isFinite)
      return timestamps.length > 0 ? Math.max(...timestamps) : nowMs()
    })(),
  )
  const syncClockRef = useRef(syncClock)
  const serverStatusRef = useRef(initial.status)
  const scheduledRestKeyRef = useRef<string | null>(null)
  const checkedAdjustmentKeysRef = useRef(new Set<string>())
  const substituteAbortRef = useRef<AbortController | null>(null)
  const substituteCacheRef = useRef(new Map<string, WorkoutSubstituteOption[]>())
  const substitutePrefetchRef = useRef<{
    key: string
    promise: Promise<void>
    controller: AbortController
  } | null>(null)
  const sessionExercisesRef = useRef(session.exercises)

  const sessionReveal = useReveal<HTMLElement>(true)
  const lineupReveal = useReveal<HTMLElement>()
  const notesReveal = useReveal<HTMLElement>()
  const recordsReveal = useReveal<HTMLDivElement>()
  const noticeReveal = useReveal<HTMLElement>()
  const offlineNotice = usePresence(offline && open)
  const conflictNotice = usePresence(conflict)
  const addedPill = usePresence(addedBannerVisible)

  const setFocusPanel = useCallback(
    (node: HTMLElement | null) => {
      focusPanel.current = node
      const cleanup = sessionReveal(node)
      return () => {
        cleanup?.()
        focusPanel.current = null
      }
    },
    [sessionReveal],
  )
  const setLineup = useCallback(
    (node: HTMLElement | null) => {
      lineup.current = node
      const cleanup = lineupReveal(node)
      return () => {
        cleanup?.()
        lineup.current = null
      }
    },
    [lineupReveal],
  )

  const stepTransition = useRef<ReturnType<Document['startViewTransition']> | null>(null)
  const alerted = useRef(new Set<string>())
  const countdownAlerted = useRef(new Set<string>())

  useTrainingAudioUnlock(open && sound)
  useWakeLock(open && !paused)

  useEffect(() => {
    syncClockRef.current = syncClock
  }, [syncClock])

  const syncServerClock = useCallback((nextSession: Session) => {
    const receivedAt = nowMs()
    const nextClock = { serverNow: nextSession.serverNow, receivedAt }
    syncClockRef.current = nextClock
    setSyncClock(nextClock)
    setNow(receivedAt)
    const latestTs = latestSessionTimestamp(nextSession)
    if (latestTs > lastOccurredRef.current) {
      lastOccurredRef.current = latestTs
    }
  }, [])

  const toastRef = useRef(toast)
  const updateCurrentWorkoutRef = useRef(updateCurrentWorkout)
  useEffect(() => {
    toastRef.current = toast
    updateCurrentWorkoutRef.current = updateCurrentWorkout
  }, [toast, updateCurrentWorkout])

  const all = session.exercises.flatMap((exercise) =>
    exercise.sets.map((set) => ({ exercise, set })),
  )
  const current =
    all.find(({ set }) => set.status === 'RUNNING') ??
    all.find(({ set }) => set.status === 'PENDING')
  const activeExerciseId = open ? current?.exercise.id : undefined
  const previousActiveExerciseRef = useRef<string | undefined>(activeExerciseId)
  const [expansion, setExpansion] = useState<{
    activeId?: string
    overrides: Record<string, boolean>
  }>(() => ({ activeId: activeExerciseId, overrides: {} }))
  if (expansion.activeId !== activeExerciseId) {
    const overrides = { ...expansion.overrides }
    if (activeExerciseId) delete overrides[activeExerciseId]
    setExpansion({ activeId: activeExerciseId, overrides })
  }

  useEffect(() => {
    const prev = previousActiveExerciseRef.current
    previousActiveExerciseRef.current = activeExerciseId
    if (!prev || !activeExerciseId || prev === activeExerciseId) return
    setJumpExerciseId(undefined)
    const frame = window.requestAnimationFrame(() => {
      const target = exerciseRefs.current.get(activeExerciseId)
      if (!target) return
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    })
    return () => window.cancelAnimationFrame(frame)
  }, [activeExerciseId])

  // 初始化本地持久化 WorkoutCommandQueue 并绑定联网/可见性唤醒（卸载时若仍有未落库命令则继续后台排空）
  useEffect(() => {
    const syncWorkoutStatus = (next: Session) => {
      if (next.status !== serverStatusRef.current) {
        serverStatusRef.current = next.status
        updateCurrentWorkoutRef.current(next)
        if (!isOpenWorkoutStatus(next.status)) {
          announceWorkoutReportUpdated()
          window.dispatchEvent(new CustomEvent('ji:workout-updated'))
        }
      }
    }

    const queue = acquireWorkoutQueue({
      workoutId: initial.id,
      initialSession: initialRef.current,
      onSessionConfirm(confirmed, command, remappedIds) {
        syncServerClock(confirmed)
        syncWorkoutStatus(confirmed)
        if (
          (command.setId && ['COMPLETE_SET', 'SKIP_SET', 'REMOVE_SET'].includes(command.action)) ||
          (remappedIds && remappedIds.size > 0)
        ) {
          setDrafts((old) => {
            let changed = false
            const next = { ...old }
            if (remappedIds) {
              for (const [localId, realId] of remappedIds) {
                if (localId in next) {
                  if (!(realId in next)) next[realId] = next[localId]
                  delete next[localId]
                  changed = true
                }
              }
            }
            if (
              command.setId &&
              ['COMPLETE_SET', 'SKIP_SET', 'REMOVE_SET'].includes(command.action) &&
              command.setId in next
            ) {
              delete next[command.setId]
              changed = true
            }
            return changed ? next : old
          })
        }
        if (remappedIds && remappedIds.size > 0) {
          setExpandedRpeSetId((old) => (old ? (remappedIds.get(old) ?? old) : null))
          setExpansion((old) => {
            let changed = false
            const nextOverrides = { ...old.overrides }
            for (const [localId, realId] of remappedIds) {
              if (localId in nextOverrides) {
                if (!(realId in nextOverrides)) nextOverrides[realId] = nextOverrides[localId]
                delete nextOverrides[localId]
                changed = true
              }
            }
            const nextActiveId = old.activeId
              ? (remappedIds.get(old.activeId) ?? old.activeId)
              : undefined
            if (nextActiveId !== old.activeId) changed = true
            return changed ? { activeId: nextActiveId, overrides: nextOverrides } : old
          })
          setAdjustmentChip((old) => {
            if (!old) return null
            const nextExerciseId = remappedIds.get(old.workoutExerciseId) ?? old.workoutExerciseId
            const nextSetId = remappedIds.get(old.completedSetId) ?? old.completedSetId
            if (nextExerciseId === old.workoutExerciseId && nextSetId === old.completedSetId) {
              return old
            }
            return { ...old, workoutExerciseId: nextExerciseId, completedSetId: nextSetId }
          })
        }
      },
      onServerSync(latest) {
        syncServerClock(latest)
        syncWorkoutStatus(latest)
      },
      onBackgroundStatusChange(latest) {
        syncWorkoutStatus(latest)
      },
      onConflictNotice(reason, latest) {
        if (reason === 'rebased') {
          setConflict(true)
          toastRef.current.show({
            id: 'training-conflict',
            tone: 'info',
            title: (
              <LocalizedText ns="training">
                {(translate) => translate(($) => $.queueRebased)}
              </LocalizedText>
            ),
          })
        } else {
          finishSubmittedRef.current = false
          setFinishOpen(false)
          syncWorkoutStatus(latest)
          toastRef.current.show({
            id: 'training-finished',
            tone: 'warning',
            title: (
              <LocalizedText ns="training">
                {(translate) => translate(($) => $.queueFinishedElsewhere)}
              </LocalizedText>
            ),
          })
        }
      },
      onError(error, droppedCommand) {
        if (droppedCommand) {
          const localPrefix = `local-${droppedCommand.operationId}-`
          setDrafts((old) => {
            const keysToDelete = Object.keys(old).filter(
              (key) => key.startsWith(localPrefix) || key === droppedCommand.setId,
            )
            if (keysToDelete.length === 0) return old
            const next = { ...old }
            for (const key of keysToDelete) delete next[key]
            return next
          })
          setAdjustmentChip((old) => {
            if (!old) return null
            const targetExercise = queue
              .getSnapshot()
              .projectedSession.exercises.find((item) => item.id === old.workoutExerciseId)
            if (!targetExercise || !targetExercise.sets.some((set) => set.status === 'PENDING')) {
              return null
            }
            return old
          })
        }
        toastRef.current.showError({
          id: 'training-command',
          error: describeError(error),
          context: 'save',
        })
      },
    })
    queueRef.current = queue
    const syncFinishDialogState = (next: WorkoutQueueSnapshot) => {
      const nextServerOpen = isOpenWorkoutStatus(next.serverSession.status)
      if (!nextServerOpen) {
        finishSubmittedRef.current = false
        setFinishOpen(false)
        return
      }
      if (!finishSubmittedRef.current || next.inFlight) return
      const nextFinishingPending =
        !isOpenWorkoutStatus(next.projectedSession.status) && next.queue.length > 0
      finishSubmittedRef.current = false
      setFinishOpen(false)
      if (nextFinishingPending) {
        toastRef.current.show({
          id: 'training-finish-retrying',
          tone: 'warning',
          title: (
            <LocalizedText ns="training">
              {(translate) => translate(($) => $.finishSyncRetrying)}
            </LocalizedText>
          ),
        })
      }
    }
    const unsubscribe = queue.subscribe(() => {
      if (!deferSnapshotSyncRef.current) {
        const next = queue.getSnapshot()
        setSnapshot(next)
        syncFinishDialogState(next)
      }
    })
    if (queue.getSnapshot().queue.length > 0) {
      queueMicrotask(() => queue.wake())
    }
    const handleOnline = () => queue.wake()
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') queue.wake()
    }
    window.addEventListener('online', handleOnline)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('online', handleOnline)
      document.removeEventListener('visibilitychange', handleVisibility)
      unsubscribe()
      releaseWorkoutQueue(initial.id, queue)
      if (queueRef.current === queue) queueRef.current = null
    }
  }, [initial.id, syncServerClock])

  useEffect(() => {
    const queue = queueRef.current
    if (!queue || queue.getSnapshot().serverSession === initial) return
    let cancelled = false
    queueMicrotask(() => {
      if (cancelled || queueRef.current !== queue) return
      syncServerClock(initial)
      queue.updateServerSession(initial)
    })
    return () => {
      cancelled = true
    }
  }, [initial, syncServerClock])

  const effectiveNow = Date.parse(syncClock.serverNow) + now - syncClock.receivedAt
  const clock = () => {
    const raw =
      Date.parse(syncClockRef.current.serverNow) + nowMs() - syncClockRef.current.receivedAt
    const monotonic = Math.max(raw, lastOccurredRef.current)
    lastOccurredRef.current = monotonic
    return monotonic
  }

  const rest = session.rests.find((item) => !item.endedAt)
  const restSeconds = rest
    ? rest.targetSeconds - activeSeconds(rest.startedAt, effectiveNow, session.pauses)
    : undefined
  const restSet = rest ? all.find(({ set }) => set.status === 'PENDING')?.set : undefined
  const restAfterExercise = rest
    ? all.find(({ set }) => set.id === rest.afterSetId)?.exercise
    : undefined
  const restExerciseLabel = restAfterExercise
    ? exerciseName(restAfterExercise, getLocale())
    : session.name
  const restLabel =
    restSeconds === undefined
      ? ''
      : restSeconds < 0
        ? t(($) => $.nextSetLate, { time: shortTimerLabel(restSeconds) })
        : t(($) => $.nextSetIn, { time: shortTimerLabel(restSeconds) })

  const completed = all.filter(({ set }) => set.status === 'COMPLETED').length
  const settled = all.filter(({ set }) => !['PENDING', 'RUNNING'].includes(set.status)).length
  const skipped = all.filter(({ set }) => set.status === 'SKIPPED').length
  const elapsed = activeSeconds(
    session.startedAt,
    session.endedAt ? Date.parse(session.endedAt) : effectiveNow,
    session.pauses,
  )
  // 0ms 乐观执行：仅在暂停或结束同步中冻结输入，日常网络队列同步期间绝不锁死表单
  const frozen = paused || finishingPending
  const restExpired = restSeconds !== undefined && restSeconds <= 0
  const unsavedInput =
    open &&
    all.some(
      ({ set }) =>
        (set.status === 'PENDING' || set.status === 'RUNNING') && drafts[set.id] !== undefined,
    )
  usePageExitWarning(
    snapshot.queue.length > 0 || unsavedInput || correcting,
    t(($) => $.notSavedWarning),
  )
  const workoutNotes = session.notes.trim()
  const workoutLocale = getLocale()
  const contextExercises = useMemo<ContextExercise[]>(
    () =>
      session.exercises.map((item) => ({
        id: item.exerciseId,
        name: exerciseName(item, workoutLocale),
        snapshot: item.snapshot,
      })),
    [session.exercises, workoutLocale],
  )

  useEffect(() => {
    sessionExercisesRef.current = session.exercises
  }, [session.exercises])

  useEffect(() => {
    if (!open) return
    const key = `${session.id}:${workoutLocale}`
    const controller = new AbortController()
    const promise = fetchWorkoutSubstitutes(session.id, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return
        const byId = new Map(sessionExercisesRef.current.map((item) => [item.id, item]))
        for (const [workoutExerciseId, options] of Object.entries(res.exercises)) {
          const item = byId.get(workoutExerciseId)
          if (!item) continue
          substituteCacheRef.current.set(
            `${session.id}:${workoutExerciseId}:${item.exerciseId}:${workoutLocale}`,
            options,
          )
        }
      })
      .catch(() => {
        // 后台预取静默失败，用户点开时再按单动作接口拉取或重试
      })
      .finally(() => {
        if (substitutePrefetchRef.current?.controller === controller) {
          substitutePrefetchRef.current = null
        }
      })
    substitutePrefetchRef.current = { key, promise, controller }
    return () => {
      controller.abort()
      if (substitutePrefetchRef.current?.controller === controller) {
        substitutePrefetchRef.current = null
      }
    }
  }, [session.id, open, workoutLocale])

  useEffect(() => {
    if (!open) return
    const interval = window.setInterval(() => setNow(nowMs()), 250)
    return () => window.clearInterval(interval)
  }, [open])

  useEffect(() => {
    const online = () => {
      const nextOffline = !navigator.onLine
      setOffline(nextOffline)
      if (!nextOffline) queueRef.current?.wake()
    }
    window.addEventListener('online', online)
    window.addEventListener('offline', online)
    return () => {
      window.removeEventListener('online', online)
      window.removeEventListener('offline', online)
    }
  }, [])

  // 多标签同步、小迹编辑刷新与可见性恢复同步
  useEffect(() => {
    const controller = new AbortController()
    const synchronize = (force = false) => {
      if (!force && document.visibilityState === 'hidden') return
      const queue = queueRef.current
      if (queue && queue.getSnapshot().inFlight) {
        pendingSyncRef.current = true
        return
      }
      requestJson<Session>(workoutPath(initial.id), { signal: controller.signal })
        .then((next) => {
          if (controller.signal.aborted) return
          const previousServerSession = queueRef.current?.getSnapshot().serverSession
          syncServerClock(next)
          queueRef.current?.updateServerSession(next)
          if (force) {
            setDrafts((old) => pruneChangedServerDrafts(previousServerSession, next, old))
          }
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted)
            toast.showError({ id: 'training-sync', error: describeError(error) })
        })
    }
    const onFocusOrVisible = () => {
      if (open) synchronize(false)
    }
    const onWorkoutUpdated = () => {
      synchronize(true)
    }
    synchronizeRef.current = onFocusOrVisible
    window.addEventListener('ji:workout-updated', onWorkoutUpdated)
    if (open) {
      window.addEventListener('focus', onFocusOrVisible)
      document.addEventListener('visibilitychange', onFocusOrVisible)
    }
    return () => {
      controller.abort()
      if (synchronizeRef.current === onFocusOrVisible) synchronizeRef.current = null
      window.removeEventListener('ji:workout-updated', onWorkoutUpdated)
      window.removeEventListener('focus', onFocusOrVisible)
      document.removeEventListener('visibilitychange', onFocusOrVisible)
    }
  }, [initial.id, open, syncServerClock, toast])

  useEffect(() => {
    if (!snapshot.inFlight && pendingSyncRef.current) {
      pendingSyncRef.current = false
      synchronizeRef.current?.()
    }
  }, [snapshot.inFlight])

  // 组件卸载清理（不取消已调度的原生后台休息闹钟，保证切出或退出应用后仍能准时提醒）
  useEffect(
    () => () => {
      window.clearTimeout(pickerBannerTimer.current)
      substituteAbortRef.current?.abort()
      substituteCacheRef.current.clear()
      stopRestEndAlert({ notifyNativeStop: false })
      setNativeWorkoutForeground(false)
      stepTransition.current?.skipTransition()
      stepTransition.current = null
      document.documentElement.removeAttribute('data-workout-step')
    },
    [],
  )

  useEffect(() => {
    const updateForeground = () => {
      setNativeWorkoutForeground(open && document.visibilityState === 'visible')
    }
    updateForeground()
    document.addEventListener('visibilitychange', updateForeground)
    return () => {
      document.removeEventListener('visibilitychange', updateForeground)
      setNativeWorkoutForeground(false)
    }
  }, [open])

  useEffect(() => {
    const syncNativeAlertState = () => {
      if (handlesRestAudioNatively()) {
        syncNativeRestAlertActive(isNativeRestAlertActive())
      }
    }
    const handleNativeDismiss = () => {
      stopRestEndAlert({ notifyNativeStop: false })
    }
    const handleNativeAlertState = (event: Event) => {
      const detail = (event as CustomEvent<{ active?: boolean }>).detail
      syncNativeRestAlertActive(Boolean(detail?.active))
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncNativeAlertState()
      }
    }
    syncNativeAlertState()
    window.addEventListener('ji:dismiss-rest-alert', handleNativeDismiss)
    window.addEventListener('ji:rest-alert-state', handleNativeAlertState)
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      window.removeEventListener('ji:dismiss-rest-alert', handleNativeDismiss)
      window.removeEventListener('ji:rest-alert-state', handleNativeAlertState)
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [])

  useEffect(() => {
    if (!restAlertActive) return
    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (
        event.key === 'Escape' ||
        event.key === 'AudioVolumeUp' ||
        event.key === 'AudioVolumeDown'
      ) {
        stopRestEndAlert()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [restAlertActive])

  useEffect(() => {
    substituteCacheRef.current.clear()
  }, [session.id])

  // 原生桥接 & Web Notification 组间休息提醒调度
  useEffect(() => {
    const restAlertEnabled =
      (soundPrefs.restEndEnabled || soundPrefs.countdownEnabled) &&
      (soundPrefs.enabled || soundPrefs.vibrationEnabled)
    if (!open || paused || !rest || rest.targetSeconds <= 0 || !restAlertEnabled) {
      scheduledRestKeyRef.current = null
      cancelRestNotification()
      stopRestEndAlert()
      return
    }
    const restKey = [
      rest.afterSetId,
      rest.startedAt,
      rest.targetSeconds,
      soundPrefs.enabled,
      soundPrefs.preset,
      soundPrefs.volume,
      soundPrefs.vibrationEnabled,
      soundPrefs.restEndEnabled,
      soundPrefs.countdownEnabled,
      soundPrefs.restAlertMode,
      soundPrefs.restAlertDurationSeconds,
    ].join(':')
    if (scheduledRestKeyRef.current === restKey) return
    scheduledRestKeyRef.current = restKey
    const currentEffectiveNow =
      Date.parse(syncClockRef.current.serverNow) + nowMs() - syncClockRef.current.receivedAt
    const remainingSeconds =
      rest.targetSeconds - activeSeconds(rest.startedAt, currentEffectiveNow, session.pauses)
    if (remainingSeconds <= 0) return
    const endAtEpochMs = nowMs() + remainingSeconds * 1000
    scheduleRestNotification(
      endAtEpochMs,
      t(($) => $.restFinishNotificationTitle, { exercise: restExerciseLabel }),
      t(($) => $.restFinishNotificationBody),
      restExerciseLabel,
      {
        alert: {
          soundEnabled: soundPrefs.enabled,
          preset: soundPrefs.preset,
          volume: soundPrefs.volume,
          vibrationEnabled: soundPrefs.vibrationEnabled,
          restEndEnabled: soundPrefs.restEndEnabled,
          countdownEnabled: soundPrefs.countdownEnabled,
          targetSeconds: rest.targetSeconds,
          alertMode: soundPrefs.restAlertMode,
          alertDurationSeconds: soundPrefs.restAlertDurationSeconds,
        },
      },
    )
  }, [open, paused, rest, restExerciseLabel, session.pauses, soundPrefs, t])

  // 最后 3 秒倒数提示音
  useEffect(() => {
    if (
      !open ||
      paused ||
      !rest ||
      restSeconds === undefined ||
      restSeconds <= 0 ||
      restSeconds > 3
    ) {
      return
    }
    const sec = Math.min(3, Math.max(1, Math.ceil(restSeconds)))
    if (rest.targetSeconds < sec) return
    const key = `${rest.afterSetId}:${rest.startedAt}:${sec}`
    if (countdownAlerted.current.has(key)) return
    countdownAlerted.current.add(key)
    if (handlesRestAudioNatively()) {
      return
    }
    const allowWhenHidden = !hasNativeRestBridge()
    if (
      (soundPrefs.enabled || soundPrefs.vibrationEnabled) &&
      soundPrefs.countdownEnabled &&
      (allowWhenHidden || document.visibilityState === 'visible')
    ) {
      playTrainingCue('countdown', soundPrefs, { countdownSecond: sec })
    }
  }, [open, paused, rest, restSeconds, soundPrefs])

  // 到时提示音与页内 Toast（用 afterSetId + startedAt 去重，避免乐观 rest 转正式 UUID 时重复响铃）
  useEffect(() => {
    if (!rest || !restExpired || paused || !open) return
    const restDedupeKey = `${rest.afterSetId}:${rest.startedAt}`
    if (alerted.current.has(restDedupeKey)) return
    alerted.current.add(restDedupeKey)
    toast.show({ id: 'rest:' + restDedupeKey, tone: 'info', title: t(($) => $.restReady) })
    if (handlesRestAudioNatively()) {
      return
    }
    const overtimeSeconds = restSeconds !== undefined ? Math.max(0, -restSeconds) : 0
    const nativeLegacy = hasNativeRestBridge()
    const shouldPlay = nativeLegacy
      ? document.visibilityState === 'visible' && overtimeSeconds <= 3
      : overtimeSeconds <= 5
    if (
      (soundPrefs.enabled || soundPrefs.vibrationEnabled) &&
      soundPrefs.restEndEnabled &&
      shouldPlay
    ) {
      startRestEndAlert(soundPrefs)
    }
  }, [rest, restExpired, restSeconds, paused, open, soundPrefs, t, toast])

  // 确认完成组后监听 serverSession，当组已在服务端落库且满足条件时触发小迹动态组间负荷调整建议
  const fastAiEnabled = jio.fastAiEnabled ?? jio.aiEnabled
  const refreshAiPlan = jio.refreshPlan
  const activeWorkoutEditPending =
    open && fastAiEnabled ? aiEdit.getPendingFor('ACTIVE_WORKOUT', session.id) : undefined

  const openScopedAiEdit = (
    anchorEl: HTMLElement | null,
    scope:
      | { kind: 'exercise'; exerciseLabel: string; exerciseIndex: number }
      | {
          kind: 'set'
          exerciseLabel: string
          setNumber: number
          setStatus: WorkoutSet['status']
        },
  ) => {
    const scopeLabel =
      scope.kind === 'exercise'
        ? scope.exerciseLabel
        : `${scope.exerciseLabel} · ${t(($) => $.set, { number: scope.setNumber })}`
    const instructionPrefix =
      scope.kind === 'exercise'
        ? jioText(($) => $.aiEdit.workoutExerciseScopePrefix, {
            exercise: scope.exerciseLabel,
            index: scope.exerciseIndex,
          })
        : scope.setStatus === 'RUNNING'
          ? jioText(($) => $.aiEdit.workoutRunningSetScopePrefix, {
              exercise: scope.exerciseLabel,
              set: scope.setNumber,
            })
          : jioText(($) => $.aiEdit.workoutSetScopePrefix, {
              exercise: scope.exerciseLabel,
              set: scope.setNumber,
            })
    aiEdit.openForTarget({
      targetType: 'ACTIVE_WORKOUT',
      targetId: session.id,
      targetName: session.name,
      anchorEl,
      scopeLabel,
      instructionPrefix,
    })
  }

  const aiEditMenuAction: WorkoutAction | null =
    open && fastAiEnabled
      ? {
          label: jioText(($) => $.aiEdit.button),
          customKey: 'ai-edit',
          accent: true,
          dividerAfter: true,
          icon: (
            <JioIcon
              state={activeWorkoutEditPending?.status === 'GENERATING' ? 'thinking' : 'idle'}
            />
          ),
          badge: activeWorkoutEditPending ? jioText(($) => $.aiEdit.pendingShort) : undefined,
        }
      : null
  useEffect(() => {
    if (!open || paused || !fastAiEnabled) return
    const server = snapshot.serverSession
    let candidate: {
      exercise: WorkoutItem
      set: WorkoutSet
      remainingCount: number
    } | null = null
    for (const exercise of server.exercises) {
      const pendingInProjected =
        session.exercises
          .find((item) => item.id === exercise.id)
          ?.sets.filter((item) => item.status === 'PENDING').length ?? 0
      if (pendingInProjected === 0) continue
      const serverPendingCount = exercise.sets.filter((item) => item.status === 'PENDING').length
      if (serverPendingCount === 0) continue
      const completedSets = exercise.sets.filter((item) => item.status === 'COMPLETED')
      const lastCompleted = completedSets.at(-1)
      if (!lastCompleted) continue
      const setType = lastCompleted.setType ?? 'NORMAL'
      if (setType === 'WARMUP') continue
      const repsDelta =
        lastCompleted.actual.reps !== null && lastCompleted.target.reps !== null
          ? Math.abs(lastCompleted.actual.reps - lastCompleted.target.reps)
          : 0
      const highRpe =
        lastCompleted.rpe !== null && lastCompleted.rpe !== undefined && lastCompleted.rpe >= 9.5
      const failureSet = setType === 'FAILURE'
      if (repsDelta >= 3 || highRpe || failureSet) {
        candidate = { exercise, set: lastCompleted, remainingCount: pendingInProjected }
      }
    }
    if (!candidate) return
    const checkKey = `${candidate.set.id}:${candidate.set.rpe !== null && candidate.set.rpe !== undefined && candidate.set.rpe >= 9.5 ? 'rpe' : 'base'}`
    if (checkedAdjustmentKeysRef.current.has(checkKey)) return
    checkedAdjustmentKeysRef.current.add(checkKey)

    const targetCandidate = candidate
    const controller = new AbortController()
    void fetchSetAdjustment(
      {
        workoutId: server.id,
        workoutExerciseId: targetCandidate.exercise.id,
        completedSetId: targetCandidate.set.id,
      },
      controller.signal,
    )
      .then((suggestion) => {
        if (controller.signal.aborted) return
        refreshAiPlan?.()
        if (!suggestion.applicable) return
        const firstPending = targetCandidate.exercise.sets.find((s) => s.status === 'PENDING')
        setAdjustmentChip({
          workoutExerciseId: targetCandidate.exercise.id,
          completedSetId: targetCandidate.set.id,
          suggestion,
          remainingCount: targetCandidate.remainingCount,
          baseTarget: firstPending?.target ?? emptyValues(),
        })
      })
      .catch(() => {
        // 动态调节属于增强建议，失败或额度不足时静默降级不打断训练
      })
    return () => controller.abort()
  }, [snapshot.serverSession, session.exercises, open, paused, fastAiEnabled, refreshAiPlan])

  const reportKey =
    !open && snapshot.queue.length === 0
      ? `${snapshot.serverSession.id}:${snapshot.serverSession.version}`
      : ''
  const reportLoading = !!reportKey && reportState.key !== reportKey
  const reportEligible =
    !!reportKey &&
    snapshot.serverSession.status !== 'ABANDONED' &&
    !snapshot.serverSession.quickLogged
  const aiReport = useWorkoutAiReport({
    workoutId: snapshot.serverSession.id,
    cacheKey: reportKey,
    enabled: reportEligible,
  })
  const generateAiReport = aiReport.generate

  // 训练结束后拉取客观战报
  useEffect(() => {
    if (!reportKey) return
    const controller = new AbortController()
    void fetchWorkoutSummary(snapshot.serverSession.id, controller.signal)
      .then((report) => {
        if (!controller.signal.aborted) {
          setReportState({ key: reportKey, report })
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setReportState({ key: reportKey })
          toastRef.current.showError({
            id: 'training-report',
            error: describeError(error),
          })
        }
      })
    return () => controller.abort()
  }, [reportKey, snapshot.serverSession.id])

  // 训练完成或提前结束后弹出一次生成询问；若从待办直达 (?generateReport=1) 则自动发起生成
  useEffect(() => {
    if (
      !reportEligible ||
      reportState.key !== reportKey ||
      !reportState.report ||
      !aiReport.loaded
    ) {
      return
    }
    const hasCompletedSets = reportState.report.completedSets > 0
    if (params.get('generateReport') === '1' && !autoGenerateHandledRef.current) {
      autoGenerateHandledRef.current = true
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev)
          next.delete('generateReport')
          return next
        },
        { replace: true },
      )
      if (hasCompletedSets && aiReport.status === 'NONE' && aiReport.fastAiEnabled) {
        promptReportOnFinishRef.current = false
        queueMicrotask(() => {
          void generateAiReport()
        })
        return
      }
    }
    if (!promptReportOnFinishRef.current) return
    promptReportOnFinishRef.current = false
    if (hasCompletedSets && aiReport.status === 'NONE' && aiReport.fastAiEnabled) {
      queueMicrotask(() => {
        setReportPromptOpen(true)
      })
    }
  }, [
    reportEligible,
    reportKey,
    reportState.key,
    reportState.report,
    aiReport.loaded,
    aiReport.status,
    aiReport.fastAiEnabled,
    params,
    setParams,
    generateAiReport,
  ])

  // 从通知或待办跳转带 #ai-report 时定位到练后报告区块
  useEffect(() => {
    if (!reportEligible || location.hash !== '#ai-report') return
    const target = aiReportRef.current
    if (!target) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' })
  }, [reportEligible, location.hash, reportState.report])

  useEffect(() => {
    const dialog = pickerDialog.current
    if (!pickerOpen || !dialog) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    if (!dialog.open) dialog.showModal()
    const focusFrame = window.requestAnimationFrame(() => {
      dialog.querySelector<HTMLInputElement>('input[type="search"]')?.focus({ preventScroll: true })
    })
    return () => {
      window.cancelAnimationFrame(focusFrame)
      if (dialog.open) dialog.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [pickerOpen])

  useEffect(() => {
    const dialog = viewerRef.current
    if (!viewerImage?.open || !dialog) return
    if (!dialog.open) dialog.showModal()
  }, [viewerImage])

  const highlightedExerciseId =
    open && activeExerciseId
      ? activeExerciseId
      : jumpExerciseId && session.exercises.some((item) => item.id === jumpExerciseId)
        ? jumpExerciseId
        : session.exercises[0]?.id

  useEffect(() => {
    if (!highlightedExerciseId) return
    const pill = mobileRailRefs.current.get(highlightedExerciseId)
    const listNode = mobileRailListRef.current
    if (!pill || !listNode) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const targetLeft = pill.offsetLeft - (listNode.clientWidth - pill.clientWidth) / 2
    listNode.scrollTo({
      left: Math.max(0, targetLeft),
      behavior: reduced ? 'auto' : 'smooth',
    })
  }, [highlightedExerciseId])

  function runWithStepTransition(action: Command['action'], apply: () => void) {
    const phaseChanged = PHASE_CHANGING_ACTIONS.has(action)
    let applied = false
    const runApply = () => {
      applied = true
      flushSync(apply)
      const resolveFocusHeading = () => {
        const desktopHeading =
          focusPanel.current?.querySelector<HTMLElement>('#workout-focus-title')
        return desktopHeading && desktopHeading.offsetParent !== null
          ? desktopHeading
          : (mobileDockFocusRef.current ?? desktopHeading)
      }
      if (phaseChanged && !finishOpen) {
        const heading = resolveFocusHeading()
        const field = lineup.current?.querySelector<HTMLElement>(
          '[data-current] button[aria-haspopup="dialog"]:not(:disabled)',
        )
        const target = action === 'START_SET' || action === 'RESUME' ? (field ?? heading) : heading
        target?.focus({ preventScroll: true })
      }
      if (
        (action === 'REMOVE_SET' || action === 'REMOVE_EXERCISE') &&
        document.activeElement === document.body
      ) {
        const target =
          lineup.current?.querySelector<HTMLElement>(
            '[data-current] button[aria-haspopup="dialog"]:not(:disabled)',
          ) ??
          lineup.current?.querySelector<HTMLElement>('[data-active] [data-exercise-toggle]') ??
          lineup.current?.querySelector<HTMLElement>('[data-exercise-toggle]') ??
          resolveFocusHeading()
        target?.focus({ preventScroll: true })
      }
    }

    stepTransition.current?.skipTransition()
    stepTransition.current = null
    const root = document.documentElement
    if (
      !phaseChanged ||
      finishOpen ||
      !document.startViewTransition ||
      root.hasAttribute('data-theme-transition') ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      root.removeAttribute('data-workout-step')
      runApply()
      return
    }
    root.setAttribute('data-workout-step', '')
    const transition = document.startViewTransition(() => {
      if (stepTransition.current === transition) runApply()
    })
    stepTransition.current = transition
    const cleanup = () => {
      if (stepTransition.current !== transition) return
      stepTransition.current = null
      root.removeAttribute('data-workout-step')
      if (!applied && queueRef.current) {
        setSnapshot(queueRef.current.getSnapshot())
      }
    }
    void transition.ready.catch(() => transition.skipTransition())
    void transition.finished.then(cleanup, cleanup)
  }

  function enqueueCommands(
    commands: Omit<Command, 'version' | 'operationId' | 'occurredAt'>[],
    displayMeta?: ExerciseDisplayMeta,
  ): boolean {
    const queue = queueRef.current
    if (!queue || commands.length === 0) return false
    let nextVersion = queue.getSnapshot().projectedSession.version
    const entries = commands.map((fields, idx) => {
      const cmd: Command = {
        ...stamp(nextVersion, clock()),
        ...fields,
      }
      nextVersion += 1
      return idx === commands.length - 1 && displayMeta
        ? { command: cmd, displayMeta }
        : { command: cmd }
    })
    let accepted: boolean
    deferSnapshotSyncRef.current = true
    try {
      accepted = queue.enqueueBatch(entries)
    } finally {
      deferSnapshotSyncRef.current = false
    }
    if (!accepted) {
      setSnapshot(queue.getSnapshot())
      return false
    }
    const lastAction = commands[commands.length - 1].action
    runWithStepTransition(lastAction, () => {
      setSnapshot(queue.getSnapshot())
      const projected = queue.getSnapshot().projectedSession
      setAdjustmentChip((old) => {
        if (!old) return null
        const targetExercise = projected.exercises.find((item) => item.id === old.workoutExerciseId)
        const pendingCount =
          targetExercise?.sets.filter((set) => set.status === 'PENDING').length ?? 0
        if (pendingCount === 0) return null
        return pendingCount === old.remainingCount ? old : { ...old, remainingCount: pendingCount }
      })
      if (['FINISH', 'END_EARLY', 'ABANDON'].includes(lastAction)) {
        stopRestEndAlert()
        cancelRestNotification()
      }
      if (lastAction === 'START_SET' || lastAction === 'PAUSE') {
        stopRestEndAlert()
        cancelRestNotification()
      }
    })
    return true
  }

  function act(
    fields: Omit<Command, 'version' | 'operationId' | 'occurredAt'>,
    displayMeta?: ExerciseDisplayMeta,
  ): boolean {
    if (fields.action === 'START_SET') {
      void requestRestNotificationPermission()
    }
    return enqueueCommands([fields], displayMeta)
  }

  function complete(set: WorkoutSet) {
    const live = queueRef.current?.getSnapshot().projectedSession ?? session
    if (!isOpenWorkoutStatus(live.status) || live.status === 'PAUSED') return
    const liveSets = live.exercises.flatMap((exercise) => exercise.sets)
    const liveCurrent =
      liveSets.find((item) => item.status === 'RUNNING') ??
      liveSets.find((item) => item.status === 'PENDING')
    if (!liveCurrent || liveCurrent.id !== set.id) return
    void requestRestNotificationPermission()
    const values = drafts[liveCurrent.id] ?? liveCurrent.target
    const commands: Omit<Command, 'version' | 'operationId' | 'occurredAt'>[] = []
    if (liveCurrent.status === 'PENDING') {
      commands.push({ action: 'START_SET', setId: liveCurrent.id })
    }
    commands.push({
      action: 'COMPLETE_SET',
      setId: liveCurrent.id,
      values,
      setType: liveCurrent.setType,
      rpe: liveCurrent.rpe ?? undefined,
    })
    if (!enqueueCommands(commands)) return
    setDrafts((old) => ({ ...old, [liveCurrent.id]: values }))
    setAdjustmentChip(null)
    if ((soundPrefs.enabled || soundPrefs.vibrationEnabled) && soundPrefs.setCompleteEnabled) {
      playTrainingCue('setComplete', soundPrefs)
    }
  }

  function finish(action: 'FINISH' | 'END_EARLY' | 'ABANDON') {
    setFinishAction(action)
    setFinishOpen(true)
  }

  function addExercise(choice: ExerciseChoice) {
    act(
      {
        action: 'ADD_EXERCISE',
        exercise: {
          exerciseId: choice.id,
          recordType: choice.recordType,
          restSeconds: 90,
          notes: '',
          sets: Array.from({ length: 3 }, defaultTarget),
        },
      },
      { name: choice.name, snapshot: choice },
    )
  }

  function openPicker() {
    if (!open || frozen || session.exercises.length >= 50) return
    setPickerAddedCount(0)
    setAddedBannerVisible(false)
    setPickerMounted(true)
    setPickerOpen(true)
  }

  function closePicker() {
    const addedCount = pickerAddedCount
    setPickerOpen(false)
    setAddedBannerVisible(false)
    if (addedCount === 0) return
    window.requestAnimationFrame(() => {
      window.requestAnimationFrame(() => {
        const last = queueRef.current?.getSnapshot().projectedSession.exercises.at(-1)
        if (!last) return
        setExpansion((old) => ({
          ...old,
          overrides: { ...old.overrides, [last.id]: true },
        }))
        const target = exerciseRefs.current.get(last.id)
        if (!target) return
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
        target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' })
      })
    })
  }

  function handlePickerAdd(choice: ExerciseChoice) {
    if (!open || frozen || session.exercises.length >= 50) return
    addExercise(choice)
    setPickerAddedCount((count) => count + 1)
    setAddedBannerName(exerciseName({ name: choice.name, snapshot: choice }, getLocale()))
    setAddedBannerVisible(true)
    window.clearTimeout(pickerBannerTimer.current)
    pickerBannerTimer.current = window.setTimeout(() => {
      pickerBannerTimer.current = undefined
      setAddedBannerVisible(false)
    }, 2400)
  }

  function jumpToExercise(exerciseId: string) {
    setJumpExerciseId(exerciseId)
    if (open) {
      setExpansion((old) => ({
        ...old,
        overrides: { ...old.overrides, [exerciseId]: true },
      }))
    }
    window.requestAnimationFrame(() => {
      const target = exerciseRefs.current.get(exerciseId)
      if (!target) return
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' })
    })
  }

  function openImage(src: string, alt: string) {
    setViewerImage({ src, alt, open: true })
  }

  function setValue(setId: string, values: Values) {
    setDrafts((old) => ({ ...old, [setId]: values }))
  }

  function loadExerciseSubstitutes(exercise: WorkoutItem, options?: { force?: boolean }) {
    if (exercise.id.startsWith('local-')) return
    const cacheKey = `${session.id}:${exercise.id}:${exercise.exerciseId}:${workoutLocale}`
    if (!options?.force) {
      const cached = substituteCacheRef.current.get(cacheKey)
      if (cached !== undefined) {
        substituteAbortRef.current?.abort()
        setSubstituteTargetId(exercise.id)
        setSubstituteState({
          workoutExerciseId: exercise.id,
          loading: false,
          options: cached,
        })
        return
      }
    }
    substituteAbortRef.current?.abort()
    const controller = new AbortController()
    substituteAbortRef.current = controller
    setSubstituteTargetId(exercise.id)
    setSubstituteState({ workoutExerciseId: exercise.id, loading: true, options: [] })

    const prefetch = substitutePrefetchRef.current
    const prefetchKey = `${session.id}:${workoutLocale}`
    const waitPrefetch =
      !options?.force && prefetch && prefetch.key === prefetchKey
        ? prefetch.promise
        : Promise.resolve()

    void waitPrefetch
      .then(() => {
        if (controller.signal.aborted) return null
        if (!options?.force) {
          const prefetched = substituteCacheRef.current.get(cacheKey)
          if (prefetched !== undefined) {
            return prefetched
          }
        }
        return fetchWorkoutExerciseSubstitutes(session.id, exercise.id, controller.signal).then(
          (res) => {
            if (controller.signal.aborted) return null
            substituteCacheRef.current.set(cacheKey, res.options)
            return res.options
          },
        )
      })
      .then((nextOptions) => {
        if (controller.signal.aborted || nextOptions === null) return
        setSubstituteState({
          workoutExerciseId: exercise.id,
          loading: false,
          options: nextOptions,
        })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        const desc = describeError(error)
        const errorText =
          desc.kind === 'server' ? desc.message : t(($) => $.inlineAi.substituteEmpty)
        setSubstituteState({
          workoutExerciseId: exercise.id,
          loading: false,
          options: [],
          error: errorText,
        })
      })
  }

  function toggleSubstitutePopover(exercise: WorkoutItem) {
    if (substituteTargetId === exercise.id) {
      substituteAbortRef.current?.abort()
      setSubstituteTargetId(null)
      return
    }
    setSubstituteOpenSeq((n) => n + 1)
    setExpansion((old) => ({
      ...old,
      overrides: { ...old.overrides, [exercise.id]: true },
    }))
    loadExerciseSubstitutes(exercise)
    window.requestAnimationFrame(() => {
      const target = exerciseRefs.current.get(exercise.id)
      if (!target) return
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      target.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' })
    })
  }

  function applySubstitute(exercise: WorkoutItem, option: WorkoutSubstituteOption) {
    const pendingOrRunningCount = exercise.sets.filter(
      (s) => s.status === 'PENDING' || s.status === 'RUNNING',
    ).length
    const setCount = Math.max(1, Math.min(30, pendingOrRunningCount || exercise.sets.length))
    const targetValues = emptyValues()
    const fields = valueFields(option.recordType)
    if (fields.includes('weight') && option.suggestedWeight !== null) {
      targetValues.weight = option.suggestedWeight
    }
    if (fields.includes('reps') && option.suggestedReps !== null) {
      targetValues.reps = option.suggestedReps
    }
    substituteCacheRef.current.delete(
      `${session.id}:${exercise.id}:${exercise.exerciseId}:${workoutLocale}`,
    )
    setSubstituteTargetId(null)
    setAdjustmentChip((old) => (old?.workoutExerciseId === exercise.id ? null : old))
    act(
      {
        action: 'REPLACE_EXERCISE',
        exerciseId: exercise.id,
        exercise: {
          exerciseId: option.exerciseId,
          recordType: option.recordType,
          restSeconds: exercise.restSeconds,
          notes: '',
          sets: Array.from({ length: setCount }, () => ({
            values: { ...targetValues },
            restSeconds: null,
          })),
        },
      },
      { name: option.name, snapshot: toOptimisticSnapshot(option) },
    )
  }

  function applyAdjustmentChip() {
    if (!adjustmentChip) return
    const targetExercise = session.exercises.find(
      (item) => item.id === adjustmentChip.workoutExerciseId,
    )
    if (!targetExercise) {
      setAdjustmentChip(null)
      return
    }
    const nextValues = buildAdjustedValues(
      targetExercise.recordType,
      adjustmentChip.baseTarget,
      adjustmentChip.suggestion,
    )
    act({
      action: 'ADJUST_REMAINING_SETS',
      exerciseId: targetExercise.id,
      target: {
        values: nextValues,
        restSeconds: adjustmentChip.suggestion.suggestedRestSeconds,
      },
    })
    setAdjustmentChip(null)
    toast.show({
      id: 'training-ai-adjusted',
      tone: 'success',
      title: (
        <LocalizedText ns="training">
          {(translate) => translate(($) => $.inlineAi.adjustmentApplied)}
        </LocalizedText>
      ),
    })
  }

  async function toggleSound(enabled: boolean) {
    if (enabled) {
      if (!isTrainingAudioSupported()) {
        toast.show({
          id: 'workout-sound-unavailable',
          tone: 'info',
          title: t(($) => $.soundUnavailable),
        })
      } else {
        const ready = await unlockTrainingAudio()
        if (!ready) {
          toast.show({
            id: 'workout-sound-unavailable',
            tone: 'info',
            title: t(($) => $.soundUnavailable),
          })
        }
      }
    }
    try {
      await updateTrainingSoundPreferences({ enabled })
    } catch (failure) {
      toast.showError({ id: 'workout-sound', error: describeError(failure) })
    }
  }

  async function toggleVibration(enabled: boolean) {
    if (enabled) {
      previewTrainingVibration()
    }
    try {
      await updateTrainingSoundPreferences({ vibrationEnabled: enabled })
    } catch (failure) {
      toast.showError({ id: 'workout-vibration', error: describeError(failure) })
    }
  }

  const phaseLabel = !open
    ? t(($) => $.statuses[session.status])
    : finishingPending
      ? t(($) => $.finishing)
      : paused
        ? t(($) => $.paused)
        : rest
          ? restExpired
            ? t(($) => $.overtime)
            : t(($) => $.resting)
          : current?.set.status === 'RUNNING'
            ? t(($) => $.working)
            : t(($) => $.readySet)
  const finishLabel =
    finishAction === 'FINISH'
      ? t(($) => $.finish)
      : finishAction === 'END_EARLY'
        ? t(($) => $.endEarly)
        : t(($) => $.abandon)
  const timer = !open
    ? elapsed
    : current?.set.status === 'RUNNING' && current.set.startedAt
      ? activeSeconds(current.set.startedAt, effectiveNow, session.pauses)
      : elapsed

  const currentDisplayExercise = current?.exercise
  const progressRatio = all.length > 0 ? settled / all.length : 0
  const primaryActionKind = !open
    ? undefined
    : finishingPending
      ? ('finish' as const)
      : paused
        ? ('resume' as const)
        : current?.set.status === 'PENDING'
          ? ('start' as const)
          : current?.set.status === 'RUNNING'
            ? ('complete' as const)
            : ('finish' as const)
  const primaryActionLabel =
    primaryActionKind === 'resume'
      ? t(($) => $.resume)
      : primaryActionKind === 'start'
        ? rest
          ? t(($) => $.nextSet)
          : t(($) => $.startSet)
        : primaryActionKind === 'complete'
          ? t(($) => $.completeSet)
          : primaryActionKind === 'finish'
            ? finishingPending
              ? snapshot.inFlight
                ? t(($) => $.finishing)
                : t(($) => $.retryFinish)
              : t(($) => $.finish)
            : ''
  function handlePrimaryAction() {
    if (finishingPending) {
      queueRef.current?.wake()
      return
    }
    const live = queueRef.current?.getSnapshot().projectedSession ?? session
    if (!isOpenWorkoutStatus(live.status)) return
    if (live.status === 'PAUSED') {
      act({ action: 'RESUME' })
      return
    }
    const liveSets = live.exercises.flatMap((exercise) => exercise.sets)
    const liveCurrent =
      liveSets.find((item) => item.status === 'RUNNING') ??
      liveSets.find((item) => item.status === 'PENDING')
    if (!liveCurrent) {
      finish('FINISH')
    } else if (liveCurrent.status === 'PENDING') {
      act({ action: 'START_SET', setId: liveCurrent.id })
    } else if (liveCurrent.status === 'RUNNING') {
      complete(liveCurrent)
    }
  }

  const adjustmentTargetPreview = (() => {
    if (!adjustmentChip) return ''
    const parts: string[] = []
    if (adjustmentChip.suggestion.suggestedWeight !== null) {
      parts.push(`${adjustmentChip.suggestion.suggestedWeight}${t(($) => $.kg)}`)
    }
    if (adjustmentChip.suggestion.suggestedReps !== null) {
      parts.push(`${adjustmentChip.suggestion.suggestedReps}${t(($) => $.times)}`)
    }
    if (parts.length === 0 && adjustmentChip.suggestion.suggestedRestSeconds !== null) {
      parts.push(
        t(($) => $.inlineAi.adjustmentRest, {
          seconds: adjustmentChip.suggestion.suggestedRestSeconds,
        }),
      )
    }
    return parts.join(' × ')
  })()

  const currentUnits = {
    reps: t(($) => $.times),
    weight: t(($) => $.kg),
    durationSeconds: t(($) => $.seconds),
    distanceMeters: t(($) => $.meters),
  }
  const currentDockSummary =
    current && currentDisplayExercise
      ? formatSetCompactSummary(
          currentDisplayExercise.recordType,
          drafts[current.set.id] ?? current.set.target,
          currentUnits,
        )
      : ''
  const isRestingDock = !!rest && restSeconds !== undefined && rest.targetSeconds > 0
  const dockOvertime = !!rest && restSeconds !== undefined && restSeconds <= 0
  const dockProgress = isRestingDock
    ? Math.min(1, Math.max(0, restSeconds) / rest.targetSeconds)
    : progressRatio
  const dockHeroShowsRest = !!rest && restSeconds !== undefined
  const dockHeroShowsSetTime = !dockHeroShowsRest && current?.set.status === 'RUNNING'
  const dockHeroText = dockHeroShowsRest
    ? shortTimerLabel(restSeconds)
    : dockHeroShowsSetTime
      ? timerLabel(timer)
      : timerLabel(elapsed)
  const showDockElapsedMeta = dockHeroShowsRest || dockHeroShowsSetTime
  const currentDockSetType: SetType = current?.set.setType ?? 'NORMAL'
  const canEditDockValues = !!current && !!currentDisplayExercise && !paused && !finishingPending
  const dockPrimaryAccent =
    primaryActionKind === 'complete' ||
    primaryActionKind === 'resume' ||
    primaryActionKind === 'finish' ||
    (primaryActionKind === 'start' && dockOvertime)
  const dockPrimaryIcon: 'play' | 'check' | 'flag' =
    primaryActionKind === 'complete' ? 'check' : primaryActionKind === 'finish' ? 'flag' : 'play'
  const dockPrimaryShortLabel =
    primaryActionKind === 'resume'
      ? t(($) => $.dockActionResume)
      : primaryActionKind === 'start'
        ? rest
          ? t(($) => $.dockActionNext)
          : t(($) => $.dockActionStart)
        : primaryActionKind === 'complete'
          ? t(($) => $.dockActionComplete)
          : primaryActionKind === 'finish'
            ? finishingPending
              ? snapshot.inFlight
                ? t(($) => $.dockActionFinishing)
                : t(($) => $.dockActionRetryFinish)
              : t(($) => $.dockActionFinish)
            : ''

  function enterCorrection() {
    if (!canCorrect) return
    setCorrectionDraft(buildCorrectionDraft(session))
    setExpandedRpeSetId(null)
  }

  function cancelCorrection() {
    if (correctingSaving) return
    setCorrectionDraft(null)
    setExpandedRpeSetId(null)
    if (params.get('edit') === '1') {
      setParams(
        (old) => {
          const next = new URLSearchParams(old)
          next.delete('edit')
          return next
        },
        { replace: true },
      )
    }
  }

  function updateCorrectionSet(setId: string, patch: Partial<SetCorrectionDraft>) {
    setCorrectionDraft((old) => {
      if (!old) return old
      const currentDraft = old.sets[setId]
      if (!currentDraft) return old
      const nextType = patch.setType ?? currentDraft.setType
      const nextRpe =
        nextType === 'WARMUP' ? null : patch.rpe !== undefined ? patch.rpe : currentDraft.rpe
      return {
        ...old,
        sets: {
          ...old.sets,
          [setId]: {
            values: patch.values ?? currentDraft.values,
            setType: nextType,
            rpe: nextRpe,
          },
        },
      }
    })
    if (patch.setType === 'WARMUP') {
      setExpandedRpeSetId((old) => (old === setId ? null : old))
    }
  }

  function syncReturnToDate(newDate: string, clearEdit = false) {
    setParams(
      (old) => {
        const next = new URLSearchParams(old)
        if (clearEdit) next.delete('edit')
        if (old.has('returnTo')) {
          next.set('returnTo', historyLocation(newDate.slice(0, 7), newDate, 0))
        }
        return next
      },
      { replace: true },
    )
  }

  async function saveCorrection() {
    if (!canCorrect || !correctionDraft || correctingSaving) return
    const today = localDay()
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(correctionDraft.date) ||
      correctionDraft.date < '2000-01-01' ||
      correctionDraft.date > today
    ) {
      return
    }
    const previousDate = localDay(new Date(session.startedAt))
    const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
    setCorrectingSaving(true)
    try {
      const sets: SetCorrectionInput[] = Object.entries(correctionDraft.sets).map(
        ([setId, item]) => ({
          setId,
          values: item.values,
          setType: item.setType,
          rpe: item.setType === 'WARMUP' ? null : item.rpe,
        }),
      )
      const updated = await correctWorkoutRecord(session.id, {
        ...stamp(session.version),
        notes: correctionDraft.notes,
        sets,
        date: correctionDraft.date,
        timeZone,
      })
      syncServerClock(updated)
      queueRef.current?.updateServerSession(updated)
      window.dispatchEvent(new CustomEvent('ji:workout-updated'))
      window.dispatchEvent(new CustomEvent('ji:agent-data-updated'))
      setCorrectionDraft(null)
      setExpandedRpeSetId(null)
      if (params.get('edit') === '1' || correctionDraft.date !== previousDate) {
        syncReturnToDate(correctionDraft.date, params.get('edit') === '1')
      }
      toastRef.current.show({
        id: 'training-correction-saved',
        tone: 'success',
        title: t(($) => $.correction.savedTitle),
        description: t(($) => $.correction.savedDescription),
      })
    } catch (error) {
      toastRef.current.showError({
        id: 'training-correction',
        error: describeError(error),
        context: 'save',
      })
    } finally {
      setCorrectingSaving(false)
    }
  }

  const numberSheetTarget =
    (open && !paused) || correcting
      ? (() => {
          if (!numberSheet) return null
          const sheetExercise = session.exercises.find((item) => item.id === numberSheet.exerciseId)
          const sheetSet = sheetExercise?.sets.find((item) => item.id === numberSheet.setId)
          if (!sheetExercise || !sheetSet) return null
          if (correcting) {
            if (sheetSet.status !== 'COMPLETED') return null
            return { exercise: sheetExercise, set: sheetSet, field: numberSheet.field }
          }
          if (sheetSet.status !== 'PENDING' && sheetSet.status !== 'RUNNING') return null
          return { exercise: sheetExercise, set: sheetSet, field: numberSheet.field }
        })()
      : null

  const todayLocal = localDay()
  const correctionDateValid =
    !correctionDraft ||
    (/^\d{4}-\d{2}-\d{2}$/.test(correctionDraft.date) &&
      correctionDraft.date >= '2000-01-01' &&
      correctionDraft.date <= todayLocal)

  return (
    <>
      <PageHeader
        compactMobile
        back={
          <BackLink
            to={open ? '/training' : historyReturnTo(params.get('returnTo'))}
            label={open ? t(($) => $.back) : t(($) => $.history)}
          />
        }
        title={session.name}
        description={
          session.quickLogged
            ? `${t(($) => $.statuses[session.status])} · ${t(($) => $.quickLog.badge)}`
            : t(($) => $.statuses[session.status])
        }
        actions={
          open && fastAiEnabled ? (
            <AiEditButton
              className={styles.headerAdjustButton}
              targetType="ACTIVE_WORKOUT"
              targetId={session.id}
              targetName={session.name}
              label={jioText(($) => $.adjust)}
            />
          ) : !open && !correcting ? (
            canCorrect ? (
              <EditActionMenu
                variant="pill"
                size="md"
                targetType="WORKOUT_RECORD"
                targetId={session.id}
                targetName={session.name}
                label={t(($) => $.correction.enter)}
                onManualEdit={enterCorrection}
                disabled={snapshot.queue.length > 0}
              />
            ) : (
              <AiEditButton
                targetType="WORKOUT_RECORD"
                targetId={session.id}
                targetName={session.name}
                disabled={snapshot.queue.length > 0}
              />
            )
          ) : undefined
        }
      />

      <div
        className={styles.workspace}
        data-open={open || undefined}
        data-correcting={correcting || undefined}
      >
        <aside className={styles.telemetryAside} aria-labelledby="workout-focus-title">
          <section
            ref={setFocusPanel}
            className={styles.telemetryCard}
            aria-label={t(($) => $.workoutProgress)}
          >
            <div className={styles.telemetryTop}>
              <div className={styles.phaseStage}>
                {open ? (
                  <span className={styles.phaseLabel} data-active={!paused || undefined}>
                    {phaseLabel}
                  </span>
                ) : (
                  <div className={styles.phaseLabelRow}>
                    <h2
                      id="workout-focus-title"
                      className={styles.phaseLabel}
                      data-status={session.status}
                      tabIndex={-1}
                    >
                      {phaseLabel}
                    </h2>
                    {session.quickLogged && (
                      <span className={styles.quickLogBadge}>{t(($) => $.quickLog.badge)}</span>
                    )}
                  </div>
                )}
                {!(open && rest) && (
                  <strong
                    className={styles.timerValue}
                    data-untimed={(!open && session.quickLogged) || undefined}
                    data-duplicate-elapsed={
                      (open && current?.set.status !== 'RUNNING') || undefined
                    }
                    role={!open && session.quickLogged ? undefined : 'timer'}
                    aria-live={!open && session.quickLogged ? undefined : 'off'}
                  >
                    {!open && session.quickLogged
                      ? t(($) => $.quickLog.untimed)
                      : timerLabel(timer)}
                  </strong>
                )}
                {!open && (
                  <div className={styles.telemetryDateRow}>
                    <time className={styles.telemetryDateText} dateTime={session.startedAt}>
                      {formatDate(session.startedAt, workoutLocale, {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                      })}
                    </time>
                    {!correcting && (
                      <TextButton
                        type="button"
                        size="sm"
                        tone="brand"
                        onClick={() => setDateDialogOpen(true)}
                      >
                        {t(($) => $.changeDate.action)}
                      </TextButton>
                    )}
                  </div>
                )}
              </div>
              {open ? (
                <div className={styles.focusControls}>
                  <Tooltip content={sound ? t(($) => $.soundOn) : t(($) => $.soundOff)}>
                    <Button
                      className={styles.soundButton}
                      variant={sound ? 'accent' : 'secondary'}
                      shape="circle"
                      size="sm"
                      aria-label={t(($) => $.sound)}
                      aria-pressed={sound}
                      data-sound-on={sound ? 'true' : 'false'}
                      onClick={() => void toggleSound(!sound)}
                    >
                      <SoundIcon />
                    </Button>
                  </Tooltip>
                  <Tooltip content={vibration ? t(($) => $.vibrationOn) : t(($) => $.vibrationOff)}>
                    <Button
                      className={styles.vibrateButton}
                      variant={vibration ? 'accent' : 'secondary'}
                      shape="circle"
                      size="sm"
                      aria-label={t(($) => $.vibration)}
                      aria-pressed={vibration}
                      data-vibrate-on={vibration ? 'true' : 'false'}
                      onClick={() => void toggleVibration(!vibration)}
                    >
                      <VibrateIcon />
                    </Button>
                  </Tooltip>
                  <Button
                    variant="secondary"
                    size="sm"
                    width="compact"
                    disabled={finishingPending}
                    onClick={() => act({ action: paused ? 'RESUME' : 'PAUSE' })}
                  >
                    {paused ? t(($) => $.resume) : t(($) => $.pause)}
                  </Button>
                </div>
              ) : (
                !correcting &&
                workoutNotes && (
                  <Tooltip
                    content={
                      notesExpanded ? t(($) => $.workoutNotesCollapse) : t(($) => $.workoutNotes)
                    }
                  >
                    <Button
                      ref={notesButtonRef}
                      shape="circle"
                      size="sm"
                      variant={notesExpanded ? 'accent' : 'secondary'}
                      className={styles.notesIconButton}
                      aria-expanded={notesExpanded}
                      aria-controls={notesBodyId}
                      aria-label={
                        notesExpanded
                          ? `${t(($) => $.workoutNotes)}：${t(($) => $.workoutNotesCollapse)}`
                          : `${t(($) => $.workoutNotes)}：${t(($) => $.workoutNotesExpand)}`
                      }
                      data-notes-open={notesExpanded || undefined}
                      onClick={() => setNotesExpanded((value) => !value)}
                    >
                      <NotesIcon />
                    </Button>
                  </Tooltip>
                )
              )}
            </div>

            {open && restAlertActive && (
              <div className={styles.restAlertBanner} role="alert">
                <div className={styles.restAlertCopy}>
                  <strong className={styles.restAlertTitle}>{t(($) => $.restAlertRinging)}</strong>
                  <span className={styles.restAlertHint}>
                    {t(($) => $.restAlertShortcutHintDesktop)}
                  </span>
                </div>
                <Button size="sm" width="compact" onClick={() => stopRestEndAlert()}>
                  {t(($) => $.restAlertDismiss)}
                </Button>
              </div>
            )}

            {open && (
              <div className={styles.telemetryFocus}>
                <div className={styles.telemetryFocusHeader}>
                  <h2 id="workout-focus-title" className={styles.telemetryFocusTitle} tabIndex={-1}>
                    {currentDisplayExercise
                      ? exerciseName(currentDisplayExercise, getLocale())
                      : t(($) => $.allSetsHandled)}
                  </h2>
                  {current && (
                    <span className={styles.telemetrySetCount}>
                      {t(($) => $.setOf, {
                        number: current.set.position + 1,
                        total: current.exercise.sets.length,
                      })}
                    </span>
                  )}
                </div>
                <p className={styles.timerHint}>
                  {finishingPending
                    ? snapshot.inFlight
                      ? t(($) => $.finishing)
                      : t(($) => $.finishSyncRetrying)
                    : paused
                      ? t(($) => $.pausedHint)
                      : rest
                        ? t(($) => $.restTarget, { seconds: rest.targetSeconds })
                        : current?.set.status === 'RUNNING'
                          ? t(($) => $.recordActualHint)
                          : current
                            ? t(($) => $.readySetHint)
                            : t(($) => $.allSetsHandledHint)}
                </p>
              </div>
            )}

            <div className={styles.cadenceBlock}>
              <CadenceTrack
                sets={all}
                currentSetId={open ? current?.set.id : undefined}
                label={t(($) => $.processedSets, { count: settled, total: all.length })}
              />
              <span className={styles.cadenceMeta}>
                {open
                  ? t(($) => $.remainingCount, { count: all.length - settled })
                  : t(($) => $.completed, { count: completed, total: all.length })}
                {skipped > 0 && ' · ' + t(($) => $.skippedSets, { count: skipped })}
              </span>
            </div>

            {!open && !correcting && workoutNotes && (
              <div
                id={notesBodyId}
                className={styles.telemetryNotesCollapse}
                data-open={notesExpanded || undefined}
                aria-hidden={!notesExpanded || undefined}
                inert={!notesExpanded || undefined}
                onKeyDown={(event) => {
                  if (event.key === 'Escape') {
                    event.stopPropagation()
                    setNotesExpanded(false)
                    notesButtonRef.current?.focus({ preventScroll: true })
                  }
                }}
              >
                <div className={styles.telemetryNotesCollapseInner}>
                  <div className={styles.telemetryNotesBody}>
                    <span className={styles.telemetryNotesLabel}>{t(($) => $.workoutNotes)}</span>
                    <p className={styles.telemetryNotesText}>
                      <GlossaryText
                        text={workoutNotes}
                        exercises
                        contextExercises={contextExercises}
                      />
                    </p>
                  </div>
                </div>
              </div>
            )}

            {open && (
              <dl className={styles.telemetryStats}>
                <div className={styles.telemetryStat}>
                  <dt>{t(($) => $.elapsed)}</dt>
                  <dd>{timerLabel(elapsed)}</dd>
                </div>
                <div className={styles.telemetryStat}>
                  <dt>{t(($) => $.completedSets)}</dt>
                  <dd>
                    {completed}
                    <span> / {all.length}</span>
                  </dd>
                </div>
              </dl>
            )}

            {primaryActionKind && (
              <div className={styles.telemetryAction}>
                <Button
                  width="full"
                  disabled={
                    finishingPending ? snapshot.inFlight : primaryActionKind !== 'resume' && frozen
                  }
                  onClick={handlePrimaryAction}
                >
                  {primaryActionKind === 'start' ? (
                    <ArrowButtonContent direction="right" label={primaryActionLabel} />
                  ) : (
                    primaryActionLabel
                  )}
                </Button>
              </div>
            )}

            {open && !paused && fastAiEnabled && adjustmentChip && (
              <div className={styles.aiAdjustmentChip} role="status">
                <div className={styles.aiAdjustmentHead}>
                  <JioIcon active={false} className={styles.aiAdjustmentIcon} />
                  <span className={styles.aiAdjustmentText}>
                    {t(($) => $.inlineAi.adjustmentChip, {
                      count: adjustmentChip.remainingCount,
                      target: adjustmentTargetPreview,
                      reason: adjustmentChip.suggestion.reason,
                    })}
                  </span>
                </div>
                <div className={styles.aiAdjustmentActions}>
                  <Button
                    className={styles.aiChipAction}
                    size="sm"
                    width="compact"
                    onClick={applyAdjustmentChip}
                  >
                    {t(($) => $.inlineAi.adjustmentApply)}
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    shape="circle"
                    aria-label={t(($) => $.inlineAi.adjustmentDismiss)}
                    onClick={() => setAdjustmentChip(null)}
                  >
                    <CloseIcon />
                  </Button>
                </div>
              </div>
            )}
          </section>

          {session.exercises.length > 0 && (
            <nav className={styles.exerciseRail} aria-label={t(($) => $.exerciseNavLabel)}>
              <div className={styles.railHeader}>
                <h3 className={styles.railTitle}>{t(($) => $.outlineTitle)}</h3>
                <span className={styles.railCount}>{session.exercises.length}</span>
              </div>
              <ol className={styles.railList}>
                {session.exercises.map((exercise, index) => {
                  const handled = exercise.sets.filter(
                    (set) => !['PENDING', 'RUNNING'].includes(set.status),
                  ).length
                  const allDone = exercise.sets.length > 0 && handled === exercise.sets.length
                  const isRailCurrent = highlightedExerciseId === exercise.id
                  const label = exerciseName(exercise, getLocale())
                  return (
                    <li key={exercise.id}>
                      <button
                        type="button"
                        className={styles.railButton}
                        data-current={isRailCurrent || undefined}
                        aria-current={isRailCurrent ? 'location' : undefined}
                        aria-label={t(($) => $.jumpToExercise, { name: label })}
                        onClick={() => jumpToExercise(exercise.id)}
                      >
                        <span className={styles.railIndex} aria-hidden="true">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span className={styles.railName}>{label}</span>
                        {allDone ? (
                          <span className={styles.railDoneIcon} aria-hidden="true">
                            <WorkoutIcon kind="check" />
                          </span>
                        ) : (
                          <span className={styles.railProgress}>
                            {handled}/{exercise.sets.length}
                          </span>
                        )}
                      </button>
                    </li>
                  )
                })}
              </ol>
              {open && (
                <div className={styles.railAdd}>
                  <Button
                    variant="secondary"
                    motion="drop"
                    width="full"
                    disabled={frozen || session.exercises.length >= 50}
                    onClick={openPicker}
                  >
                    {t(($) => $.addExercise)}
                    <AddIcon />
                  </Button>
                </div>
              )}
            </nav>
          )}
          {open && (
            <section className={styles.workoutOptionsCard} aria-label={t(($) => $.workoutOptions)}>
              <div className={styles.secondaryActions}>
                <Button
                  variant="secondary"
                  width="auto"
                  motion="rise"
                  disabled={finishingPending}
                  onClick={() => finish('END_EARLY')}
                >
                  {t(($) => $.endEarly)}
                </Button>
                <Button
                  variant="danger-soft"
                  width="auto"
                  motion="rise"
                  disabled={finishingPending}
                  onClick={() => finish('ABANDON')}
                >
                  {t(($) => $.abandon)}
                </Button>
              </div>
            </section>
          )}
        </aside>

        {session.exercises.length > 0 && (
          <nav className={styles.mobileRail} aria-label={t(($) => $.exerciseNavLabel)}>
            <div ref={mobileRailListRef} className={styles.mobileRailList} data-scrollbar="hidden">
              {session.exercises.map((exercise, index) => {
                const handled = exercise.sets.filter(
                  (set) => !['PENDING', 'RUNNING'].includes(set.status),
                ).length
                const isCurrentPill = open
                  ? activeExerciseId === exercise.id
                  : highlightedExerciseId === exercise.id
                const isViewingPill =
                  open && jumpExerciseId === exercise.id && activeExerciseId !== exercise.id
                const allDone = exercise.sets.length > 0 && handled === exercise.sets.length
                const label = exerciseName(exercise, getLocale())
                return (
                  <button
                    key={exercise.id}
                    ref={(node) => {
                      if (node) mobileRailRefs.current.set(exercise.id, node)
                      else mobileRailRefs.current.delete(exercise.id)
                    }}
                    type="button"
                    className={styles.mobileRailPill}
                    data-current={isCurrentPill || undefined}
                    data-viewing={isViewingPill || undefined}
                    aria-current={isCurrentPill ? 'location' : undefined}
                    onClick={() => jumpToExercise(exercise.id)}
                  >
                    <span className={styles.mobileRailIndex} aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className={styles.mobileRailName}>{label}</span>
                    {allDone ? (
                      <span className={styles.mobileRailCheck} aria-hidden="true">
                        <WorkoutIcon kind="check" />
                      </span>
                    ) : (
                      handled > 0 && (
                        <span className={styles.mobileRailDone}>
                          {handled}/{exercise.sets.length}
                        </span>
                      )
                    )}
                  </button>
                )
              })}
            </div>
          </nav>
        )}

        <div className={styles.stageMain}>
          {offlineNotice.mounted && (
            <p
              ref={noticeReveal}
              className={styles.notice}
              role="status"
              data-closing={offlineNotice.closing || undefined}
              inert={offlineNotice.closing}
            >
              {t(($) => $.offline)}
            </p>
          )}
          {conflictNotice.mounted && (
            <p
              ref={noticeReveal}
              className={styles.notice}
              role="status"
              data-closing={conflictNotice.closing || undefined}
              inert={conflictNotice.closing}
            >
              {t(($) => $.conflict)}
            </p>
          )}

          {correcting && correctionDraft && (
            <section className={styles.correctionBar} aria-labelledby="workout-correction-title">
              <div className={styles.correctionBarHeader}>
                <div className={styles.correctionBarCopy}>
                  <h2 id="workout-correction-title">{t(($) => $.correction.title)}</h2>
                  <p>{t(($) => $.correction.hint)}</p>
                </div>
                <div className={styles.correctionBarActions}>
                  <Button
                    type="button"
                    variant="secondary"
                    width="compact"
                    disabled={correctingSaving}
                    onClick={cancelCorrection}
                  >
                    {t(($) => $.correction.cancel)}
                  </Button>
                  <LoadingButton
                    type="button"
                    variant="primary"
                    width="compact"
                    busy={correctingSaving}
                    disabled={!correctionDateValid}
                    busyLabel={t(($) => $.correction.saving)}
                    onClick={() => void saveCorrection()}
                  >
                    {t(($) => $.correction.save)}
                  </LoadingButton>
                </div>
              </div>
              <div className={styles.correctionDate}>
                <DatePicker
                  id={correctionDateId}
                  name="correction-date"
                  label={t(($) => $.changeDate.dateLabel)}
                  value={correctionDraft.date}
                  max={todayLocal}
                  required
                  allowClear={false}
                  openOnInputClick
                  disabled={correctingSaving}
                  onValueChange={(nextDate) =>
                    setCorrectionDraft((old) => (old ? { ...old, date: nextDate } : old))
                  }
                />
              </div>
              <div className={styles.correctionNotes}>
                <label htmlFor={correctionNotesId}>{t(($) => $.workoutNotes)}</label>
                <textarea
                  id={correctionNotesId}
                  className={styles.correctionTextarea}
                  maxLength={2000}
                  rows={2}
                  disabled={correctingSaving}
                  placeholder={t(($) => $.correction.notesPlaceholder)}
                  value={correctionDraft.notes}
                  onChange={(event) =>
                    setCorrectionDraft((old) => (old ? { ...old, notes: event.target.value } : old))
                  }
                />
              </div>
            </section>
          )}

          {!open && snapshot.queue.length === 0 && (reportLoading || reportState.report) && (
            <WorkoutBattleReport
              exercises={session.exercises}
              contextExercises={contextExercises}
              quickLogged={session.quickLogged}
              report={reportState.key === reportKey ? reportState.report : undefined}
              reportLoading={reportLoading}
              aiReportRef={aiReportRef}
              aiReportStatus={aiReport.status}
              aiReport={aiReport.report}
              aiReportLoaded={aiReport.loaded}
              aiReportStarting={aiReport.starting}
              fastAiEnabled={aiReport.fastAiEnabled}
              onGenerateAiReport={() => void aiReport.generate()}
            />
          )}

          {open && workoutNotes && (
            <section
              ref={notesReveal}
              className={styles.workoutNotesCard}
              aria-labelledby="workout-notes-title"
            >
              <h2 id="workout-notes-title" className={styles.workoutNotesHeading}>
                <button
                  type="button"
                  className={styles.workoutNotesTrigger}
                  aria-expanded={notesExpanded}
                  aria-controls={notesBodyId}
                  onClick={() => setNotesExpanded((value) => !value)}
                >
                  <span className={styles.workoutNotesTitle}>{t(($) => $.workoutNotes)}</span>
                  <span className={styles.workoutNotesAction}>
                    <span>
                      {notesExpanded
                        ? t(($) => $.workoutNotesCollapse)
                        : t(($) => $.workoutNotesExpand)}
                    </span>
                    <WorkoutIcon kind="chevron" className={styles.workoutNotesChevron} />
                  </span>
                </button>
              </h2>
              <div
                id={notesBodyId}
                className={styles.workoutNotesCollapse}
                data-open={notesExpanded || undefined}
                inert={!notesExpanded || undefined}
              >
                <div className={styles.workoutNotesCollapseInner}>
                  <div className={styles.workoutNotesBody}>
                    <p className={styles.workoutNotesText}>
                      <GlossaryText
                        text={workoutNotes}
                        exercises
                        contextExercises={contextExercises}
                      />
                    </p>
                  </div>
                </div>
              </div>
            </section>
          )}

          <section ref={setLineup} className={styles.lineup} aria-labelledby="workout-lineup-title">
            <div className={styles.sectionHeading}>
              <div className={styles.sectionHeadingMain}>
                <h2 id="workout-lineup-title">{t(($) => $.workoutLineup)}</h2>
                <span className={styles.sectionCount}>
                  {t(($) => $.workoutExerciseCount, { count: session.exercises.length })}
                </span>
              </div>
              {open && (
                <Button
                  className={styles.sectionAddButton}
                  variant="secondary"
                  size="sm"
                  width="compact"
                  motion="drop"
                  disabled={frozen || session.exercises.length >= 50}
                  onClick={openPicker}
                >
                  {t(($) => $.addExercise)}
                  <AddIcon />
                </Button>
              )}
            </div>
            <ol className={styles.exerciseList}>
              {session.exercises.map((exercise, index) => {
                const isActive = open && current?.exercise.id === exercise.id
                const handled = exercise.sets.filter(
                  (set) => !['PENDING', 'RUNNING'].includes(set.status),
                ).length
                const hasRemainingSets = exercise.sets.some(
                  (set) => set.status === 'PENDING' || set.status === 'RUNNING',
                )
                const showSubstitute =
                  open && !paused && hasRemainingSets && !exercise.id.startsWith('local-')
                const substituteOpen = substituteTargetId === exercise.id
                const valueLabels = {
                  reps: t(($) => $.reps),
                  weight:
                    exercise.recordType === 'ASSISTED_REPS'
                      ? t(($) => $.assistance)
                      : t(($) => $.weight),
                  durationSeconds: t(($) => $.duration),
                  distanceMeters: t(($) => $.distance),
                }
                const valueUnits = {
                  reps: t(($) => $.times),
                  weight: t(($) => $.kg),
                  durationSeconds: t(($) => $.seconds),
                  distanceMeters: t(($) => $.meters),
                }
                const locale = getLocale()
                const fields = valueFields(exercise.recordType)
                const guideOpen = openGuides.has(exercise.id)
                const expanded = open ? (expansion.overrides[exercise.id] ?? isActive) : true
                const exerciseLabel = exerciseName(exercise, locale)
                const bodyId = `${pickerId}-exercise-${exercise.id}`
                const guideId = `${pickerId}-guide-${exercise.id}`
                const guideHeadingId = `${pickerId}-guide-title-${exercise.id}`
                const tutorialParts = countTutorialParts(exercise, locale)
                const guideSummarySegments: string[] = []
                if (tutorialParts.mediaCount > 0) {
                  guideSummarySegments.push(
                    t(($) => $.reading.tutorialSummaryImages, { count: tutorialParts.mediaCount }),
                  )
                }
                if (tutorialParts.stepCount > 0) {
                  guideSummarySegments.push(
                    t(($) => $.reading.tutorialSummarySteps, { count: tutorialParts.stepCount }),
                  )
                }
                if (tutorialParts.hasNotes) {
                  guideSummarySegments.push(t(($) => $.reading.tutorialSummaryTips))
                }
                const guideSummary = guideSummarySegments.join(' · ')
                const exerciseAllDone = exercise.sets.length > 0 && handled === exercise.sets.length
                const exerciseHasRpe =
                  !open && !correcting && exercise.sets.some((set) => set.rpe != null)
                const exerciseHasTextStatus =
                  !open &&
                  exercise.sets.some(
                    (set) => set.status === 'SKIPPED' || set.status === 'UNFINISHED',
                  )
                const exerciseActions: WorkoutAction[] = [
                  ...(aiEditMenuAction ? [aiEditMenuAction] : []),
                  ...(showSubstitute
                    ? [
                        {
                          label: t(($) => $.inlineAi.substituteTrigger),
                          customKey: 'substitute',
                        },
                      ]
                    : []),
                  ...(isActive && !paused
                    ? [
                        {
                          label: t(($) => $.skipExercise),
                          command: { action: 'SKIP_EXERCISE' as const, exerciseId: exercise.id },
                        },
                      ]
                    : []),
                  ...(exercise.sets.every((set) => set.status === 'PENDING')
                    ? [
                        {
                          label: t(($) => $.removeExercise),
                          danger: true,
                          command: { action: 'REMOVE_EXERCISE' as const, exerciseId: exercise.id },
                        },
                      ]
                    : []),
                ]
                const exerciseIdentity = (
                  <span className={styles.exerciseIdentity}>
                    {!open && (
                      <span className={styles.exerciseBigIndex} aria-hidden="true">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                    )}
                    {exercise.snapshot.thumbnail && (
                      <img
                        className={styles.exerciseThumb}
                        src={exercise.snapshot.thumbnail}
                        alt=""
                        loading="lazy"
                      />
                    )}
                    <span className={styles.exerciseName}>
                      <strong>{exerciseLabel}</strong>
                      <span className={styles.exerciseMeta}>
                        {open && (
                          <span className={styles.exerciseIndex} aria-hidden="true">
                            {String(index + 1).padStart(2, '0')}
                          </span>
                        )}
                        <span
                          className={!open && exerciseAllDone ? styles.exerciseMetaDone : undefined}
                        >
                          {t(($) => $.processedSets, {
                            count: handled,
                            total: exercise.sets.length,
                          })}
                        </span>
                        {isActive && (
                          <span className={styles.activeBadge}>{t(($) => $.currentExercise)}</span>
                        )}
                      </span>
                    </span>
                  </span>
                )
                const exerciseBody = (
                  <div className={styles.exerciseBody}>
                    {showSubstitute && !substituteOpen && (
                      <div className={styles.mobileSubstituteBar}>
                        <span className={styles.substitutePrompt}>
                          {t(($) => $.inlineAi.substitutePrompt)}
                        </span>
                        <TextButton
                          className={styles.substituteAction}
                          aria-expanded={false}
                          onClick={() => toggleSubstitutePopover(exercise)}
                        >
                          {t(($) => $.inlineAi.substituteTrigger)}
                        </TextButton>
                      </div>
                    )}
                    <WorkoutSubstitutePanel
                      open={substituteOpen}
                      sessionKey={`${exercise.id}:${exercise.exerciseId}:${substituteOpenSeq}`}
                      loading={
                        substituteState?.workoutExerciseId === exercise.id &&
                        substituteState.loading
                      }
                      error={
                        substituteState?.workoutExerciseId === exercise.id
                          ? substituteState.error
                          : undefined
                      }
                      options={
                        substituteState?.workoutExerciseId === exercise.id
                          ? substituteState.options
                          : []
                      }
                      currentEquipment={exercise.snapshot.equipment}
                      onSelect={(option) => applySubstitute(exercise, option)}
                      onRetry={() => loadExerciseSubstitutes(exercise, { force: true })}
                      onClose={() => setSubstituteTargetId(null)}
                    />
                    {exercise.snapshot.provenance && (
                      <ButtonLink
                        variant="secondary"
                        size="sm"
                        width="auto"
                        className={styles.sourceLink}
                        to={'/exercises/' + exercise.exerciseId + '/source'}
                      >
                        {t(($) => $.copiedFrom, {
                          name: exercise.snapshot.provenance.copiedFromName,
                        })}
                      </ButtonLink>
                    )}
                    {open && exercise.notes && (
                      <p className={styles.muted}>
                        <GlossaryText
                          text={exercise.notes}
                          exercises
                          contextExercises={contextExercises}
                        />
                      </p>
                    )}
                    <div
                      className={styles.setHeader}
                      data-has-rpe={exerciseHasRpe || undefined}
                      data-text-status={exerciseHasTextStatus || undefined}
                      aria-hidden={exerciseHasRpe ? undefined : true}
                    >
                      <span>{t(($) => $.reading.setColumn)}</span>
                      <div
                        className={styles.logFields}
                        data-single={fields.length === 1 || undefined}
                      >
                        {fields.map((field) => (
                          <span key={field}>
                            {valueLabels[field]}{' '}
                            <span className={styles.columnUnit}>{valueUnits[field]}</span>
                          </span>
                        ))}
                      </div>
                      {exerciseHasRpe && (
                        <span className={styles.rpeHeader}>
                          <GlossaryTerm term="rpe">{t(($) => $.rpeLabel)}</GlossaryTerm>
                        </span>
                      )}
                      <span>
                        {open ? t(($) => $.setActionsColumn) : t(($) => $.calendar.statusColumn)}
                      </span>
                    </div>
                    <ol className={styles.setRows}>
                      {exercise.sets.map((set) => {
                        const isCorrectingSet = correcting && set.status === 'COMPLETED'
                        const activeCorrection = isCorrectingSet
                          ? correctionDraft?.sets[set.id]
                          : undefined
                        const editable =
                          (open && (set.status === 'PENDING' || set.status === 'RUNNING')) ||
                          isCorrectingSet
                        const isCurrent = open && current?.set.id === set.id
                        const isRestRow = restSet?.id === set.id
                        const setType: SetType =
                          activeCorrection?.setType ?? set.setType ?? 'NORMAL'
                        const setRpe = isCorrectingSet
                          ? (activeCorrection?.rpe ?? null)
                          : (set.rpe ?? null)
                        const canSwitchType =
                          (open &&
                            !paused &&
                            (set.status === 'PENDING' ||
                              set.status === 'RUNNING' ||
                              set.status === 'COMPLETED')) ||
                          isCorrectingSet
                        const value = isCorrectingSet
                          ? (activeCorrection?.values ?? set.actual)
                          : editable
                            ? (drafts[set.id] ?? set.target)
                            : set.actual
                        const prevHint = open
                          ? formatPreviousHint(exercise.recordType, set.previous, valueUnits)
                          : ''
                        const canApplyPrev =
                          isCurrent &&
                          !paused &&
                          editable &&
                          !!set.previous &&
                          hasUsablePrevious(exercise.recordType, set.previous)
                        const canEditRpe =
                          setType !== 'WARMUP' &&
                          ((open &&
                            !paused &&
                            (set.status === 'RUNNING' || set.status === 'COMPLETED')) ||
                            isCorrectingSet)
                        const showQuickAdjust =
                          isCurrent &&
                          !paused &&
                          editable &&
                          (fields.includes('weight') || fields.includes('reps'))
                        const rpeExpanded = canEditRpe && expandedRpeSetId === set.id
                        const hasRowMenu =
                          !isCorrectingSet &&
                          editable &&
                          (set.status === 'PENDING' || (isCurrent && !paused))
                        const hasExtras =
                          canEditRpe || (!canEditRpe && open && set.rpe != null) || showQuickAdjust
                        return (
                          <li key={set.id}>
                            <form
                              className={styles.setRow}
                              role="group"
                              data-state={set.status}
                              data-set-type={setType}
                              data-current={isCurrent || undefined}
                              data-has-menu={hasRowMenu || undefined}
                              data-has-rpe={exerciseHasRpe || undefined}
                              data-text-status={exerciseHasTextStatus || undefined}
                              aria-label={t(($) => $.set, { number: set.position + 1 })}
                              onSubmit={(event) => {
                                event.preventDefault()
                                if (!isCorrectingSet && event.currentTarget.reportValidity()) {
                                  complete(set)
                                }
                              }}
                            >
                              {canSwitchType ? (
                                <SetTypePicker
                                  setNumber={set.position + 1}
                                  setType={setType}
                                  disabled={frozen || correctingSaving}
                                  onSelect={(nextType) => {
                                    if (isCorrectingSet) {
                                      updateCorrectionSet(set.id, { setType: nextType })
                                    } else {
                                      act({
                                        action: 'SET_TYPE',
                                        setId: set.id,
                                        setType: nextType,
                                      })
                                    }
                                  }}
                                />
                              ) : (
                                <span className={styles.setTypeStatic} data-set-type={setType}>
                                  <span className={styles.setIndex} aria-hidden="true">
                                    {open
                                      ? String(set.position + 1).padStart(2, '0')
                                      : `#${set.position + 1}`}
                                  </span>
                                  {setType !== 'NORMAL' && (
                                    <span className={styles.setTypeBadge} data-set-type={setType}>
                                      <span className={styles.setTypeFull}>
                                        {t(($) => $.setTypes[setType])}
                                      </span>
                                      <span className={styles.setTypeShort}>
                                        {t(($) => $.setTypesShort[setType])}
                                      </span>
                                    </span>
                                  )}
                                </span>
                              )}
                              <div className={styles.logCell}>
                                <div
                                  className={styles.logFields}
                                  data-single={fields.length === 1 || undefined}
                                >
                                  {fields.map((field) => {
                                    const limits = valueFieldLimits(field)
                                    return (
                                      <div key={field} className={styles.fieldColumn}>
                                        {editable ? (
                                          <WorkoutValueField
                                            label={valueLabels[field]}
                                            contextLabel={t(($) => $.setValueLabel, {
                                              number: set.position + 1,
                                              field: valueLabels[field],
                                            })}
                                            unit={valueUnits[field]}
                                            value={value[field]}
                                            min={limits.min}
                                            max={limits.max}
                                            step={limits.step}
                                            disabled={frozen || correctingSaving}
                                            onMobileEdit={() =>
                                              setNumberSheet({
                                                exerciseId: exercise.id,
                                                setId: set.id,
                                                field,
                                              })
                                            }
                                            onChange={(next) => {
                                              if (isCorrectingSet) {
                                                updateCorrectionSet(set.id, {
                                                  values: { ...value, [field]: next },
                                                })
                                              } else {
                                                setValue(set.id, { ...value, [field]: next })
                                              }
                                            }}
                                          />
                                        ) : (
                                          <div
                                            className={styles.readValue}
                                            role="group"
                                            aria-label={`${valueLabels[field]} ${valueUnits[field]}`}
                                          >
                                            <strong>{value[field] ?? '—'}</strong>
                                            <span>
                                              {t(($) => $.target)} {set.target[field] ?? '—'}
                                            </span>
                                          </div>
                                        )}
                                      </div>
                                    )
                                  })}
                                </div>
                                {(prevHint || canApplyPrev) && (
                                  <div className={styles.previousBar}>
                                    {prevHint && (
                                      <p className={styles.previousHint}>
                                        {t(($) => $.previousHint, { value: prevHint })}
                                      </p>
                                    )}
                                    {canApplyPrev && set.previous && (
                                      <TextButton
                                        type="button"
                                        tone="brand"
                                        size="sm"
                                        className={styles.applyPrevButton}
                                        onClick={() =>
                                          setValue(
                                            set.id,
                                            applyPreviousValues(
                                              exercise.recordType,
                                              value,
                                              set.previous!,
                                            ),
                                          )
                                        }
                                      >
                                        {t(($) => $.usePrevious)}
                                      </TextButton>
                                    )}
                                  </div>
                                )}
                              </div>
                              {exerciseHasRpe && (
                                <span
                                  className={styles.rpeCell}
                                  data-empty={set.rpe == null || undefined}
                                >
                                  {set.rpe != null
                                    ? Number.isInteger(set.rpe)
                                      ? String(set.rpe)
                                      : set.rpe.toFixed(1)
                                    : '—'}
                                </span>
                              )}
                              <div className={styles.rowActions}>
                                {set.status === 'COMPLETED' && (
                                  <>
                                    <span className={styles.doneMark} aria-hidden="true">
                                      <WorkoutIcon kind="check" />
                                    </span>
                                    <span className={styles.srOnly}>
                                      {t(($) => $.setStatuses[set.status])}
                                    </span>
                                  </>
                                )}
                                {(set.status === 'SKIPPED' || set.status === 'UNFINISHED') && (
                                  <span className={styles.rowState} data-state={set.status}>
                                    {t(($) => $.setStatuses[set.status])}
                                  </span>
                                )}
                                {isRestRow && restSeconds !== undefined && (
                                  <RestCountdown
                                    seconds={restSeconds}
                                    targetSeconds={rest?.targetSeconds ?? 0}
                                    busy={false}
                                    disabled={frozen}
                                    label={restLabel}
                                    onClick={() => act({ action: 'START_SET', setId: set.id })}
                                  />
                                )}
                                {isCurrent && !paused && !isRestRow && (
                                  <Button
                                    type="submit"
                                    shape="circle"
                                    className={styles.doneButton}
                                    disabled={frozen}
                                    aria-label={t(($) => $.completeSet)}
                                  >
                                    <WorkoutIcon kind="check" />
                                  </Button>
                                )}
                                {hasRowMenu && (
                                  <div className={styles.rowMenu}>
                                    <WorkoutActions
                                      label={t(($) => $.workoutSetActions, {
                                        number: set.position + 1,
                                      })}
                                      disabled={frozen}
                                      actions={[
                                        ...(aiEditMenuAction ? [aiEditMenuAction] : []),
                                        ...(isCurrent && !paused
                                          ? [
                                              {
                                                label: t(($) => $.skipSet),
                                                command: {
                                                  action: 'SKIP_SET' as const,
                                                  setId: set.id,
                                                },
                                              },
                                            ]
                                          : []),
                                        ...(set.status === 'PENDING'
                                          ? [
                                              {
                                                label: t(($) => $.removeSetLabel, {
                                                  number: set.position + 1,
                                                }),
                                                danger: true,
                                                disabled: exercise.sets.length <= 1,
                                                command: {
                                                  action: 'REMOVE_SET' as const,
                                                  setId: set.id,
                                                },
                                              },
                                            ]
                                          : []),
                                      ]}
                                      onSelect={act}
                                      onCustomAction={(key, anchorEl) => {
                                        if (key === 'ai-edit') {
                                          openScopedAiEdit(anchorEl, {
                                            kind: 'set',
                                            exerciseLabel,
                                            setNumber: set.position + 1,
                                            setStatus: set.status,
                                          })
                                        }
                                      }}
                                    />
                                  </div>
                                )}
                              </div>
                              {hasExtras && (
                                <div className={styles.setExtras}>
                                  {showQuickAdjust && (
                                    <div
                                      className={styles.quickAdjustRow}
                                      role="group"
                                      aria-label={t(($) => $.quickAdjustLabel)}
                                    >
                                      {fields.includes('weight') && (
                                        <>
                                          <button
                                            type="button"
                                            className={styles.quickAdjustButton}
                                            disabled={frozen}
                                            onClick={() =>
                                              setValue(set.id, nudgeSetValue(value, 'weight', -2.5))
                                            }
                                          >
                                            {t(($) => $.weightStepMinus)}
                                          </button>
                                          <button
                                            type="button"
                                            className={styles.quickAdjustButton}
                                            disabled={frozen}
                                            onClick={() =>
                                              setValue(set.id, nudgeSetValue(value, 'weight', 2.5))
                                            }
                                          >
                                            {t(($) => $.weightStepPlus)}
                                          </button>
                                        </>
                                      )}
                                      {fields.includes('reps') && (
                                        <>
                                          <button
                                            type="button"
                                            className={styles.quickAdjustButton}
                                            disabled={frozen}
                                            onClick={() =>
                                              setValue(set.id, nudgeSetValue(value, 'reps', -1))
                                            }
                                          >
                                            {t(($) => $.repsStepMinus)}
                                          </button>
                                          <button
                                            type="button"
                                            className={styles.quickAdjustButton}
                                            disabled={frozen}
                                            onClick={() =>
                                              setValue(set.id, nudgeSetValue(value, 'reps', 1))
                                            }
                                          >
                                            {t(($) => $.repsStepPlus)}
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  )}
                                  {canEditRpe && (
                                    <div className={styles.rpeSection}>
                                      <div className={styles.rpeMetaRow}>
                                        <button
                                          type="button"
                                          className={styles.rpeToggle}
                                          aria-expanded={rpeExpanded}
                                          disabled={frozen || correctingSaving}
                                          data-has-value={setRpe != null || undefined}
                                          onClick={() =>
                                            setExpandedRpeSetId(rpeExpanded ? null : set.id)
                                          }
                                        >
                                          {setRpe != null
                                            ? t(($) => $.rpeValue, { value: setRpe })
                                            : `+ ${t(($) => $.rpeLabel)}`}
                                        </button>
                                      </div>
                                      <div
                                        className={styles.rpeCollapse}
                                        data-open={rpeExpanded || undefined}
                                        aria-hidden={!rpeExpanded || undefined}
                                        inert={!rpeExpanded || undefined}
                                      >
                                        <div className={styles.rpeCollapseInner}>
                                          <span className={styles.rpeTrackLabel}>
                                            <GlossaryTerm term="rpe">
                                              {t(($) => $.rpeLabel)}
                                            </GlossaryTerm>
                                          </span>
                                          <div
                                            className={styles.rpeTrack}
                                            role="group"
                                            aria-label={t(($) => $.rpeLabel)}
                                          >
                                            {RPE_OPTIONS.map((option) => (
                                              <button
                                                key={option}
                                                type="button"
                                                className={styles.rpeOption}
                                                aria-pressed={setRpe === option}
                                                disabled={frozen || correctingSaving}
                                                onClick={() => {
                                                  const nextRpe = setRpe === option ? null : option
                                                  if (isCorrectingSet) {
                                                    updateCorrectionSet(set.id, {
                                                      rpe: nextRpe,
                                                    })
                                                  } else {
                                                    act({
                                                      action: 'SET_RPE',
                                                      setId: set.id,
                                                      rpe: nextRpe,
                                                    })
                                                  }
                                                  setExpandedRpeSetId(null)
                                                }}
                                              >
                                                {Number.isInteger(option)
                                                  ? String(option)
                                                  : option.toFixed(1)}
                                              </button>
                                            ))}
                                          </div>
                                        </div>
                                      </div>
                                    </div>
                                  )}
                                  {!canEditRpe && open && set.rpe != null && (
                                    <p className={styles.rpeReadOnly}>
                                      <GlossaryText
                                        text={t(($) => $.rpeValue, { value: set.rpe })}
                                      />
                                    </p>
                                  )}
                                </div>
                              )}
                            </form>
                          </li>
                        )
                      })}
                    </ol>
                    {open && (
                      <Button
                        className={styles.addSetButton}
                        variant="secondary"
                        motion="drop"
                        disabled={frozen || exercise.sets.length >= 30}
                        onClick={() =>
                          act({
                            action: 'ADD_SET',
                            exerciseId: exercise.id,
                            target: nextAddedSetTarget(exercise, drafts),
                          })
                        }
                      >
                        {t(($) => $.addSet)}
                        <AddIcon />
                      </Button>
                    )}
                  </div>
                )
                return (
                  <li
                    key={exercise.id}
                    ref={(node) => {
                      if (node) exerciseRefs.current.set(exercise.id, node)
                      else exerciseRefs.current.delete(exercise.id)
                    }}
                    className={styles.exerciseItem}
                  >
                    <article
                      className={styles.exerciseCard}
                      data-active={isActive || undefined}
                      data-expanded={(open && expanded) || undefined}
                    >
                      <div className={styles.exerciseHeader}>
                        {open ? (
                          <button
                            type="button"
                            data-exercise-toggle=""
                            className={styles.exerciseToggle}
                            aria-expanded={expanded}
                            aria-controls={bodyId}
                            aria-hidden={guideOpen || undefined}
                            inert={guideOpen}
                            aria-label={
                              expanded
                                ? t(($) => $.collapseExercise, { name: exerciseLabel })
                                : t(($) => $.expandExercise, { name: exerciseLabel })
                            }
                            onClick={() =>
                              setExpansion((old) => ({
                                ...old,
                                overrides: { ...old.overrides, [exercise.id]: !expanded },
                              }))
                            }
                          >
                            {exerciseIdentity}
                            <WorkoutIcon kind="chevron" className={styles.chevron} />
                          </button>
                        ) : (
                          <div
                            className={styles.exerciseStaticHeader}
                            aria-hidden={guideOpen || undefined}
                            inert={guideOpen}
                          >
                            {exerciseIdentity}
                          </div>
                        )}
                        <div className={styles.exerciseHeaderActions}>
                          {open && (showSubstitute || exerciseActions.length > 0) && (
                            <div
                              className={styles.exerciseSecondaryActions}
                              aria-hidden={guideOpen || undefined}
                              inert={guideOpen}
                            >
                              {showSubstitute && (
                                <span className={styles.substituteInline}>
                                  <span className={styles.substitutePrompt}>
                                    {t(($) => $.inlineAi.substitutePrompt)}
                                  </span>
                                  <TextButton
                                    className={styles.substituteAction}
                                    aria-expanded={substituteOpen}
                                    onClick={() => toggleSubstitutePopover(exercise)}
                                  >
                                    {t(($) => $.inlineAi.substituteTrigger)}
                                  </TextButton>
                                </span>
                              )}
                              {exerciseActions.length > 0 && (
                                <WorkoutActions
                                  label={t(($) => $.workoutExerciseActions, {
                                    name: exerciseLabel,
                                  })}
                                  disabled={frozen}
                                  actions={exerciseActions}
                                  onSelect={act}
                                  onCustomAction={(key, anchorEl) => {
                                    if (key === 'ai-edit') {
                                      openScopedAiEdit(anchorEl, {
                                        kind: 'exercise',
                                        exerciseLabel,
                                        exerciseIndex: index + 1,
                                      })
                                    } else if (key === 'substitute') {
                                      toggleSubstitutePopover(exercise)
                                    }
                                  }}
                                />
                              )}
                            </div>
                          )}
                          <ExerciseGuideButton
                            expanded={guideOpen}
                            controlsId={guideId}
                            label={
                              guideOpen
                                ? `${exerciseLabel}：${t(($) => $.reading.collapseTutorial)}`
                                : `${exerciseLabel}：${t(($) => $.reading.expandTutorial)}`
                            }
                            tooltip={
                              guideOpen
                                ? t(($) => $.reading.collapseTutorial)
                                : t(($) => $.reading.expandTutorial)
                            }
                            onClick={() =>
                              setOpenGuides((current) => {
                                const next = new Set(current)
                                if (next.has(exercise.id)) next.delete(exercise.id)
                                else next.add(exercise.id)
                                return next
                              })
                            }
                          />
                        </div>
                      </div>
                      {open ? (
                        <div
                          id={bodyId}
                          className={styles.exerciseCollapse}
                          data-open={expanded || undefined}
                          aria-hidden={!expanded || guideOpen || undefined}
                          inert={!expanded || guideOpen}
                        >
                          <div className={styles.exerciseCollapseInner}>{exerciseBody}</div>
                        </div>
                      ) : (
                        <div id={bodyId} aria-hidden={guideOpen || undefined} inert={guideOpen}>
                          {exerciseBody}
                        </div>
                      )}
                      <ExerciseGuideOverlay
                        id={guideId}
                        open={guideOpen}
                        getTrigger={() =>
                          document.querySelector<HTMLButtonElement>(
                            `button[aria-controls="${guideId}"]`,
                          )
                        }
                        title={t(($) => $.teaching)}
                        exerciseTitle={exerciseLabel}
                        summary={guideSummary || undefined}
                        headingId={guideHeadingId}
                        className={styles.guideOverlayHost}
                        closeLabel={t(($) => $.reading.collapseTutorial)}
                        onClose={() =>
                          setOpenGuides((current) => {
                            if (!current.has(exercise.id)) return current
                            const next = new Set(current)
                            next.delete(exercise.id)
                            return next
                          })
                        }
                      >
                        <TeachingContent
                          exercise={exercise}
                          label={exerciseLabel}
                          onOpenImage={openImage}
                        />
                      </ExerciseGuideOverlay>
                    </article>
                  </li>
                )
              })}
            </ol>
          </section>

          <div ref={recordsReveal} className={styles.records}>
            <details className={styles.disclosure}>
              <summary className={disclosureStyles.trigger}>
                <DisclosureLabel count={session.rests.length}>
                  {t(($) => $.restLog)}
                </DisclosureLabel>
              </summary>
              <RestHistoryChart rests={session.rests} />
            </details>
            {session.pauses.length > 0 && (
              <details className={styles.disclosure}>
                <summary className={disclosureStyles.trigger}>
                  <DisclosureLabel count={session.pauses.length}>
                    {t(($) => $.pauseLog)}
                  </DisclosureLabel>
                </summary>
                <PauseHistoryList
                  pauses={session.pauses}
                  sessionStartedAt={session.startedAt}
                  nowMs={effectiveNow}
                />
              </details>
            )}
          </div>
        </div>
      </div>

      {open && primaryActionKind && (
        <section className={styles.mobileDock} aria-label={t(($) => $.workoutDockLabel)}>
          {restAlertActive && (
            <div className={styles.mobileDockAlert} role="alert">
              <div className={styles.mobileDockAlertCopy}>
                <strong className={styles.restAlertTitle}>{t(($) => $.restAlertRinging)}</strong>
                <span className={styles.restAlertHint}>{t(($) => $.restAlertShortcutHint)}</span>
              </div>
              <Button size="sm" width="compact" onClick={() => stopRestEndAlert()}>
                {t(($) => $.restAlertDismiss)}
              </Button>
            </div>
          )}

          {!paused && fastAiEnabled && adjustmentChip && (
            <div className={styles.mobileDockAdjustment} role="status">
              <JioIcon active={false} className={styles.aiAdjustmentIcon} />
              <span className={styles.mobileDockAdjustmentText}>
                {t(($) => $.inlineAi.adjustmentChip, {
                  count: adjustmentChip.remainingCount,
                  target: adjustmentTargetPreview,
                  reason: adjustmentChip.suggestion.reason,
                })}
              </span>
              <Button
                className={styles.aiChipAction}
                size="sm"
                width="compact"
                onClick={applyAdjustmentChip}
              >
                {t(($) => $.inlineAi.adjustmentApply)}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                shape="circle"
                aria-label={t(($) => $.inlineAi.adjustmentDismiss)}
                onClick={() => setAdjustmentChip(null)}
              >
                <CloseIcon />
              </Button>
            </div>
          )}

          <div className={styles.dockTelemetryRow}>
            <div className={styles.dockStage}>
              <span
                className={styles.dockPhase}
                data-active={(!paused && !finishingPending && !dockOvertime) || undefined}
                data-overtime={dockOvertime || undefined}
                data-paused={paused || finishingPending || undefined}
              >
                {phaseLabel}
              </span>
              <strong
                className={styles.dockHeroTimer}
                role="timer"
                aria-live="off"
                data-rest={dockHeroShowsRest || undefined}
                data-overtime={dockOvertime || undefined}
                data-paused={paused || undefined}
              >
                {dockHeroText}
              </strong>
            </div>
            <div className={styles.dockMetaReadings}>
              {showDockElapsedMeta && (
                <span>{t(($) => $.dockElapsedShort, { time: timerLabel(elapsed) })}</span>
              )}
              <span>{t(($) => $.dockProgressShort, { completed, total: all.length })}</span>
              {!showDockElapsedMeta && skipped > 0 && (
                <span className={styles.dockMetaSkipped}>
                  {t(($) => $.skippedSets, { count: skipped })}
                </span>
              )}
            </div>
          </div>

          <div className={styles.dockProgressRow}>
            {isRestingDock && rest ? (
              <div className={styles.dockRestTrack}>
                <svg
                  className={styles.cadenceSvg}
                  viewBox="0 0 100 4"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={restLabel}
                >
                  <line className={styles.cadenceSvgTrack} x1="0" y1="2" x2="100" y2="2" />
                  <line
                    className={styles.dockRestValue}
                    data-overtime={dockOvertime || undefined}
                    x1="0"
                    y1="2"
                    x2="100"
                    y2="2"
                    pathLength={1}
                    strokeDasharray={1}
                    strokeDashoffset={dockOvertime ? 0 : 1 - dockProgress}
                  />
                </svg>
                <span className={styles.dockRestTarget}>
                  {t(($) => $.dockRestTargetShort, { seconds: rest.targetSeconds })}
                </span>
              </div>
            ) : (
              <CadenceTrack
                sets={all}
                currentSetId={current?.set.id}
                label={t(($) => $.processedSets, { count: settled, total: all.length })}
              />
            )}
          </div>

          <div className={styles.dockTargetRow}>
            {current && currentDisplayExercise ? (
              <>
                <button
                  type="button"
                  ref={(node) => {
                    mobileDockFocusRef.current = node
                  }}
                  className={styles.dockExerciseJump}
                  aria-label={t(($) => $.jumpToCurrentSet)}
                  onClick={() => jumpToExercise(current.exercise.id)}
                >
                  <span className={styles.dockExerciseName}>
                    {exerciseName(currentDisplayExercise, workoutLocale)}
                  </span>
                  <span className={styles.dockSetBadge}>
                    {t(($) => $.setOf, {
                      number: current.set.position + 1,
                      total: current.exercise.sets.length,
                    })}
                  </span>
                  {currentDockSetType !== 'NORMAL' && (
                    <span className={styles.dockSetTypeTag} data-set-type={currentDockSetType}>
                      {t(($) => $.setTypesShort[currentDockSetType])}
                    </span>
                  )}
                </button>
                {(canEditDockValues || currentDockSummary) && (
                  <div className={styles.dockValueRow}>
                    {canEditDockValues ? (
                      <button
                        type="button"
                        className={styles.dockValueTrigger}
                        data-empty={!currentDockSummary || undefined}
                        aria-haspopup="dialog"
                        aria-label={
                          currentDockSummary
                            ? t(($) => $.dockEditValuesAria, { summary: currentDockSummary })
                            : t(($) => $.dockEditValues)
                        }
                        onClick={() =>
                          setNumberSheet({
                            exerciseId: current.exercise.id,
                            setId: current.set.id,
                            field: valueFields(currentDisplayExercise.recordType)[0],
                          })
                        }
                      >
                        <span>{currentDockSummary || t(($) => $.dockEditValues)}</span>
                      </button>
                    ) : (
                      <span className={styles.dockValueStatic}>{currentDockSummary}</span>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div
                ref={(node) => {
                  mobileDockFocusRef.current = node
                }}
                tabIndex={-1}
                className={styles.dockTargetDone}
              >
                <span className={styles.dockDoneTitle}>{t(($) => $.allSetsHandled)}</span>
                <span className={styles.dockDoneMeta}>
                  {t(($) => $.completed, { count: completed, total: all.length })}
                </span>
              </div>
            )}
          </div>

          <div className={styles.dockControlsRow}>
            <div className={styles.dockLeftUtilities}>
              <Tooltip content={sound ? t(($) => $.soundOn) : t(($) => $.soundOff)}>
                <Button
                  className={`${styles.dockUtilityButton} ${styles.soundButton}`}
                  variant={sound ? 'accent' : 'secondary'}
                  shape="circle"
                  aria-label={t(($) => $.sound)}
                  aria-pressed={sound}
                  data-sound-on={sound ? 'true' : 'false'}
                  onClick={() => void toggleSound(!sound)}
                >
                  <SoundIcon />
                </Button>
              </Tooltip>
              <Tooltip content={vibration ? t(($) => $.vibrationOn) : t(($) => $.vibrationOff)}>
                <Button
                  className={`${styles.dockUtilityButton} ${styles.vibrateButton}`}
                  variant={vibration ? 'accent' : 'secondary'}
                  shape="circle"
                  aria-label={t(($) => $.vibration)}
                  aria-pressed={vibration}
                  data-vibrate-on={vibration ? 'true' : 'false'}
                  onClick={() => void toggleVibration(!vibration)}
                >
                  <VibrateIcon />
                </Button>
              </Tooltip>
            </div>

            <div className={styles.dockPrimarySlot}>
              <div
                className={styles.dockPrimaryRing}
                data-emphasis={dockPrimaryAccent || undefined}
              >
                <Button
                  className={styles.dockPrimaryButton}
                  variant={dockPrimaryAccent ? 'accent' : 'primary'}
                  shape="circle"
                  disabled={
                    finishingPending ? snapshot.inFlight : primaryActionKind !== 'resume' && frozen
                  }
                  aria-label={primaryActionLabel}
                  onClick={handlePrimaryAction}
                >
                  <span className={styles.dockPrimaryContent}>
                    <WorkoutIcon kind={dockPrimaryIcon} className={styles.dockPrimaryIcon} />
                    <span className={styles.dockPrimaryLabel}>{dockPrimaryShortLabel}</span>
                  </span>
                </Button>
              </div>
            </div>

            <div className={styles.dockRightUtilities}>
              <Tooltip content={paused ? t(($) => $.resume) : t(($) => $.pause)}>
                <Button
                  className={styles.dockUtilityButton}
                  variant={paused ? 'accent' : 'secondary'}
                  shape="circle"
                  disabled={finishingPending}
                  aria-label={paused ? t(($) => $.resume) : t(($) => $.pause)}
                  aria-pressed={paused}
                  onClick={() => act({ action: paused ? 'RESUME' : 'PAUSE' })}
                >
                  <WorkoutIcon kind={paused ? 'play' : 'pause'} />
                </Button>
              </Tooltip>
            </div>
          </div>
        </section>
      )}

      <dialog
        ref={pickerDialog}
        className={styles.pickerDialog}
        aria-labelledby={`${pickerId}-picker-title`}
        onClick={(event) => {
          if (event.target === event.currentTarget) closePicker()
        }}
        onCancel={(event) => {
          event.preventDefault()
          closePicker()
        }}
      >
        {pickerMounted && (
          <div className={styles.pickerShell}>
            <header className={styles.pickerHeader}>
              <div className={styles.pickerHeaderTitle}>
                <h2 id={`${pickerId}-picker-title`}>{t(($) => $.addExercise)}</h2>
                <span className={styles.pickerCount}>
                  {t(($) => $.exerciseCount, { count: session.exercises.length })}
                </span>
              </div>
              {(addedPill.mounted || pickerAddedCount > 0) && (
                <div className={styles.pickerHeaderActions}>
                  {addedPill.mounted && addedBannerName && (
                    <span
                      className={styles.pickerFeedback}
                      data-closing={addedPill.closing || undefined}
                      role="status"
                    >
                      {t(($) => $.pickerAdded, { name: addedBannerName })}
                    </span>
                  )}
                  {pickerAddedCount > 0 && (
                    <Button className={styles.pickerDoneButton} onClick={closePicker}>
                      {t(($) => $.pickerDoneCount, { count: pickerAddedCount })}
                    </Button>
                  )}
                </div>
              )}
              <Button
                variant="secondary"
                shape="circle"
                className={styles.pickerClose}
                aria-label={t(($) => $.pickerClose)}
                onClick={closePicker}
              >
                <CloseIcon />
              </Button>
            </header>
            <div className={styles.pickerBody}>
              <ExercisePicker
                onSelect={handlePickerAdd}
                disabled={frozen || session.exercises.length >= 50}
              />
            </div>
          </div>
        )}
      </dialog>

      <ConfirmDialog
        open={finishOpen}
        title={finishLabel}
        description={
          finishAction === 'FINISH'
            ? t(($) => $.finishConfirm)
            : finishAction === 'ABANDON'
              ? t(($) => $.abandonConfirm)
              : t(($) => $.endConfirm)
        }
        confirmLabel={finishLabel}
        cancelLabel={common(($) => $.picker.cancel)}
        intent={finishAction === 'ABANDON' ? 'danger' : 'default'}
        busy={finishingPending && snapshot.inFlight}
        busyLabel={t(($) => $.finishing)}
        onCancel={() => {
          if (!(finishingPending && snapshot.inFlight)) setFinishOpen(false)
        }}
        onConfirm={() => {
          finishSubmittedRef.current = true
          if (
            finishAction === 'FINISH' &&
            (soundPrefs.enabled || soundPrefs.vibrationEnabled) &&
            soundPrefs.workoutCompleteEnabled
          ) {
            playTrainingCue('workoutComplete', soundPrefs)
          }
          if (finishAction === 'FINISH' || finishAction === 'END_EARLY') {
            promptReportOnFinishRef.current = true
          }
          if (!act({ action: finishAction })) {
            finishSubmittedRef.current = false
            setFinishOpen(false)
          }
        }}
      />

      <ConfirmDialog
        open={reportPromptOpen}
        title={t(($) => $.report.aiReportPromptTitle)}
        description={
          jio.plan?.usesPoints && !jio.plan.admin
            ? t(($) => $.report.aiReportPromptDescPoints)
            : t(($) => $.report.aiReportPromptDesc)
        }
        confirmLabel={t(($) => $.report.aiReportPromptConfirm)}
        cancelLabel={t(($) => $.report.aiReportPromptLater)}
        onCancel={() => setReportPromptOpen(false)}
        onConfirm={() => {
          setReportPromptOpen(false)
          const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
          aiReportRef.current?.scrollIntoView({
            behavior: reduced ? 'auto' : 'smooth',
            block: 'nearest',
          })
          void generateAiReport()
        }}
      />

      {viewerImage && (
        <ImageViewer
          ref={viewerRef}
          src={viewerImage.src}
          alt={viewerImage.alt}
          closeLabel={t(($) => $.reading.closeImage)}
          contained
          onClose={() =>
            setViewerImage((currentImage) =>
              currentImage ? { ...currentImage, open: false } : undefined,
            )
          }
        />
      )}

      <WorkoutNumberSheet
        open={!!numberSheetTarget}
        exerciseLabel={
          numberSheetTarget ? exerciseName(numberSheetTarget.exercise, getLocale()) : ''
        }
        setNumber={numberSheetTarget ? numberSheetTarget.set.position + 1 : 1}
        fields={numberSheetTarget ? valueFields(numberSheetTarget.exercise.recordType) : ['weight']}
        activeField={numberSheetTarget?.field ?? 'weight'}
        fieldLabels={{
          reps: t(($) => $.reps),
          weight:
            numberSheetTarget?.exercise.recordType === 'ASSISTED_REPS'
              ? t(($) => $.assistance)
              : t(($) => $.weight),
          durationSeconds: t(($) => $.duration),
          distanceMeters: t(($) => $.distance),
        }}
        fieldUnits={currentUnits}
        values={
          numberSheetTarget
            ? correcting
              ? (correctionDraft?.sets[numberSheetTarget.set.id]?.values ??
                numberSheetTarget.set.actual)
              : (drafts[numberSheetTarget.set.id] ?? numberSheetTarget.set.target)
            : emptyValues()
        }
        previousValues={numberSheetTarget?.set.previous?.values}
        onSelectField={(field) => setNumberSheet((old) => (old ? { ...old, field } : null))}
        onChangeField={(field, nextValue) => {
          if (!numberSheetTarget) return
          if (correcting) {
            const base =
              correctionDraft?.sets[numberSheetTarget.set.id]?.values ??
              numberSheetTarget.set.actual
            updateCorrectionSet(numberSheetTarget.set.id, {
              values: { ...base, [field]: nextValue },
            })
            return
          }
          const base = drafts[numberSheetTarget.set.id] ?? numberSheetTarget.set.target
          setValue(numberSheetTarget.set.id, { ...base, [field]: nextValue })
        }}
        onClose={() => setNumberSheet(null)}
      />
      <WorkoutDateDialog
        key={
          dateDialogOpen && !open ? `date-open-${session.id}-${session.startedAt}` : 'date-closed'
        }
        open={dateDialogOpen && !open}
        target={
          !open
            ? {
                id: session.id,
                name: session.name,
                status: session.status,
                startedAt: session.startedAt,
                quickLogged: session.quickLogged,
                version: session.version,
              }
            : undefined
        }
        onClose={() => setDateDialogOpen(false)}
        onUpdated={(updated, newDate) => {
          setDateDialogOpen(false)
          syncServerClock(updated)
          queueRef.current?.updateServerSession(updated)
          syncReturnToDate(newDate)
        }}
      />
    </>
  )
}

function CadenceTrack({
  sets,
  currentSetId,
  label,
}: {
  sets: { set: WorkoutSet }[]
  currentSetId?: string
  label: string
}) {
  const settled = sets.filter(({ set }) => !['PENDING', 'RUNNING'].includes(set.status)).length
  const ratio = sets.length > 0 ? settled / sets.length : 0
  if (sets.length > 0 && sets.length <= 24) {
    return (
      <ol className={styles.cadenceSegments} aria-label={label}>
        {sets.map(({ set }) => (
          <li
            key={set.id}
            className={styles.cadenceSegment}
            data-status={set.status}
            data-current={set.id === currentSetId || undefined}
          />
        ))}
      </ol>
    )
  }
  return (
    <svg
      className={styles.cadenceSvg}
      viewBox="0 0 100 4"
      preserveAspectRatio="none"
      role="img"
      aria-label={label}
    >
      <line className={styles.cadenceSvgTrack} x1="0" y1="2" x2="100" y2="2" />
      <line
        className={styles.cadenceSvgValue}
        x1="0"
        y1="2"
        x2="100"
        y2="2"
        pathLength={1}
        strokeDasharray={1}
        strokeDashoffset={1 - ratio}
      />
    </svg>
  )
}

function WorkoutBattleReport({
  exercises,
  contextExercises,
  quickLogged,
  report,
  reportLoading,
  aiReportRef,
  aiReportStatus,
  aiReport,
  aiReportLoaded,
  aiReportStarting,
  fastAiEnabled,
  onGenerateAiReport,
}: {
  exercises: readonly WorkoutItem[]
  contextExercises: readonly ContextExercise[]
  quickLogged?: boolean
  report?: WorkoutReport
  reportLoading: boolean
  aiReportRef: React.RefObject<HTMLDivElement | null>
  aiReportStatus: WorkoutAiReportStatus
  aiReport: WorkoutAiReport | null
  aiReportLoaded: boolean
  aiReportStarting: boolean
  fastAiEnabled: boolean
  onGenerateAiReport: () => void
}) {
  const { t } = useTranslation('training')
  const locale = getLocale()
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })
  const exerciseById = new Map(exercises.map((item) => [item.exerciseId, item]))
  const showAiReportBlock =
    !!report &&
    report.status !== 'ABANDONED' &&
    report.completedSets > 0 &&
    !quickLogged &&
    !report.quickLogged

  return (
    <section className={styles.reportSection} aria-labelledby="workout-report-title">
      <div className={styles.reportHeader}>
        <h2 id="workout-report-title">{t(($) => $.report.title)}</h2>
      </div>
      <LoadingRegion
        pending={reportLoading && !report}
        label={t(($) => $.report.loading)}
        fallback={
          <div className={styles.reportSkeleton} aria-hidden="true">
            <Skeleton />
            <Skeleton />
          </div>
        }
      >
        {report && (
          <div className={styles.reportGrid}>
            <dl className={styles.reportMetrics}>
              <div>
                <dt>
                  <GlossaryText text={t(($) => $.report.effectiveSets)} />
                </dt>
                <dd>
                  <strong className={styles.reportFigure}>{report.effectiveSets}</strong>
                  <span> / {report.completedSets}</span>
                </dd>
              </div>
              <div>
                <dt>{t(($) => $.report.totalVolume)}</dt>
                <dd>
                  <strong className={styles.reportFigure}>
                    {number.format(report.totalVolumeKg)}
                  </strong>
                  <span className={styles.reportUnit}>{t(($) => $.kg)}</span>
                </dd>
              </div>
              <div>
                <dt>{t(($) => $.report.activeTime)}</dt>
                <dd>
                  <strong
                    className={styles.reportFigure}
                    data-untimed={quickLogged || report.quickLogged || undefined}
                    aria-label={
                      quickLogged || report.quickLogged ? t(($) => $.quickLog.untimed) : undefined
                    }
                  >
                    {quickLogged || report.quickLogged ? '—' : timerLabel(report.activeSeconds)}
                  </strong>
                </dd>
              </div>
            </dl>

            {showAiReportBlock && (
              <WorkoutAiReportCard
                id="ai-report"
                cardRef={aiReportRef}
                status={aiReportStatus}
                report={aiReport}
                loaded={aiReportLoaded}
                starting={aiReportStarting}
                fastAiEnabled={fastAiEnabled}
                contextExercises={contextExercises}
                onGenerate={onGenerateAiReport}
              />
            )}

            <div className={styles.prBlock} data-empty={report.prs.length === 0 || undefined}>
              <h3>
                <GlossaryText text={t(($) => $.report.prsTitle)} />
              </h3>
              {report.prs.length > 0 ? (
                <ul className={styles.prList}>
                  {report.prs.map((pr) => {
                    const matchedExercise = exerciseById.get(pr.exerciseId)
                    const displayName = matchedExercise
                      ? exerciseName(matchedExercise, locale)
                      : pr.exerciseName
                    return (
                      <li key={`${pr.setId}-${pr.kind}`} className={styles.prItem}>
                        <span className={styles.prKind}>
                          <GlossaryText text={t(($) => $.report.prKinds[pr.kind])} />
                        </span>
                        <strong className={styles.prExercise}>
                          <ExerciseTerm
                            exerciseId={pr.exerciseId}
                            snapshot={matchedExercise?.snapshot}
                          >
                            {displayName}
                          </ExerciseTerm>
                        </strong>
                        <span className={styles.prValue}>
                          {pr.previousValue !== null
                            ? t(($) => $.report.prUpgrade, {
                                prev: number.format(pr.previousValue),
                                next: number.format(pr.newValue),
                              })
                            : t(($) => $.report.prFirst, {
                                next: number.format(pr.newValue),
                              })}
                        </span>
                      </li>
                    )
                  })}
                </ul>
              ) : (
                <p className={styles.muted}>
                  <GlossaryText text={t(($) => $.report.noPrs)} />
                </p>
              )}
            </div>

            <MuscleDistributionChart
              compact
              title={t(($) => $.report.musclesTitle)}
              unitLabel={t(($) => $.setsUnit)}
              emptyLabel={t(($) => $.report.musclesEmpty)}
              totalOverride={report.effectiveSets}
              primaryLegendLabel={t(($) => $.report.primaryLegend)}
              secondaryLegendLabel={t(($) => $.report.secondaryLegend)}
              items={report.muscleSets.map((entry) => ({
                key: entry.muscle,
                label: muscleDisplayName(entry.muscle, t),
                primarySets: entry.primarySets,
                secondarySets: entry.secondarySets,
              }))}
            />
          </div>
        )}
      </LoadingRegion>
    </section>
  )
}

function SetTypePicker({
  setNumber,
  setType,
  disabled,
  onSelect,
}: {
  setNumber: number
  setType: SetType
  disabled: boolean
  onSelect: (nextType: SetType) => void
}) {
  const { t } = useTranslation('training')
  const id = useId()
  const trigger = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const openAtPress = useRef(false)
  const [open, setOpen] = useState(false)

  useEffect(() => {
    if (!open) return
    const closeMenu = () => menu.current?.hidePopover()
    window.addEventListener('scroll', closeMenu, { capture: true, passive: true })
    window.addEventListener('resize', closeMenu)
    return () => {
      window.removeEventListener('scroll', closeMenu, { capture: true })
      window.removeEventListener('resize', closeMenu)
    }
  }, [open])

  function items() {
    return Array.from(
      menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitemradio"]:not(:disabled)') ??
        [],
    )
  }

  function close() {
    menu.current?.hidePopover()
    trigger.current?.focus({ preventScroll: true })
  }

  function show() {
    const panel = menu.current
    const button = trigger.current
    if (!panel || !button || disabled) return
    const rect = button.getBoundingClientRect()
    panel.style.setProperty('--set-type-menu-top', `${rect.bottom + 8}px`)
    panel.style.setProperty('--set-type-menu-left', `${Math.max(8, rect.left)}px`)
    panel.dataset.side = 'bottom'
    panel.showPopover()
    const width = panel.offsetWidth
    const height = panel.offsetHeight
    panel.style.setProperty(
      '--set-type-menu-left',
      `${Math.max(8, Math.min(rect.left, window.innerWidth - width - 8))}px`,
    )
    if (rect.bottom + 8 + height > window.innerHeight - 8) {
      panel.style.setProperty('--set-type-menu-top', `${Math.max(8, rect.top - height - 8)}px`)
      panel.dataset.side = 'top'
    }
  }

  function navigate(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Escape') {
      event.preventDefault()
      close()
      return
    }
    if (event.key === 'Tab') {
      close()
      return
    }
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const available = items()
    if (!available.length) return
    const index = available.indexOf(document.activeElement as HTMLButtonElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? available.length - 1
          : (index + (event.key === 'ArrowDown' ? 1 : -1) + available.length) % available.length
    available[next]?.focus()
  }

  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={styles.setTypeButton}
        data-set-type={setType}
        disabled={disabled}
        aria-haspopup="menu"
        aria-controls={id}
        aria-expanded={open}
        aria-label={t(($) => $.setTypeButton, {
          number: setNumber,
          type: t(($) => $.setTypes[setType]),
        })}
        onPointerDown={() => {
          openAtPress.current = menu.current?.matches(':popover-open') ?? false
        }}
        onPointerCancel={() => {
          openAtPress.current = false
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            openAtPress.current = false
            return
          }
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          show()
        }}
        onClick={() => {
          const wasOpen = openAtPress.current
          openAtPress.current = false
          if (wasOpen || menu.current?.matches(':popover-open')) close()
          else show()
        }}
      >
        <span className={styles.setIndex}>{String(setNumber).padStart(2, '0')}</span>
        {setType !== 'NORMAL' && (
          <span className={styles.setTypeBadge} data-set-type={setType}>
            <span className={styles.setTypeFull}>{t(($) => $.setTypes[setType])}</span>
            <span className={styles.setTypeShort}>{t(($) => $.setTypesShort[setType])}</span>
          </span>
        )}
      </button>
      <div
        ref={menu}
        id={id}
        popover="auto"
        role="menu"
        aria-label={t(($) => $.setTypeSelect)}
        className={styles.setTypeMenu}
        onToggle={(event) => {
          const next = event.currentTarget.matches(':popover-open')
          setOpen(next)
          if (next) items()[0]?.focus({ preventScroll: true })
          else if (event.currentTarget.contains(document.activeElement)) {
            trigger.current?.focus({ preventScroll: true })
          }
        }}
        onKeyDown={navigate}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) menu.current?.hidePopover()
        }}
      >
        {SET_TYPE_CYCLE.map((option) => (
          <button
            key={option}
            type="button"
            role="menuitemradio"
            aria-checked={setType === option}
            className={styles.setTypeMenuItem}
            onClick={() => {
              close()
              if (option !== setType) onSelect(option)
            }}
          >
            <span>{t(($) => $.setTypes[option])}</span>
            {setType === option && <WorkoutIcon kind="check" className={styles.setTypeMenuCheck} />}
          </button>
        ))}
      </div>
    </>
  )
}

function WorkoutValueField({
  label,
  contextLabel,
  unit,
  value,
  min,
  max,
  step,
  disabled,
  onMobileEdit,
  onChange,
}: {
  label: string
  contextLabel: string
  unit: string
  value: number | null
  min: number
  max: number
  step: number
  disabled: boolean
  onMobileEdit?: () => void
  onChange: (value: number | null) => void
}) {
  const [editing, setEditing] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const editor = useRef<HTMLDivElement>(null)
  const restoreFocus = useRef(false)
  useLayoutEffect(() => {
    if (editing || !restoreFocus.current) return
    restoreFocus.current = false
    trigger.current?.focus({ preventScroll: true })
  }, [editing])
  if (!editing)
    return (
      <button
        ref={trigger}
        type="button"
        className={styles.valueTrigger}
        data-empty={value === null ? '' : undefined}
        disabled={disabled}
        aria-label={`${contextLabel} ${value ?? '—'} ${unit}`}
        aria-haspopup="dialog"
        onClick={(event) => {
          if (
            onMobileEdit &&
            typeof window !== 'undefined' &&
            window.matchMedia('(max-width: 767px), (pointer: coarse)').matches
          ) {
            event.currentTarget.focus({ preventScroll: true })
            onMobileEdit()
            return
          }
          setEditing(true)
        }}
      >
        <strong>{value ?? '—'}</strong>
      </button>
    )

  return (
    <div ref={editor} className={styles.valueEditor}>
      <NumberField
        autoOpen
        compact
        label={label}
        aria-label={contextLabel}
        unit={unit}
        value={value ?? ''}
        min={min}
        max={max}
        step={step}
        disabled={disabled}
        onValueChange={(next) => onChange(next === '' ? null : Number(next))}
        onOpenChange={(open) => {
          if (open) return
          const active = document.activeElement
          restoreFocus.current =
            !active || active === document.body || !!editor.current?.contains(active)
          setEditing(false)
        }}
      />
    </div>
  )
}

function RestCountdown({
  seconds,
  targetSeconds,
  busy,
  disabled,
  label,
  onClick,
}: {
  seconds: number
  targetSeconds: number
  busy: boolean
  disabled: boolean
  label: string
  onClick: () => void
}) {
  const progress = targetSeconds > 0 ? Math.min(1, Math.max(0, seconds) / targetSeconds) : 0
  return (
    <Button
      shape="circle"
      className={`${styles.restButton}${seconds < 0 ? ' ' + styles.overtime : ''}`}
      aria-busy={busy}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <svg className={styles.restRing} viewBox="0 0 44 44" aria-hidden="true">
        <circle className={styles.restRingTrack} cx="22" cy="22" r="19.5" />
        <circle
          className={styles.restRingValue}
          data-empty={progress <= 0 ? 'true' : undefined}
          cx="22"
          cy="22"
          r="19.5"
          pathLength={1}
          strokeDasharray={1}
          strokeDashoffset={1 - progress}
        />
      </svg>
      {busy ? (
        <span className={`${styles.spinner} ${styles.restSpinner}`} aria-hidden="true" />
      ) : (
        <strong aria-hidden="true">{shortTimerLabel(seconds)}</strong>
      )}
    </Button>
  )
}

/** Ji App 风格本次训练备注图标：折角便签轮廓配品牌橙折角。 */
function NotesIcon() {
  return (
    <svg className={styles.notesIcon} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <g className={styles.notesPose}>
        <path
          d="M8.5 5.5h10.2l4.8 4.8v16.2a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2v-19a2 2 0 0 1 2-2Z"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path className={styles.notesAccent} d="M18.7 5.5v4.8h4.8l-4.8-4.8Z" fill="currentColor" />
        <path
          className={styles.notesLines}
          d="M11.2 15h9.6M11.2 20h6.6"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}

/** Ji App 风格提示音图标：圆润扬声器轮廓配双色声波与静音斜叉，支持开/关连续过渡。 */
function SoundIcon() {
  return (
    <svg className={styles.soundIcon} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <g className={styles.soundPose}>
        <path
          className={styles.soundBody}
          d="M5.5 13.4a2.2 2.2 0 0 1 2.2-2.2h3.1l5.2-4.3a1.4 1.4 0 0 1 2.3 1.08v16.04a1.4 1.4 0 0 1-2.3 1.08l-5.2-4.3H7.7a2.2 2.2 0 0 1-2.2-2.2v-5.2Z"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <g className={styles.soundWaves}>
          <path
            className={styles.soundWaveInner}
            d="M21.8 12.1a5.4 5.4 0 0 1 0 7.8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            className={styles.soundWaveOuter}
            d="M25.3 9.1a9.8 9.8 0 0 1 0 13.8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </g>
        <g className={styles.soundMute}>
          <path
            className={styles.soundMuteAccent}
            d="M22.2 13l5.4 6"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path d="M27.6 13l-5.4 6" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
        </g>
      </g>
    </svg>
  )
}

/** Ji App 风格震动图标：饱满圆润机身配双层震波与静音斜线，支持开/关震动与连续过渡。 */
function VibrateIcon() {
  return (
    <svg className={styles.vibrateIcon} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <g className={styles.vibratePose}>
        <g className={styles.vibratePhone}>
          <rect
            x="10"
            y="4.8"
            width="12"
            height="22.4"
            rx="3.2"
            stroke="currentColor"
            strokeWidth="2.4"
          />
          <path d="M14.2 23.2h3.6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </g>
        <g className={styles.vibrateWaves}>
          <path
            className={styles.vibrateWaveLeftInner}
            d="M6.4 10.6a9.5 9.5 0 0 0 0 10.8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            className={styles.vibrateWaveLeftOuter}
            d="M3.1 12.8a11 11 0 0 0 0 6.4"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
          <path
            className={styles.vibrateWaveRightInner}
            d="M25.6 10.6a9.5 9.5 0 0 1 0 10.8"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            className={styles.vibrateWaveRightOuter}
            d="M28.9 12.8a11 11 0 0 1 0 6.4"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
          />
        </g>
        <path
          className={styles.vibrateMute}
          d="M6.5 25.5 25.5 6.5"
          pathLength={1}
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
      </g>
    </svg>
  )
}

function WorkoutIcon({
  kind,
  className,
}: {
  kind: 'check' | 'chevron' | 'timer' | 'pause' | 'play' | 'flag'
  className?: string
}) {
  return (
    <svg
      className={`${styles.icon}${className ? ' ' + className : ''}`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === 'check' && <path d="m5 12.5 4.5 4.5L19 7.5" />}
      {kind === 'chevron' && <path d="m7 9.5 5 5 5-5" />}
      {kind === 'timer' && (
        <>
          <circle cx="12" cy="13" r="8" />
          <path d="M12 9v4l2.5 2.5M9.5 3h5" />
        </>
      )}
      {kind === 'pause' && <path d="M9 6.5v11M15 6.5v11" />}
      {kind === 'play' && <path d="M8.5 6.5 17.5 12l-9 5.5v-11Z" />}
      {kind === 'flag' && <path d="M6.5 20V5m0 0h10.5l-2.5 4.25L17 13.5H6.5" />}
    </svg>
  )
}

function TeachingContent({
  exercise,
  label,
  onOpenImage,
}: {
  exercise: WorkoutItem
  label: string
  onOpenImage: (src: string, alt: string) => void
}) {
  const { t } = useTranslation('training')
  const locale = getLocale()
  const snapshot = exercise.snapshot
  const instructions = exerciseLines(exercise, 'instructions', locale)
  const tips = exerciseLines(exercise, 'tips', locale)
  const mistakes = exerciseLines(exercise, 'mistakes', locale)
  const hasAny =
    Boolean(snapshot.media?.length) ||
    instructions.length > 0 ||
    tips.length > 0 ||
    mistakes.length > 0

  return (
    <div className={styles.teachingContent}>
      {!hasAny && <p className={styles.muted}>{t(($) => $.reading.noTutorial)}</p>}
      {!!snapshot.media?.length && (
        <div className={styles.media}>
          {snapshot.media.map((image, index) => {
            const alt = image.caption || t(($) => $.reading.mediaLabel, { number: index + 1 })
            return (
              <figure key={image.path}>
                <button
                  type="button"
                  className={styles.mediaButton}
                  aria-label={t(($) => $.reading.openImage, { caption: alt })}
                  onClick={() => onOpenImage(image.path, `${label}：${alt}`)}
                >
                  <img src={image.path} alt={image.caption} loading="lazy" />
                </button>
                <figcaption>{image.caption}</figcaption>
              </figure>
            )
          })}
        </div>
      )}
      {instructions.length > 0 && (
        <ol className={styles.teachingSteps}>
          {instructions.map((line, index) => (
            <li key={index}>
              <span className={styles.teachingStepIndex} aria-hidden="true">
                <span>{String(index + 1).padStart(2, '0')}</span>
              </span>
              <span className={styles.teachingStepText}>{line}</span>
            </li>
          ))}
        </ol>
      )}
      {(tips.length > 0 || mistakes.length > 0) && (
        <div className={styles.teachingTips}>
          {tips.length > 0 && (
            <section className={styles.teachingTipBlock}>
              <h4>{t(($) => $.reading.tips)}</h4>
              <ul>
                {tips.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </section>
          )}
          {mistakes.length > 0 && (
            <section className={styles.teachingTipBlock} data-note-kind="mistakes">
              <h4>{t(($) => $.reading.mistakes)}</h4>
              <ul>
                {mistakes.map((line, index) => (
                  <li key={index}>{line}</li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
      <TextButtonLink to={'/exercises/' + exercise.exerciseId} className={styles.teachingLink}>
        {exerciseName(exercise, locale)}
        <ArrowIcon direction="up-right" />
      </TextButtonLink>
    </div>
  )
}
