import {
  type FormEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import { describeError, requestJson } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { getLocale } from '@/shared/i18n/i18n'
import { DAY_OF_WEEK_KEYS } from '@/shared/training/weeklySchedule'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { Button } from '@/shared/ui/Button'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { signalFieldError } from '@/shared/ui/fieldFeedbackMotion'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { NumberField } from '@/shared/ui/NumberField'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { type PlanSummary, planPath } from './api'
import { getTrainingProfile, type TrainingProfile, type TrainingProfileUpdate } from './planningApi'
import styles from './PlanningRequirementsForm.module.css'

export type PlanningProfileChange = {
  field: keyof TrainingProfileUpdate
  label: string
  before: string
  after: string
}
export type PlanningSubmission = {
  message: string
  changes: PlanningProfileChange[]
  update: TrainingProfileUpdate
}
export type PlanningPreviewFact = {
  label: string
  value: string
}
export type PlanningPreview = {
  loading: boolean
  facts: PlanningPreviewFact[]
  runway: {
    height: string
    weight: string
    habits: string
    session: string
  }
}

type Props = {
  mode?: 'single' | 'weekly'
  step: number
  busy: boolean
  disabled: boolean
  submitDisabled: boolean
  onStepRequest: (next: number, direction: 1 | -1) => void
  onPreviewChange: (preview: PlanningPreview) => void
  onUserEdit: () => void
  onSubmit: (submission: PlanningSubmission) => void
  onDirtyChange: (dirty: boolean) => void
}

const stepIds = ['body', 'training', 'session'] as const
const durationPresets = [20, 30, 45, 60, 90] as const
const weeklyFrequencies = ['2', '3', '4', '5', '6'] as const

const blank = {
  height: '',
  weight: '',
  goal: '',
  customGoal: '',
  experience: '',
  duration: '',
  minutes: '',
  bodyPart: '',
  location: '',
  customLocation: '',
  limitations: '',
  limitationDetails: '',
  load: 'empty',
  knownWeights: '',
  notes: '',
  weeklyFrequency: '',
  preferredDays: '',
  weeklySplit: '',
  reuseStrategy: 'auto',
}
type Values = typeof blank

const normalized = (value: string | null | undefined) => value?.trim() ?? ''

function focusReveal(box: RefObject<HTMLDivElement | null>) {
  requestAnimationFrame(() => {
    box.current
      ?.querySelector<HTMLElement>('input:not([disabled]), textarea:not([disabled])')
      ?.focus({ preventScroll: true })
  })
}

function toggleBodyPart(current: string, part: string, english: boolean) {
  const tokens = current
    .split(/[、,，]+/)
    .map((item) => item.trim())
    .filter(Boolean)
  const index = tokens.indexOf(part)
  const next = index >= 0 ? tokens.filter((_, i) => i !== index) : [...tokens, part]
  return next.join(english ? ', ' : '、')
}

function OptionGroup({
  label,
  optionalLabel,
  options,
  value,
  onSelect,
  allowDeselect = false,
  groupRef,
  invalid = false,
  describedBy,
  disabled = false,
}: {
  label: string
  optionalLabel?: string
  options: { value: string; label: ReactNode }[]
  value: string
  onSelect: (value: string) => void
  allowDeselect?: boolean
  groupRef?: RefObject<HTMLDivElement | null>
  invalid?: boolean
  describedBy?: string
  disabled?: boolean
}) {
  const labelId = useId()
  return (
    <div className={styles.optionGroup}>
      <div className={styles.groupHeader}>
        <span id={labelId} className={styles.groupLabel}>
          {label}
        </span>
        {optionalLabel && <span className={styles.optionalTag}>{optionalLabel}</span>}
      </div>
      <div
        ref={groupRef}
        className={styles.pillGroup}
        role="group"
        aria-labelledby={labelId}
        aria-invalid={invalid || undefined}
        aria-describedby={describedBy}
      >
        {options.map((option) => {
          const selected = value === option.value
          return (
            <Button
              key={option.value}
              type="button"
              width="compact"
              motion="expand"
              className={styles.optionPill}
              aria-pressed={selected}
              disabled={disabled}
              onClick={() => onSelect(allowDeselect && selected ? '' : option.value)}
            >
              <span className={styles.pillDot} aria-hidden="true" />
              <span className={styles.pillLabel}>{option.label}</span>
            </Button>
          )
        })}
      </div>
    </div>
  )
}

function ConditionalReveal({
  open,
  disabled,
  boxRef,
  children,
}: {
  open: boolean
  disabled: boolean
  boxRef?: RefObject<HTMLDivElement | null>
  children: ReactNode
}) {
  return (
    <div
      ref={boxRef}
      className={styles.conditionalReveal}
      data-open={open || undefined}
      inert={!open || undefined}
      aria-hidden={!open || undefined}
    >
      <div className={styles.conditionalClip}>
        <fieldset className={styles.conditionalFieldset} disabled={disabled || !open}>
          <div className={styles.conditionalInner}>{children}</div>
        </fieldset>
      </div>
    </div>
  )
}

export function PlanningRequirementsForm({
  mode = 'single',
  step,
  busy,
  disabled,
  submitDisabled,
  onStepRequest,
  onPreviewChange,
  onUserEdit,
  onSubmit,
  onDirtyChange,
}: Props) {
  const { t } = useTranslation('training')
  const [values, setValues] = useState(blank)
  const [initial, setInitial] = useState(blank)
  const [profile, setProfile] = useState<TrainingProfile>()
  const [planCount, setPlanCount] = useState<number>()
  const [loadingProfile, setLoadingProfile] = useState(true)
  const [profileError, setProfileError] = useState<ErrorDescription>()
  const [trackedStep, setTrackedStep] = useState(step)
  const customGoalRef = useRef<HTMLDivElement>(null)
  const customLocationRef = useRef<HTMLDivElement>(null)
  const limitationDetailsRef = useRef<HTMLDivElement>(null)
  const weeklyFrequencyGroupRef = useRef<HTMLDivElement>(null)
  const durationGroupRef = useRef<HTMLDivElement>(null)
  const customDurationRef = useRef<HTMLDivElement>(null)
  const knownWeightsRef = useRef<HTMLDivElement>(null)
  const last = stepIds.length - 1
  const loadLabelId = useId()
  useErrorNotification('ai-training-profile', profileError)
  const fieldErrors = useFieldErrors([
    'heightCm',
    'weightKg',
    'goal',
    'customGoal',
    'experience',
    'weeklyFrequency',
    'duration',
    'minutes',
    'bodyPart',
    'location',
    'customLocation',
    'limitations',
    'limitationDetails',
    'load',
    'knownWeights',
    'notes',
  ])
  if (trackedStep !== step) {
    setTrackedStep(step)
    fieldErrors.clear()
  }
  const set = (key: keyof Values) => (value: string) =>
    setValues((old) => ({ ...old, [key]: value }))
  const goals = useMemo<string[]>(
    () => [
      t(($) => $.ai.requirements.goals.muscle),
      t(($) => $.ai.requirements.goals.strength),
      t(($) => $.ai.requirements.goals.endurance),
      t(($) => $.ai.requirements.goals.fatLoss),
      t(($) => $.ai.requirements.goals.habit),
    ],
    [t],
  )
  const experiences = useMemo(
    () => [
      { value: 'BEGINNER', label: t(($) => $.ai.requirements.experiences.beginner) },
      { value: 'SOME', label: t(($) => $.ai.requirements.experiences.some) },
      { value: 'REGULAR', label: t(($) => $.ai.requirements.experiences.regular) },
    ],
    [t],
  )
  const locations = useMemo(
    () => [
      { value: 'home', label: t(($) => $.ai.requirements.home) },
      { value: 'gym', label: t(($) => $.ai.requirements.gym) },
      { value: 'outdoor', label: t(($) => $.ai.requirements.outdoor) },
      { value: 'other', label: t(($) => $.ai.requirements.other) },
    ],
    [t],
  )
  const limitationOptions = [
    { value: 'none', label: t(($) => $.ai.requirements.noLimitations) },
    { value: 'some', label: t(($) => $.ai.requirements.hasLimitations) },
  ]
  const loadOptions = [
    { value: 'empty', label: t(($) => $.ai.requirements.emptyLoad) },
    { value: 'known', label: t(($) => $.ai.requirements.knownLoad) },
    { value: 'unknown', label: t(($) => $.ai.requirements.unknown) },
  ]
  const bodyPartOptions = [
    t(($) => $.ai.guide.bodyParts.fullBody),
    t(($) => $.ai.guide.bodyParts.upper),
    t(($) => $.ai.guide.bodyParts.lower),
    t(($) => $.ai.guide.bodyParts.chest),
    t(($) => $.ai.guide.bodyParts.back),
    t(($) => $.ai.guide.bodyParts.shoulders),
    t(($) => $.ai.guide.bodyParts.core),
  ]
  const stepTitles = [
    t(($) => $.ai.guide.steps.body),
    t(($) => $.ai.guide.steps.training),
    mode === 'weekly' ? t(($) => $.ai.guide.steps.weekly) : t(($) => $.ai.guide.steps.session),
  ]
  const stepHints = [
    t(($) => $.ai.guide.bodyHint),
    t(($) => $.ai.guide.trainingHint),
    mode === 'weekly' ? t(($) => $.ai.guide.weeklyHint) : t(($) => $.ai.guide.sessionHint),
  ]
  const splitOptions = useMemo(
    () => [
      { value: 'auto', label: t(($) => $.ai.guide.weekly.splits.auto) },
      { value: 'full_body', label: t(($) => $.ai.guide.weekly.splits.fullBody) },
      { value: 'upper_lower', label: t(($) => $.ai.guide.weekly.splits.upperLower) },
      { value: 'ppl', label: t(($) => $.ai.guide.weekly.splits.ppl) },
      { value: 'bro', label: t(($) => $.ai.guide.weekly.splits.bro) },
    ],
    [t],
  )
  const reuseOptions = useMemo(
    () => [
      { value: 'auto', label: t(($) => $.ai.guide.weekly.reuseOptions.auto) },
      { value: 'reuse', label: t(($) => $.ai.guide.weekly.reuseOptions.reuse) },
      { value: 'new', label: t(($) => $.ai.guide.weekly.reuseOptions.new) },
    ],
    [t],
  )
  const dirty = (Object.keys(blank) as (keyof Values)[]).some((key) => values[key] !== initial[key])

  useEffect(() => {
    onDirtyChange(dirty)
  }, [dirty, onDirtyChange])

  // Saved profile prefills the form; fields the user already touched are kept.
  useEffect(() => {
    const controller = new AbortController()
    getTrainingProfile(controller.signal)
      .then((value) => {
        if (controller.signal.aborted) return
        setProfile(value)
        setLoadingProfile(false)
        const goal = value.trainingGoal?.trim() ?? ''
        const location = value.trainingLocation?.trim() ?? ''
        const limitations = value.trainingLimitations?.trim() ?? ''
        const preset = locations.find(
          (option) => option.value !== 'other' && option.label === location,
        )
        const filled: Partial<Values> = {
          height: value.heightCm?.toString() ?? '',
          weight: value.weightKg?.toString() ?? '',
        }
        if (goal) {
          if (goals.includes(goal)) filled.goal = goal
          else Object.assign(filled, { goal: 'other', customGoal: goal })
        }
        if (value.trainingExperience) filled.experience = value.trainingExperience
        if (location) {
          if (preset) filled.location = preset.value
          else Object.assign(filled, { location: 'other', customLocation: location })
        }
        if (limitations)
          Object.assign(filled, { limitations: 'some', limitationDetails: limitations })
        setInitial({ ...blank, ...filled })
        setValues((old) => {
          const next = { ...old }
          for (const key of Object.keys(filled) as (keyof Values)[])
            if (old[key] === blank[key]) next[key] = filled[key] ?? ''
          return next
        })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setLoadingProfile(false)
        setProfileError(describeError(error))
      })
    requestJson<PlanSummary[]>(planPath(), { signal: controller.signal })
      .then((list) => {
        if (!controller.signal.aborted) setPlanCount(list.length)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [goals, locations])

  const preview = useMemo<PlanningPreview>(() => {
    const heightText = values.height.trim()
    const weightText = values.weight.trim()
    const goalBrief = values.goal === 'other' ? values.customGoal.trim() : values.goal
    const experienceBrief =
      experiences.find((option) => option.value === values.experience)?.label ?? ''
    const locationBrief =
      values.location === 'other'
        ? values.customLocation.trim()
        : (locations.find((option) => option.value === values.location)?.label ?? '')
    const limitationsBrief =
      values.limitations === 'none'
        ? t(($) => $.ai.guide.noLimitationsShort)
        : values.limitations === 'some'
          ? values.limitationDetails.trim() || t(($) => $.ai.guide.hasLimitationsShort)
          : ''
    const durationBrief =
      values.duration === ''
        ? ''
        : values.duration === 'unknown'
          ? t(($) => $.ai.requirements.unknown)
          : values.duration === 'custom'
            ? values.minutes.trim()
              ? t(($) => $.ai.requirements.minutesValue, { count: Number(values.minutes.trim()) })
              : ''
            : t(($) => $.ai.requirements.minutesValue, { count: Number(values.duration) })
    const bodyPartBrief = values.bodyPart.trim()
    const loadBrief =
      values.load === 'known'
        ? values.knownWeights.trim() || t(($) => $.ai.requirements.knownLoad)
        : values.load === 'unknown'
          ? t(($) => $.ai.requirements.unknown)
          : t(($) => $.ai.requirements.emptyLoad)
    const showLoad = step === 2 || values.load !== 'empty'
    const notesBrief = values.notes.trim()
    const weeklyFreqBrief = values.weeklyFrequency
      ? t(($) => $.ai.guide.weekly.frequencyValue, { count: Number(values.weeklyFrequency) })
      : ''
    const preferredDayNumbers = values.preferredDays
      .split(',')
      .map(Number)
      .filter((n) => n >= 1 && n <= 7)
    const preferredDaysBrief = preferredDayNumbers
      .map((dow) => t(($) => $.weekly.dayShort[DAY_OF_WEEK_KEYS[dow - 1]]))
      .join('·')
    const splitBrief =
      splitOptions.find((option) => option.value === values.weeklySplit)?.label ?? ''
    return {
      loading: loadingProfile,
      facts: [
        { label: t(($) => $.ai.requirements.height), value: heightText ? heightText + ' cm' : '' },
        { label: t(($) => $.ai.requirements.weight), value: weightText ? weightText + ' kg' : '' },
        { label: t(($) => $.ai.requirements.goal), value: goalBrief },
        { label: t(($) => $.ai.requirements.experience), value: experienceBrief },
        { label: t(($) => $.ai.requirements.location), value: locationBrief },
        { label: t(($) => $.ai.requirements.limitations), value: limitationsBrief },
        ...(mode === 'weekly'
          ? [
              { label: t(($) => $.ai.guide.weekly.frequency), value: weeklyFreqBrief },
              { label: t(($) => $.ai.guide.weekly.preferredDays), value: preferredDaysBrief },
              { label: t(($) => $.ai.guide.weekly.split), value: splitBrief },
            ]
          : []),
        { label: t(($) => $.ai.requirements.duration), value: durationBrief },
        ...(mode === 'single'
          ? [{ label: t(($) => $.ai.requirements.bodyPart), value: bodyPartBrief }]
          : []),
        { label: t(($) => $.ai.requirements.load), value: showLoad ? loadBrief : '' },
        { label: t(($) => $.ai.requirements.notes), value: notesBrief },
      ],
      runway: {
        height: heightText,
        weight: weightText,
        habits: [goalBrief, experienceBrief, locationBrief, limitationsBrief]
          .filter(Boolean)
          .join(' · '),
        session:
          mode === 'weekly'
            ? [weeklyFreqBrief, preferredDaysBrief, durationBrief].filter(Boolean).join(' · ')
            : [durationBrief, bodyPartBrief, showLoad ? loadBrief : ''].filter(Boolean).join(' · '),
      },
    }
  }, [experiences, loadingProfile, locations, mode, splitOptions, step, t, values])

  useEffect(() => {
    onPreviewChange(preview)
  }, [preview, onPreviewChange])

  function goNext(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (disabled || loadingProfile) return
    fieldErrors.clear()
    if (step === last && mode === 'weekly' && !values.weeklyFrequency) {
      fieldErrors.set('weeklyFrequency', { kind: 'local', key: 'required' })
      if (weeklyFrequencyGroupRef.current) signalFieldError(weeklyFrequencyGroupRef.current)
      weeklyFrequencyGroupRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
      return
    }
    if (step === last && !values.duration) {
      fieldErrors.set('duration', { kind: 'local', key: 'required' })
      if (durationGroupRef.current) signalFieldError(durationGroupRef.current)
      durationGroupRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
      return
    }
    if (!event.currentTarget.reportValidity()) return
    if (step < last) {
      onStepRequest(step + 1, 1)
      return
    }
    onSubmit(submission())
  }

  function submission(): PlanningSubmission {
    const v = values
    const optionLabel = (options: { value: string; label: string }[], value: string) =>
      options.find((option) => option.value === value)?.label ?? ''
    const goal = v.goal === 'other' ? v.customGoal.trim() : v.goal
    const location =
      v.location === 'other' ? v.customLocation.trim() : optionLabel(locations, v.location)
    const limitation =
      v.limitations === 'some'
        ? v.limitationDetails.trim()
        : optionLabel(limitationOptions, v.limitations)
    const pending: string[] = []
    const english = getLocale() !== 'zh-CN'
    const separator = english ? ', ' : '、'
    const lines: string[] = [
      mode === 'weekly' ? t(($) => $.ai.agentWeeklyStart) : t(($) => $.ai.agentStart),
    ]
    const section = (title: string, items: string[]) => {
      if (!items.length) return
      lines.push('', title, ...items)
    }
    const item = (label: string, value: string) => '- ' + label + (english ? ': ' : '：') + value

    const body: string[] = []
    if (v.height.trim())
      body.push(
        item(
          t(($) => $.ai.requirements.height),
          v.height.trim() + ' cm',
        ),
      )
    if (v.weight.trim())
      body.push(
        item(
          t(($) => $.ai.requirements.weight),
          v.weight.trim() + ' kg',
        ),
      )
    section(
      t(($) => $.ai.guide.steps.body),
      body,
    )

    const training: string[] = []
    if (goal)
      training.push(
        item(
          t(($) => $.ai.requirements.goal),
          goal,
        ),
      )
    if (v.experience)
      training.push(
        item(
          t(($) => $.ai.requirements.experience),
          optionLabel(experiences, v.experience),
        ),
      )
    if (location)
      training.push(
        item(
          t(($) => $.ai.requirements.location),
          location,
        ),
      )
    if (limitation)
      training.push(
        item(
          t(($) => $.ai.requirements.limitations),
          limitation,
        ),
      )
    section(
      t(($) => $.ai.guide.steps.training),
      training,
    )

    const session: string[] = []
    if (mode === 'weekly') {
      session.push(
        item(
          t(($) => $.ai.guide.weekly.frequency),
          t(($) => $.ai.guide.weekly.frequencyValue, { count: Number(v.weeklyFrequency) }),
        ),
      )
      const preferredDayNumbers = v.preferredDays
        .split(',')
        .map(Number)
        .filter((n) => n >= 1 && n <= 7)
      if (preferredDayNumbers.length > 0) {
        session.push(
          item(
            t(($) => $.ai.guide.weekly.preferredDays),
            preferredDayNumbers
              .map((dow) => t(($) => $.weekly.days[DAY_OF_WEEK_KEYS[dow - 1]]))
              .join(separator),
          ),
        )
      }
      if (v.weeklySplit) {
        session.push(
          item(
            t(($) => $.ai.guide.weekly.split),
            optionLabel(splitOptions, v.weeklySplit),
          ),
        )
      }
    }
    if (v.duration === 'unknown') pending.push(t(($) => $.ai.requirements.duration))
    else
      session.push(
        item(
          t(($) => $.ai.requirements.duration),
          t(($) => $.ai.requirements.minutesValue, {
            count: Number(v.duration === 'custom' ? v.minutes : v.duration),
          }),
        ),
      )
    if (mode === 'single' && v.bodyPart.trim())
      session.push(
        item(
          t(($) => $.ai.requirements.bodyPart),
          v.bodyPart.trim(),
        ),
      )
    if (mode === 'weekly') {
      session.push(
        item(
          t(($) => $.ai.guide.weekly.reuseLabel),
          optionLabel(reuseOptions, v.reuseStrategy),
        ),
      )
      if (planCount != null) {
        session.push(
          item(
            t(($) => $.ai.guide.weekly.capacityLabel),
            t(($) => $.ai.guide.weekly.capacityValue, { used: planCount }),
          ),
        )
      }
    }
    if (v.load === 'unknown') pending.push(t(($) => $.ai.requirements.load))
    else if (v.load === 'known') {
      session.push(
        item(
          t(($) => $.ai.requirements.load),
          t(($) => $.ai.requirements.knownLoad),
        ),
      )
      session.push(
        item(
          t(($) => $.ai.requirements.knownWeights),
          v.knownWeights.trim(),
        ),
      )
    } else {
      session.push(
        item(
          t(($) => $.ai.requirements.load),
          t(($) => $.ai.requirements.emptyLoad),
        ),
      )
    }
    if (v.notes.trim())
      session.push(
        item(
          t(($) => $.ai.requirements.notes),
          v.notes.trim(),
        ),
      )
    section(
      mode === 'weekly' ? t(($) => $.ai.guide.steps.weekly) : t(($) => $.ai.guide.steps.session),
      session,
    )

    if (pending.length)
      lines.push(
        '',
        t(($) => $.ai.guide.pending, { fields: pending.join(separator) }),
      )
    else
      lines.push(
        '',
        t(($) => $.ai.guide.ready),
      )

    const changes: PlanningProfileChange[] = []
    const update: TrainingProfileUpdate = {}
    if (profile) {
      const unset = t(($) => $.ai.guide.unset)
      const height = v.height.trim()
      if (height && Number(height) !== profile.heightCm) {
        update.heightCm = Number(height)
        changes.push({
          field: 'heightCm',
          label: t(($) => $.ai.requirements.height),
          before: profile.heightCm == null ? unset : profile.heightCm + ' cm',
          after: Number(height) + ' cm',
        })
      }
      const weight = v.weight.trim()
      if (weight && Number(weight) !== profile.weightKg) {
        update.weightKg = Number(weight)
        changes.push({
          field: 'weightKg',
          label: t(($) => $.ai.requirements.weight),
          before: profile.weightKg == null ? unset : profile.weightKg + ' kg',
          after: Number(weight) + ' kg',
        })
      }
      const savedGoal = normalized(profile.trainingGoal)
      if (goal && goal !== savedGoal) {
        update.trainingGoal = goal
        changes.push({
          field: 'trainingGoal',
          label: t(($) => $.ai.requirements.goal),
          before: savedGoal || unset,
          after: goal,
        })
      }
      const savedExperience = profile.trainingExperience ?? ''
      if (v.experience && v.experience !== savedExperience) {
        update.trainingExperience = v.experience as TrainingProfile['trainingExperience']
        changes.push({
          field: 'trainingExperience',
          label: t(($) => $.ai.requirements.experience),
          before: savedExperience ? optionLabel(experiences, savedExperience) : unset,
          after: optionLabel(experiences, v.experience),
        })
      }
      const savedLocation = normalized(profile.trainingLocation)
      if (location && location !== savedLocation) {
        update.trainingLocation = location
        changes.push({
          field: 'trainingLocation',
          label: t(($) => $.ai.requirements.location),
          before: savedLocation || unset,
          after: location,
        })
      }
      const savedLimitations = normalized(profile.trainingLimitations)
      if (v.limitations === 'some' && v.limitationDetails.trim()) {
        if (v.limitationDetails.trim() !== savedLimitations) {
          update.trainingLimitations = v.limitationDetails.trim()
          changes.push({
            field: 'trainingLimitations',
            label: t(($) => $.ai.requirements.limitations),
            before: savedLimitations || unset,
            after: v.limitationDetails.trim(),
          })
        }
      } else if (v.limitations === 'none' && savedLimitations) {
        update.trainingLimitations = null
        changes.push({
          field: 'trainingLimitations',
          label: t(($) => $.ai.requirements.limitations),
          before: savedLimitations,
          after: t(($) => $.ai.requirements.noLimitations),
        })
      }
    }

    return { message: lines.join('\n'), changes, update }
  }

  const english = getLocale() !== 'zh-CN'
  const showPrefilled =
    !loadingProfile &&
    profile?.heightCm != null &&
    profile?.weightKg != null &&
    values.height === initial.height &&
    values.weight === initial.weight &&
    values.height !== '' &&
    values.weight !== ''

  const activeBodyParts = useMemo(
    () =>
      new Set(
        values.bodyPart
          .split(/[、,，]+/)
          .map((item) => item.trim())
          .filter(Boolean),
      ),
    [values.bodyPart],
  )

  const goalOptions = [
    ...goals.map((goal) => ({ value: goal, label: goal })),
    { value: 'other', label: t(($) => $.ai.requirements.other) },
  ]
  const durationOptions = [
    ...durationPresets.map((minutes) => ({
      value: String(minutes),
      label: (
        <span className={styles.durationValue}>
          <span className={styles.durationNumber}>{minutes}</span>
          <span className={styles.durationUnit}>{t(($) => $.ai.guide.minutesShort)}</span>
        </span>
      ),
    })),
    { value: 'custom', label: t(($) => $.ai.requirements.customDuration) },
    { value: 'unknown', label: t(($) => $.ai.requirements.unknown) },
  ]

  return (
    <>
      <div className={styles.panelHeading}>
        <div className={styles.headingRow}>
          {step > 0 && (
            <Button
              type="button"
              motion="rise"
              className={styles.backAction}
              disabled={disabled || busy}
              onClick={() => {
                fieldErrors.clear()
                onStepRequest(step - 1, -1)
              }}
            >
              <ArrowButtonContent direction="left" label={t(($) => $.ai.guide.previous)} />
            </Button>
          )}
          <h2 className={styles.stepTitle}>{stepTitles[step]}</h2>
        </div>
        <span className={styles.stepLabel} aria-hidden="true">
          <span className={styles.currentStep}>{step + 1}</span>
          <span>/ {stepIds.length}</span>
        </span>
      </div>
      <div className={styles.stepIntro}>
        <p>{stepHints[step]}</p>
        {step === 0 && showPrefilled && (
          <span className={styles.prefilledTag}>{t(($) => $.ai.guide.prefilled)}</span>
        )}
      </div>

      <form
        key={step}
        className={styles.form}
        onChangeCapture={onUserEdit}
        onInputCapture={fieldErrors.onInput}
        onInvalidCapture={fieldErrors.onInvalid}
        onSubmit={goNext}
        aria-busy={busy || undefined}
      >
        <fieldset className={styles.fields} disabled={disabled}>
          {step === 0 && (
            <LoadingRegion
              pending={loadingProfile}
              label={t(($) => $.ai.guide.profileLoading)}
              fallback={
                <div className={styles.fields} aria-hidden="true">
                  <div className={styles.skeletonField}>
                    <Skeleton shape="rectangle" />
                  </div>
                  <div className={styles.skeletonField}>
                    <Skeleton shape="rectangle" />
                  </div>
                </div>
              }
            >
              <div className={styles.field}>
                <NumberField
                  required
                  label={t(($) => $.ai.requirements.height)}
                  unit="cm"
                  min="1"
                  max="300"
                  step="1"
                  pickerDefaultValue={170}
                  value={values.height}
                  onValueChange={(value) => {
                    onUserEdit()
                    set('height')(value)
                    fieldErrors.clear('heightCm')
                  }}
                  {...fieldErrors.props('heightCm')}
                />
                <FieldFeedback name="heightCm" error={fieldErrors.fields.heightCm} />
              </div>
              <div className={styles.field}>
                <NumberField
                  required
                  label={t(($) => $.ai.requirements.weight)}
                  unit="kg"
                  min="1"
                  max="1000"
                  step="0.1"
                  pickerDefaultValue={70}
                  value={values.weight}
                  onValueChange={(value) => {
                    onUserEdit()
                    set('weight')(value)
                    fieldErrors.clear('weightKg')
                  }}
                  {...fieldErrors.props('weightKg')}
                />
                <FieldFeedback name="weightKg" error={fieldErrors.fields.weightKg} />
              </div>
            </LoadingRegion>
          )}

          {step === 1 && (
            <>
              <div className={styles.field}>
                <OptionGroup
                  label={t(($) => $.ai.requirements.goal)}
                  optionalLabel={t(($) => $.ai.guide.optional)}
                  options={goalOptions}
                  value={values.goal}
                  allowDeselect
                  onSelect={(next) => {
                    onUserEdit()
                    set('goal')(next)
                    fieldErrors.clear('customGoal')
                    if (next === 'other') focusReveal(customGoalRef)
                  }}
                />
                <ConditionalReveal
                  open={values.goal === 'other'}
                  disabled={disabled}
                  boxRef={customGoalRef}
                >
                  <div className={styles.field}>
                    <FloatingField label={t(($) => $.ai.requirements.customGoal)}>
                      <input
                        required
                        maxLength={200}
                        value={values.customGoal}
                        placeholder={t(($) => $.ai.requirements.goalHint)}
                        onChange={(event) => set('customGoal')(event.target.value)}
                        {...fieldErrors.props('customGoal')}
                      />
                    </FloatingField>
                    <FieldFeedback name="customGoal" error={fieldErrors.fields.customGoal} />
                  </div>
                </ConditionalReveal>
              </div>

              <OptionGroup
                label={t(($) => $.ai.requirements.experience)}
                optionalLabel={t(($) => $.ai.guide.optional)}
                options={experiences}
                value={values.experience}
                allowDeselect
                onSelect={(next) => {
                  onUserEdit()
                  set('experience')(next)
                }}
              />

              <div className={styles.field}>
                <OptionGroup
                  label={t(($) => $.ai.requirements.location)}
                  optionalLabel={t(($) => $.ai.guide.optional)}
                  options={locations}
                  value={values.location}
                  allowDeselect
                  onSelect={(next) => {
                    onUserEdit()
                    set('location')(next)
                    fieldErrors.clear('customLocation')
                    if (next === 'other') focusReveal(customLocationRef)
                  }}
                />
                <ConditionalReveal
                  open={values.location === 'other'}
                  disabled={disabled}
                  boxRef={customLocationRef}
                >
                  <div className={styles.field}>
                    <FloatingField label={t(($) => $.ai.requirements.customLocation)}>
                      <input
                        required
                        maxLength={200}
                        value={values.customLocation}
                        placeholder={t(($) => $.ai.requirements.locationHint)}
                        onChange={(event) => set('customLocation')(event.target.value)}
                        {...fieldErrors.props('customLocation')}
                      />
                    </FloatingField>
                    <FieldFeedback
                      name="customLocation"
                      error={fieldErrors.fields.customLocation}
                    />
                  </div>
                </ConditionalReveal>
              </div>

              <div className={styles.field}>
                <OptionGroup
                  label={t(($) => $.ai.requirements.limitations)}
                  optionalLabel={t(($) => $.ai.guide.optional)}
                  options={limitationOptions}
                  value={values.limitations}
                  allowDeselect
                  onSelect={(next) => {
                    onUserEdit()
                    set('limitations')(next)
                    fieldErrors.clear('limitationDetails')
                    if (next === 'some') focusReveal(limitationDetailsRef)
                  }}
                />
                <ConditionalReveal
                  open={values.limitations === 'some'}
                  disabled={disabled}
                  boxRef={limitationDetailsRef}
                >
                  <div className={styles.field}>
                    <FloatingField label={t(($) => $.ai.requirements.limitationDetails)}>
                      <textarea
                        rows={3}
                        required
                        maxLength={500}
                        value={values.limitationDetails}
                        onChange={(event) => set('limitationDetails')(event.target.value)}
                        {...fieldErrors.props('limitationDetails')}
                      />
                    </FloatingField>
                    <FieldFeedback
                      name="limitationDetails"
                      error={fieldErrors.fields.limitationDetails}
                    />
                  </div>
                </ConditionalReveal>
              </div>
            </>
          )}

          {step === 2 && (
            <>
              {mode === 'weekly' && (
                <>
                  <div className={styles.field}>
                    <OptionGroup
                      label={t(($) => $.ai.guide.weekly.frequency)}
                      options={weeklyFrequencies.map((count) => ({
                        value: count,
                        label: (
                          <span className={styles.durationValue}>
                            <span className={styles.durationNumber}>{count}</span>
                            <span className={styles.durationUnit}>
                              {t(($) => $.ai.guide.weekly.daysUnit)}
                            </span>
                          </span>
                        ),
                      }))}
                      value={values.weeklyFrequency}
                      groupRef={weeklyFrequencyGroupRef}
                      invalid={!!fieldErrors.fields.weeklyFrequency}
                      describedBy={
                        fieldErrors.fields.weeklyFrequency
                          ? 'field-error-weeklyFrequency'
                          : undefined
                      }
                      onSelect={(next) => {
                        onUserEdit()
                        set('weeklyFrequency')(next)
                        fieldErrors.clear('weeklyFrequency')
                      }}
                    />
                    <FieldFeedback
                      name="weeklyFrequency"
                      error={fieldErrors.fields.weeklyFrequency}
                    />
                  </div>

                  <div className={styles.optionGroup}>
                    <div className={styles.groupHeader}>
                      <span className={styles.groupLabel}>
                        {t(($) => $.ai.guide.weekly.preferredDays)}
                      </span>
                      <span className={styles.optionalTag}>{t(($) => $.ai.guide.optional)}</span>
                    </div>
                    <div
                      className={styles.pillGroup}
                      role="group"
                      aria-label={t(($) => $.ai.guide.weekly.preferredDays)}
                    >
                      {DAY_OF_WEEK_KEYS.map((key, index) => {
                        const dow = String(index + 1)
                        const chosen = values.preferredDays.split(',').filter(Boolean)
                        const selected = chosen.includes(dow)
                        return (
                          <Button
                            key={key}
                            type="button"
                            width="compact"
                            motion="expand"
                            className={styles.optionPill}
                            aria-pressed={selected}
                            onClick={() => {
                              onUserEdit()
                              const next = selected
                                ? chosen.filter((item) => item !== dow)
                                : [...chosen, dow].sort((a, b) => Number(a) - Number(b))
                              set('preferredDays')(next.join(','))
                            }}
                          >
                            <span className={styles.pillDot} aria-hidden="true" />
                            <span className={styles.pillLabel}>
                              {t(($) => $.weekly.dayShort[key])}
                            </span>
                          </Button>
                        )
                      })}
                    </div>
                  </div>

                  <OptionGroup
                    label={t(($) => $.ai.guide.weekly.split)}
                    optionalLabel={t(($) => $.ai.guide.optional)}
                    options={splitOptions}
                    value={values.weeklySplit}
                    allowDeselect
                    onSelect={(next) => {
                      onUserEdit()
                      set('weeklySplit')(next)
                    }}
                  />
                </>
              )}

              <div className={styles.field}>
                <OptionGroup
                  label={t(($) => $.ai.requirements.duration)}
                  options={durationOptions}
                  value={values.duration}
                  groupRef={durationGroupRef}
                  invalid={!!fieldErrors.fields.duration}
                  describedBy={fieldErrors.fields.duration ? 'field-error-duration' : undefined}
                  onSelect={(next) => {
                    onUserEdit()
                    set('duration')(next)
                    fieldErrors.clear('duration')
                    fieldErrors.clear('minutes')
                    if (next === 'custom') focusReveal(customDurationRef)
                  }}
                />
                <FieldFeedback name="duration" error={fieldErrors.fields.duration} />
                <ConditionalReveal
                  open={values.duration === 'custom'}
                  disabled={disabled}
                  boxRef={customDurationRef}
                >
                  <div className={styles.field}>
                    <NumberField
                      required
                      label={t(($) => $.ai.requirements.customDuration)}
                      unit={t(($) => $.ai.requirements.minutes)}
                      min="1"
                      max="360"
                      step="1"
                      pickerDefaultValue={45}
                      value={values.minutes}
                      onValueChange={(value) => {
                        onUserEdit()
                        set('minutes')(value)
                        fieldErrors.clear('minutes')
                      }}
                      {...fieldErrors.props('minutes')}
                    />
                    <FieldFeedback name="minutes" error={fieldErrors.fields.minutes} />
                  </div>
                </ConditionalReveal>
              </div>

              {mode === 'single' && (
                <div className={styles.field}>
                  <FloatingField label={t(($) => $.ai.requirements.bodyPart)}>
                    <input
                      maxLength={200}
                      value={values.bodyPart}
                      placeholder={t(($) => $.ai.requirements.bodyPartHint)}
                      onChange={(event) => set('bodyPart')(event.target.value)}
                      {...fieldErrors.props('bodyPart')}
                    />
                  </FloatingField>
                  <FieldFeedback name="bodyPart" error={fieldErrors.fields.bodyPart} />
                  <div
                    className={styles.pillGroup}
                    role="group"
                    aria-label={t(($) => $.ai.requirements.bodyPart)}
                  >
                    {bodyPartOptions.map((part) => {
                      const selected = activeBodyParts.has(part)
                      return (
                        <Button
                          key={part}
                          type="button"
                          width="compact"
                          motion="expand"
                          className={styles.optionPill}
                          aria-pressed={selected}
                          onClick={() => {
                            onUserEdit()
                            set('bodyPart')(toggleBodyPart(values.bodyPart, part, english))
                          }}
                        >
                          <span className={styles.pillDot} aria-hidden="true" />
                          <span className={styles.pillLabel}>{part}</span>
                        </Button>
                      )
                    })}
                  </div>
                </div>
              )}

              {mode === 'weekly' && (
                <OptionGroup
                  label={t(($) => $.ai.guide.weekly.reuseLabel)}
                  optionalLabel={
                    planCount != null
                      ? t(($) => $.ai.guide.weekly.capacityValue, { used: planCount })
                      : undefined
                  }
                  options={reuseOptions}
                  value={values.reuseStrategy}
                  onSelect={(next) => {
                    onUserEdit()
                    set('reuseStrategy')(next)
                  }}
                />
              )}

              <div className={styles.optionGroup}>
                <div className={styles.groupHeader}>
                  <span id={loadLabelId} className={styles.groupLabel}>
                    {t(($) => $.ai.requirements.load)}
                  </span>
                </div>
                <div className={styles.choiceList} role="group" aria-labelledby={loadLabelId}>
                  {loadOptions.map((option) => {
                    const selected = values.load === option.value
                    return (
                      <Button
                        key={option.value}
                        type="button"
                        width="full"
                        motion="fade"
                        className={styles.choiceRow}
                        aria-pressed={selected}
                        onClick={() => {
                          onUserEdit()
                          set('load')(option.value)
                          fieldErrors.clear('knownWeights')
                          if (option.value === 'known') focusReveal(knownWeightsRef)
                        }}
                      >
                        <span className={styles.choiceLabel}>{option.label}</span>
                        <span className={styles.choiceIndicator} aria-hidden="true">
                          <svg viewBox="0 0 16 16" fill="none">
                            <path d="M3.5 8.2 6.5 11.2 12.5 4.8" pathLength={1} />
                          </svg>
                        </span>
                      </Button>
                    )
                  })}
                </div>
                <ConditionalReveal
                  open={values.load === 'known'}
                  disabled={disabled}
                  boxRef={knownWeightsRef}
                >
                  <div className={styles.field}>
                    <FloatingField label={t(($) => $.ai.requirements.knownWeights)}>
                      <textarea
                        rows={3}
                        required
                        maxLength={500}
                        value={values.knownWeights}
                        placeholder={t(($) => $.ai.requirements.knownWeightsHint)}
                        onChange={(event) => set('knownWeights')(event.target.value)}
                        {...fieldErrors.props('knownWeights')}
                      />
                    </FloatingField>
                    <FieldFeedback name="knownWeights" error={fieldErrors.fields.knownWeights} />
                  </div>
                </ConditionalReveal>
              </div>

              <div className={styles.field}>
                <FloatingField label={t(($) => $.ai.requirements.notes)}>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={values.notes}
                    placeholder={t(($) => $.ai.requirements.notesHint)}
                    onChange={(event) => set('notes')(event.target.value)}
                    {...fieldErrors.props('notes')}
                  />
                </FloatingField>
                <FieldFeedback name="notes" error={fieldErrors.fields.notes} />
              </div>
            </>
          )}
        </fieldset>

        <LoadingButton
          type="submit"
          width="full"
          className={styles.submitButton}
          busy={busy && step === last}
          busyLabel={t(($) => $.ai.guide.sending)}
          disabled={submitDisabled || loadingProfile}
        >
          <ArrowButtonContent
            direction="right"
            strokeWidth="2.4"
            label={step === last ? t(($) => $.ai.guide.send) : t(($) => $.ai.guide.next)}
          />
        </LoadingButton>
      </form>
    </>
  )
}
