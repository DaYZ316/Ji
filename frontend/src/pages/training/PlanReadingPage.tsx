import { type MouseEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { AiEditButton } from '@/shared/jio/aiEdit/AiEditButton'
import { BackLink } from '@/shared/ui/BackLink'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { ImageViewer } from '@/shared/ui/ImageViewer'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { TextButton } from '@/shared/ui/TextButton'
import type { ContextExercise } from '@/shared/ui/glossary/exerciseMatcher'
import { GlossaryTerm } from '@/shared/ui/glossary/GlossaryTerm'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { formatDate, formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import type { RecordType } from '@/shared/exercises/catalog'
import { sourceLink } from '@/shared/exercises/api'
import { ExerciseCreditsDisclosure } from '@/shared/exercises/ExerciseCreditsDisclosure'
import { workoutRoute } from '@/shared/training/currentWorkout'
import { type Plan, type PlanItem, type SetType, planPath } from './api'
import { ExerciseGuideButton, ExerciseGuideOverlay } from './ExerciseGuide'
import { exerciseLines, exerciseName } from './exerciseName'
import {
  collectExerciseCredits,
  countTutorialParts,
  dedupeLabels,
  isPlanLastSet,
  padded,
  summarizePlanReading,
} from './planReadingModel'
import { historyLocation } from './historyCalendar'
import { QuickLogWorkoutDialog } from './QuickLogWorkoutDialog'
import { planPreviewLocation } from './planRoutes'
import { type ReadingMode, useReadingNavigation } from './useReadingNavigation'
import { usePlanWorkout } from './usePlanWorkout'
import { useTrainingResource } from './useTrainingResource'
import { type ValueField, valueFields } from './values'
import { RecordLabel } from './ValuesFields'
import styles from './PlanReadingPage.module.css'

type TrainingT = ReturnType<typeof useTranslation<'training'>>['t']
type HandoffDirection = 'forward' | 'backward' | 'none'
type ViewerImage = { src: string; alt: string; open: boolean }

function muscleLabel(code: string, t: TrainingT) {
  switch (code) {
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
      return code
  }
}

function equipmentLabel(code: string, t: TrainingT) {
  switch (code) {
    case 'BARBELL':
      return t(($) => $.equipment.BARBELL)
    case 'DUMBBELL':
      return t(($) => $.equipment.DUMBBELL)
    case 'CABLE':
      return t(($) => $.equipment.CABLE)
    case 'SMITH':
      return t(($) => $.equipment.SMITH)
    case 'MACHINE':
      return t(($) => $.equipment.MACHINE)
    case 'BODYWEIGHT':
      return t(($) => $.equipment.BODYWEIGHT)
    case 'KETTLEBELL':
      return t(($) => $.equipment.KETTLEBELL)
    case 'BAND':
      return t(($) => $.equipment.BAND)
    case 'BENCH':
      return t(($) => $.equipment.BENCH)
    case 'PULL_UP_BAR':
      return t(($) => $.equipment.PULL_UP_BAR)
    case 'PARALLETTES':
      return t(($) => $.equipment.PARALLETTES)
    case 'RINGS':
      return t(($) => $.equipment.RINGS)
    case 'SUSPENSION':
      return t(($) => $.equipment.SUSPENSION)
    case 'MEDICINE_BALL':
      return t(($) => $.equipment.MEDICINE_BALL)
    case 'STABILITY_BALL':
      return t(($) => $.equipment.STABILITY_BALL)
    case 'AB_WHEEL':
      return t(($) => $.equipment.AB_WHEEL)
    case 'FOAM_ROLLER':
      return t(($) => $.equipment.FOAM_ROLLER)
    case 'BOX':
      return t(($) => $.equipment.BOX)
    case 'CARDIO_MACHINE':
      return t(($) => $.equipment.CARDIO_MACHINE)
    case 'ROPE':
      return t(($) => $.equipment.ROPE)
    case 'LANDMINE':
      return t(($) => $.equipment.LANDMINE)
    case 'TRAP_BAR':
      return t(($) => $.equipment.TRAP_BAR)
    case 'PLATE':
      return t(($) => $.equipment.PLATE)
    case 'EZ_BAR':
      return t(($) => $.equipment.EZ_BAR)
    case 'OTHER':
      return t(($) => $.equipment.OTHER)
    case 'UNKNOWN':
      return t(($) => $.equipment.UNKNOWN)
    default:
      return code
  }
}

function setTypeLabel(setType: SetType, t: TrainingT) {
  switch (setType) {
    case 'NORMAL':
      return t(($) => $.setTypes.NORMAL)
    case 'WARMUP':
      return t(($) => $.setTypes.WARMUP)
    case 'DROP':
      return t(($) => $.setTypes.DROP)
    case 'FAILURE':
      return t(($) => $.setTypes.FAILURE)
  }
}

function scrollElementIntoReadingView(element: HTMLElement | null) {
  if (!element) return
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const margin = Number.parseFloat(getComputedStyle(element).scrollMarginTop) || 0
  const top = Math.max(0, element.getBoundingClientRect().top + window.scrollY - margin)
  window.scrollTo({ top, behavior: reduced ? 'instant' : 'smooth' })
}

function fieldColumnMeta(field: ValueField, recordType: RecordType, t: TrainingT) {
  switch (field) {
    case 'weight':
      return {
        label: recordType === 'ASSISTED_REPS' ? t(($) => $.assistance) : t(($) => $.weight),
        unit: t(($) => $.kg),
      }
    case 'reps':
      return { label: t(($) => $.reps), unit: t(($) => $.times) }
    case 'durationSeconds':
      return { label: t(($) => $.duration), unit: t(($) => $.seconds) }
    case 'distanceMeters':
      return { label: t(($) => $.distance), unit: t(($) => $.meters) }
  }
}

export function PlanReadingPage() {
  const { id = '' } = useParams()
  const { t } = useTranslation('training')
  const resource = useTrainingResource<Plan>(planPath(id))
  return (
    <Shell wide hideMobileNavigation>
      {resource.data ? (
        <PlanReading key={id} plan={resource.data} />
      ) : (
        <div className={styles.loadingShell}>
          <BackLink to={planPreviewLocation(id)} label={t(($) => $.back)} />
          {!resource.loaded && <ReadingSkeleton label={t(($) => $.loadingPlan)} />}
        </div>
      )}
    </Shell>
  )
}

function ReadingSkeleton({ label }: { label: string }) {
  const reveal = useReveal<HTMLDivElement>()
  return (
    <LoadingRegion
      pending
      label={label}
      fallback={
        <div ref={reveal} className={styles.skeletonWrap} aria-hidden="true">
          <div className={styles.skeletonHeader}>
            <Skeleton />
            <Skeleton />
          </div>
          <div className={styles.layout}>
            <aside className={`${styles.sidebar} ${styles.sidebarSkeleton}`}>
              <Skeleton />
              <div className={styles.skeletonList}>
                {[0, 1, 2, 3, 4].map((index) => (
                  <Skeleton key={index} />
                ))}
              </div>
            </aside>
            <div className={styles.body}>
              <section className={`${styles.overview} ${styles.skeletonCard}`}>
                <div className={styles.skeletonTitle}>
                  <Skeleton />
                </div>
                <div className={styles.readings}>
                  {[0, 1, 2].map((index) => (
                    <div key={index} className={styles.skeletonMetric}>
                      <Skeleton />
                      <Skeleton />
                    </div>
                  ))}
                </div>
              </section>
              {[0, 1].map((card) => (
                <section key={card} className={`${styles.exercise} ${styles.skeletonCard}`}>
                  <div className={styles.skeletonExerciseHead}>
                    <Skeleton shape="rectangle" />
                    <div className={styles.skeletonExerciseLines}>
                      <Skeleton />
                      <Skeleton />
                    </div>
                  </div>
                  <div className={styles.skeletonTable}>
                    <Skeleton shape="rectangle" />
                  </div>
                </section>
              ))}
            </div>
          </div>
        </div>
      }
    />
  )
}

function PlanReading({ plan }: { plan: Plan }) {
  const { t } = useTranslation('training')
  const navigate = useNavigate()
  const locale = getLocale()
  const workout = usePlanWorkout()
  const layoutReveal = useReveal<HTMLDivElement>()
  const [quickLogOpen, setQuickLogOpen] = useState(false)

  const [mode, setMode] = useState<ReadingMode>('all')
  const [focusedId, setFocusedId] = useState(() => plan.exercises[0]?.id ?? '')
  const [handoffDirection, setHandoffDirection] = useState<HandoffDirection>('none')
  const [expandedTutorials, setExpandedTutorials] = useState<Set<string>>(() => new Set())
  const [viewerImage, setViewerImage] = useState<ViewerImage>()
  const viewerRef = useRef<HTMLDialogElement>(null)
  const focusStageRef = useRef<HTMLDivElement>(null)

  const summary = summarizePlanReading(plan)
  const hasExercises = plan.exercises.length > 0
  const contextExercises = useMemo<ContextExercise[]>(
    () =>
      plan.exercises.map((item) => ({
        id: item.exerciseId,
        name: exerciseName(item, locale),
        snapshot: item.snapshot,
      })),
    [plan.exercises, locale],
  )
  const resolvedFocusIndex = hasExercises
    ? Math.max(
        0,
        plan.exercises.findIndex((item) => item.id === focusedId),
      )
    : -1
  const focusedExercise = resolvedFocusIndex >= 0 ? plan.exercises[resolvedFocusIndex] : undefined
  const focusedSectionId = focusedExercise ? 'plan-reading-' + focusedExercise.id : undefined

  const {
    bodyRef,
    contentsRef,
    trackRef,
    thumbRef,
    mobileRailRef,
    progressRef,
    mobileProgressRef,
    activeSection,
    selectSection,
  } = useReadingNavigation(plan, mode, focusedSectionId)

  useEffect(() => {
    const dialog = viewerRef.current
    if (!viewerImage?.open || !dialog) return
    if (!dialog.open) dialog.showModal()
  }, [viewerImage])

  function openImage(src: string, alt: string) {
    setViewerImage({ src, alt, open: true })
  }

  const focusExercise = useCallback(
    (exerciseId: string, direction: HandoffDirection, shouldScroll = true) => {
      if (!plan.exercises.some((item) => item.id === exerciseId)) return
      setHandoffDirection(direction)
      setFocusedId(exerciseId)
      window.history.replaceState(window.history.state, '', '#plan-reading-' + exerciseId)
      if (shouldScroll) {
        window.requestAnimationFrame(() => scrollElementIntoReadingView(focusStageRef.current))
      }
    },
    [plan.exercises],
  )

  const stepFocusExercise = useCallback(
    (delta: -1 | 1) => {
      if (resolvedFocusIndex < 0) return
      const next = plan.exercises[resolvedFocusIndex + delta]
      if (!next) return
      focusExercise(next.id, delta > 0 ? 'forward' : 'backward', true)
    },
    [plan.exercises, resolvedFocusIndex, focusExercise],
  )

  useEffect(() => {
    if (mode !== 'focus' || plan.exercises.length <= 1) return
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (document.querySelector('dialog[open]')) return
      const target = event.target
      if (
        target instanceof HTMLElement &&
        (target.closest('input, textarea, select, [contenteditable="true"]') ||
          target.closest('[role="group"], [role="menu"]'))
      ) {
        return
      }
      if (event.key === 'ArrowLeft' && resolvedFocusIndex > 0) {
        event.preventDefault()
        stepFocusExercise(-1)
      } else if (event.key === 'ArrowRight' && resolvedFocusIndex < plan.exercises.length - 1) {
        event.preventDefault()
        stepFocusExercise(1)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [mode, plan.exercises.length, resolvedFocusIndex, stepFocusExercise])

  const tutorialExercises = plan.exercises.filter(
    (exercise) => countTutorialParts(exercise, locale).hasAny,
  )
  const allTutorialsExpanded =
    tutorialExercises.length > 0 &&
    tutorialExercises.every((exercise) => expandedTutorials.has(exercise.id))

  function toggleAllTutorials() {
    if (allTutorialsExpanded) {
      setExpandedTutorials(new Set())
    } else {
      setExpandedTutorials(new Set(tutorialExercises.map((exercise) => exercise.id)))
    }
  }

  function toggleExerciseTutorial(exerciseId: string) {
    setExpandedTutorials((current) => {
      const next = new Set(current)
      if (next.has(exerciseId)) next.delete(exerciseId)
      else next.add(exerciseId)
      return next
    })
  }

  function handleModeChange(nextValue: string) {
    if (nextValue !== 'all' && nextValue !== 'focus') return
    if (nextValue === mode) return
    if (nextValue === 'focus') {
      const activeExerciseId =
        activeSection.startsWith('plan-reading-') && activeSection !== 'plan-reading-overview'
          ? activeSection.slice('plan-reading-'.length)
          : ''
      const candidate =
        plan.exercises.find((item) => item.id === activeExerciseId)?.id ??
        plan.exercises.find((item) => item.id === focusedId)?.id ??
        plan.exercises[0]?.id ??
        ''
      setHandoffDirection('none')
      if (candidate) setFocusedId(candidate)
    }
    setMode(nextValue)
  }

  function handleDirectorySelect(
    event: MouseEvent<HTMLAnchorElement>,
    sectionId: string,
    exerciseId?: string,
  ) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)
      return
    event.preventDefault()
    if (mode === 'all') {
      selectSection(sectionId)
      return
    }
    if (!exerciseId) {
      window.history.replaceState(window.history.state, '', '#plan-reading-overview')
      scrollElementIntoReadingView(document.getElementById('plan-reading-overview'))
      return
    }
    const targetIndex = plan.exercises.findIndex((item) => item.id === exerciseId)
    const direction: HandoffDirection =
      targetIndex === resolvedFocusIndex
        ? 'none'
        : targetIndex > resolvedFocusIndex
          ? 'forward'
          : 'backward'
    focusExercise(exerciseId, direction, true)
  }

  function handleRailSelect(sectionId: string, exerciseId?: string) {
    if (mode === 'all') {
      selectSection(sectionId)
      return
    }
    if (!exerciseId) {
      window.history.replaceState(window.history.state, '', '#plan-reading-overview')
      scrollElementIntoReadingView(document.getElementById('plan-reading-overview'))
      return
    }
    const targetIndex = plan.exercises.findIndex((item) => item.id === exerciseId)
    const direction: HandoffDirection =
      targetIndex === resolvedFocusIndex
        ? 'none'
        : targetIndex > resolvedFocusIndex
          ? 'forward'
          : 'backward'
    focusExercise(exerciseId, direction, true)
  }

  function scrollToTop() {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: reduced ? 'instant' : 'smooth' })
  }

  const startReason = hasExercises ? workout.reason : t(($) => $.addExercisesFirst)
  const activeExerciseIndex = plan.exercises.findIndex(
    (exercise) => 'plan-reading-' + exercise.id === activeSection,
  )
  const sidebarProgressText =
    activeExerciseIndex >= 0
      ? `${padded(activeExerciseIndex + 1)} / ${padded(plan.exercises.length)}`
      : t(($) => $.overview)

  const restMinutes = Math.floor(summary.restSeconds / 60)
  const restRemainder = summary.restSeconds % 60
  const restFormatted =
    summary.restSeconds < 60
      ? t(($) => $.reading.restSeconds, { seconds: summary.restSeconds })
      : restRemainder === 0
        ? t(($) => $.reading.restMinutesExact, { minutes: restMinutes })
        : t(($) => $.reading.restMinutes, { minutes: restMinutes, seconds: restRemainder })

  const workoutActionButton = workout.activeWorkout ? (
    <ButtonLink motion="sweep" to={workoutRoute(workout.activeWorkout.id)}>
      <ArrowButtonContent direction="right" label={t(($) => $.continue)} />
    </ButtonLink>
  ) : (
    <Button
      type="button"
      disabled={workout.busy || !!startReason}
      aria-describedby={startReason ? 'plan-detail-start-reason' : undefined}
      onClick={() =>
        workout.start({
          id: plan.id,
          name: plan.name,
          version: plan.version,
          exerciseCount: summary.exerciseCount,
        })
      }
    >
      <ArrowButtonContent direction="right" label={t(($) => $.start)} />
    </Button>
  )

  const quickLogButton = (
    <Button
      type="button"
      variant="secondary"
      motion="rise"
      disabled={workout.busy || !hasExercises}
      aria-describedby={!hasExercises ? 'plan-detail-start-reason' : undefined}
      onClick={() => setQuickLogOpen(true)}
    >
      {t(($) => $.quickLog.action)}
    </Button>
  )

  return (
    <>
      <PageHeader
        back={<BackLink to={planPreviewLocation(plan.id)} label={t(($) => $.back)} />}
        title={plan.name}
        description={t(($) => $.reading.description)}
        actions={
          <div className={styles.planActions}>
            <AiEditButton
              targetType="TRAINING_PLAN"
              targetId={plan.id}
              targetName={plan.name}
              disabled={workout.busy}
            />
            <ButtonLink
              variant="secondary"
              to={'/training/plans/' + encodeURIComponent(plan.id)}
              aria-disabled={workout.busy || undefined}
              onClick={(event) => {
                if (workout.busy) event.preventDefault()
              }}
            >
              {t(($) => $.edit)}
            </ButtonLink>
            {quickLogButton}
            {workoutActionButton}
            {startReason && !workout.activeWorkout && (
              <p id="plan-detail-start-reason" className={styles.startHint}>
                {startReason}
              </p>
            )}
          </div>
        }
      />

      {hasExercises && (
        <nav className={styles.mobileRail} aria-label={t(($) => $.reading.contents)}>
          <div ref={mobileRailRef} className={styles.mobileRailList} data-scrollbar="hidden">
            <button
              type="button"
              className={styles.railPill}
              data-reading-target="plan-reading-overview"
              aria-current={activeSection === 'plan-reading-overview' ? 'location' : undefined}
              onClick={() => handleRailSelect('plan-reading-overview')}
            >
              <span className={styles.railIndex} aria-hidden="true">
                {padded(0)}
              </span>
              <span className={styles.railName}>{t(($) => $.overview)}</span>
            </button>
            {plan.exercises.map((exercise, index) => {
              const targetId = 'plan-reading-' + exercise.id
              return (
                <button
                  key={exercise.id}
                  type="button"
                  className={styles.railPill}
                  data-reading-target={targetId}
                  aria-current={activeSection === targetId ? 'location' : undefined}
                  onClick={() => handleRailSelect(targetId, exercise.id)}
                >
                  <span className={styles.railIndex} aria-hidden="true">
                    {padded(index + 1)}
                  </span>
                  <span className={styles.railName}>{exerciseName(exercise, locale)}</span>
                </button>
              )
            })}
          </div>
          <div className={styles.mobileRulerTrack} aria-hidden="true">
            <div ref={mobileProgressRef} className={styles.mobileRulerFill} />
          </div>
        </nav>
      )}

      <div ref={layoutReveal} className={styles.layout} data-empty={!hasExercises || undefined}>
        {hasExercises && (
          <aside className={styles.sidebar} aria-label={t(($) => $.reading.contents)}>
            <div className={styles.sidebarHead}>
              <span className={styles.sidebarTitle}>{t(($) => $.reading.contents)}</span>
              <span
                className={styles.sidebarCount}
                data-exercise={activeExerciseIndex >= 0 || undefined}
              >
                {sidebarProgressText}
              </span>
            </div>
            <div className={styles.rulerTrack} aria-hidden="true">
              <div ref={progressRef} className={styles.rulerFill} />
            </div>
            <nav
              ref={contentsRef}
              id="plan-reading-contents-panel"
              className={styles.contents}
              aria-label={t(($) => $.reading.contents)}
            >
              <div ref={trackRef} className={styles.contentsTrack}>
                <span ref={thumbRef} className={styles.contentsThumb} aria-hidden="true" />
                <a
                  href="#plan-reading-overview"
                  data-reading-target="plan-reading-overview"
                  aria-current={activeSection === 'plan-reading-overview' ? 'location' : undefined}
                  onClick={(event) => handleDirectorySelect(event, 'plan-reading-overview')}
                >
                  <span className={styles.index} aria-hidden="true">
                    {padded(0)}
                  </span>
                  <span className={styles.contentsName}>{t(($) => $.overview)}</span>
                </a>
                <ol>
                  {plan.exercises.map((exercise, index) => {
                    const targetId = 'plan-reading-' + exercise.id
                    return (
                      <li key={exercise.id}>
                        <a
                          href={'#' + targetId}
                          data-reading-target={targetId}
                          aria-current={activeSection === targetId ? 'location' : undefined}
                          onClick={(event) => handleDirectorySelect(event, targetId, exercise.id)}
                        >
                          <span className={styles.index} aria-hidden="true">
                            {padded(index + 1)}
                          </span>
                          <span className={styles.contentsName}>
                            {exerciseName(exercise, locale)}
                          </span>
                          <span className={styles.count}>
                            {t(($) => $.setCount, { count: exercise.sets.length })}
                          </span>
                        </a>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </nav>
          </aside>
        )}

        <div ref={bodyRef} className={styles.body}>
          <section
            className={styles.overview}
            id="plan-reading-overview"
            data-reading-section
            aria-labelledby="plan-reading-overview-title"
            tabIndex={-1}
          >
            <div className={styles.overviewHeading}>
              <h2 id="plan-reading-overview-title" className={styles.sectionTitle}>
                {t(($) => $.overview)}
              </h2>
              <p className={styles.updated}>
                {t(($) => $.planUpdated)}{' '}
                <time dateTime={plan.updatedAt}>
                  {formatDate(plan.updatedAt, locale, {
                    year: 'numeric',
                    month: 'long',
                    day: 'numeric',
                  })}
                </time>
              </p>
            </div>

            <dl className={styles.readings}>
              <div>
                <dt>{t(($) => $.summaryExercises)}</dt>
                <dd>
                  <span className={styles.figure}>
                    {formatNumber(summary.exerciseCount, locale)}
                  </span>
                  <span className={styles.unit}>{t(($) => $.itemsUnit)}</span>
                </dd>
              </div>
              <div>
                <dt>{t(($) => $.summarySets)}</dt>
                <dd>
                  <span className={styles.figure}>{formatNumber(summary.totalSets, locale)}</span>
                  <span className={styles.unit}>{t(($) => $.setsUnit)}</span>
                  {summary.warmupSets > 0 && (
                    <span className={styles.readingSub}>
                      {t(($) => $.reading.warmupBreakdown, {
                        warmup: summary.warmupSets,
                        working: summary.workingSets,
                      })}
                    </span>
                  )}
                </dd>
              </div>
              <div className={styles.restReading}>
                <dt>{t(($) => $.reading.totalRest)}</dt>
                <dd>
                  <span className={styles.restTotal}>{restFormatted}</span>
                  <span className={styles.hint}>{t(($) => $.reading.restHint)}</span>
                </dd>
              </div>
            </dl>

            {(summary.muscles.length > 0 || summary.equipment.length > 0) && (
              <div
                className={styles.prepGrid}
                data-single={
                  summary.muscles.length === 0 || summary.equipment.length === 0 || undefined
                }
              >
                {summary.muscles.length > 0 && (
                  <div className={styles.prepBlock}>
                    <h3>{t(($) => $.reading.targetMuscles)}</h3>
                    <ul className={styles.prepList}>
                      {summary.muscles.map((muscle) => (
                        <li key={muscle.code} className={styles.prepChip}>
                          <span>{muscleLabel(muscle.code, t)}</span>
                          <span className={styles.prepChipMeta}>
                            {t(($) => $.reading.muscleSets, { count: muscle.sets })}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                {summary.equipment.length > 0 && (
                  <div className={styles.prepBlock}>
                    <h3>{t(($) => $.reading.equipmentNeeded)}</h3>
                    <ul className={styles.prepList}>
                      {summary.equipment.map((item) => (
                        <li key={item} className={styles.prepChip}>
                          <span>{equipmentLabel(item, t)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {plan.notes.trim() && (
              <section className={styles.planNotes} aria-labelledby="plan-reading-notes">
                <h3 id="plan-reading-notes">{t(($) => $.reading.planNotes)}</h3>
                <p>
                  <GlossaryText text={plan.notes} exercises contextExercises={contextExercises} />
                </p>
              </section>
            )}

            {hasExercises && (
              <div className={styles.overviewControls}>
                <div className={styles.controlsRow}>
                  <SegmentedControl
                    label={t(($) => $.reading.viewModeLabel)}
                    value={mode}
                    options={[
                      { value: 'all', label: t(($) => $.reading.modeAll) },
                      { value: 'focus', label: t(($) => $.reading.modeFocus) },
                    ]}
                    onChange={handleModeChange}
                    variant="option"
                  />
                  {mode === 'all' && tutorialExercises.length > 0 && (
                    <TextButton tone="brand" onClick={toggleAllTutorials}>
                      {allTutorialsExpanded
                        ? t(($) => $.reading.collapseAllTutorials)
                        : t(($) => $.reading.expandAllTutorials)}
                    </TextButton>
                  )}
                </div>
                <p className={styles.snapshotHint}>
                  {t(($) => $.reading.snapshotHint)}
                  {summary.hasEmptyTarget ? ` · ${t(($) => $.reading.targetsUnsetHint)}` : ''}
                </p>
              </div>
            )}
          </section>

          {!hasExercises ? (
            <section className={styles.empty} aria-labelledby="plan-reading-empty">
              <h2 id="plan-reading-empty">{t(($) => $.reading.empty)}</h2>
              <p>{t(($) => $.reading.emptyHint)}</p>
              <ButtonLink to={'/training/plans/' + encodeURIComponent(plan.id)}>
                <ArrowButtonContent direction="right" label={t(($) => $.reading.goEdit)} />
              </ButtonLink>
            </section>
          ) : mode === 'all' ? (
            <>
              {plan.exercises.map((exercise, index) => (
                <ReadingExercise
                  key={exercise.id}
                  plan={plan}
                  exercise={exercise}
                  index={index}
                  contextExercises={contextExercises}
                  tutorialExpanded={expandedTutorials.has(exercise.id)}
                  onToggleTutorial={() => toggleExerciseTutorial(exercise.id)}
                  onOpenImage={openImage}
                />
              ))}
              <footer className={styles.endBar}>
                <div className={styles.endSummary}>
                  <span>{t(($) => $.reading.endSummary, { count: plan.exercises.length })}</span>
                  <TextButton tone="brand" onClick={scrollToTop}>
                    {t(($) => $.reading.backToTop)}
                  </TextButton>
                </div>
                <div className={styles.endActions}>
                  <ButtonLink
                    variant="secondary"
                    to={'/training/plans/' + encodeURIComponent(plan.id)}
                    aria-disabled={workout.busy || undefined}
                    onClick={(event) => {
                      if (workout.busy) event.preventDefault()
                    }}
                  >
                    {t(($) => $.edit)}
                  </ButtonLink>
                  {quickLogButton}
                  {workoutActionButton}
                </div>
              </footer>
            </>
          ) : (
            focusedExercise && (
              <>
                <div
                  ref={focusStageRef}
                  key={focusedExercise.id}
                  className={styles.focusStage}
                  data-handoff={handoffDirection}
                >
                  <ReadingExercise
                    plan={plan}
                    exercise={focusedExercise}
                    index={resolvedFocusIndex}
                    contextExercises={contextExercises}
                    tutorialExpanded={expandedTutorials.has(focusedExercise.id)}
                    onToggleTutorial={() => toggleExerciseTutorial(focusedExercise.id)}
                    onOpenImage={openImage}
                  />
                </div>
                <nav className={styles.handoffBar} aria-label={t(($) => $.reading.contents)}>
                  <Button
                    variant="secondary"
                    className={styles.handoffPrev}
                    disabled={resolvedFocusIndex <= 0}
                    onClick={() => stepFocusExercise(-1)}
                  >
                    <ArrowButtonContent
                      direction="left"
                      label={t(($) => $.reading.previousExercise)}
                    />
                  </Button>
                  <span className={styles.handoffProgress}>
                    {t(($) => $.reading.chapterProgress, {
                      current: resolvedFocusIndex + 1,
                      total: plan.exercises.length,
                    })}
                  </span>
                  {resolvedFocusIndex < plan.exercises.length - 1 ? (
                    <Button
                      variant="primary"
                      className={styles.handoffNext}
                      onClick={() => stepFocusExercise(1)}
                    >
                      <ArrowButtonContent
                        direction="right"
                        label={t(($) => $.reading.nextExercise)}
                      />
                    </Button>
                  ) : (
                    <div className={styles.handoffFinish}>{workoutActionButton}</div>
                  )}
                </nav>
              </>
            )
          )}
        </div>
      </div>

      {viewerImage && (
        <ImageViewer
          ref={viewerRef}
          src={viewerImage.src}
          alt={viewerImage.alt}
          closeLabel={t(($) => $.reading.closeImage)}
          contained
          onClose={() =>
            setViewerImage((current) => (current ? { ...current, open: false } : undefined))
          }
        />
      )}

      <ConfirmDialog
        open={workout.confirmOpen}
        busy={workout.busy && !!workout.starting}
        title={t(($) => $.startConfirmTitle)}
        description={
          workout.confirmPlan
            ? t(($) => $.startConfirmDescription, { name: workout.confirmPlan.name })
            : ''
        }
        confirmLabel={t(($) => $.start)}
        busyLabel={t(($) => $.startingWorkout)}
        onCancel={workout.cancelStart}
        onConfirm={workout.confirmStart}
      />
      <QuickLogWorkoutDialog
        key={quickLogOpen ? 'quick-log-open' : 'quick-log-closed'}
        open={quickLogOpen}
        plan={{
          id: plan.id,
          name: plan.name,
          version: plan.version,
          exerciseCount: summary.exerciseCount,
        }}
        onClose={() => setQuickLogOpen(false)}
        onSuccess={(session, date) => {
          setQuickLogOpen(false)
          const returnTo = historyLocation(date.slice(0, 7), date, 0)
          void navigate(
            workoutRoute(session.id) + '?' + new URLSearchParams({ returnTo }).toString(),
          )
        }}
      />
    </>
  )
}

function ReadingExercise({
  plan,
  exercise,
  index,
  contextExercises,
  tutorialExpanded,
  onToggleTutorial,
  onOpenImage,
}: {
  plan: Plan
  exercise: PlanItem
  index: number
  contextExercises: readonly ContextExercise[]
  tutorialExpanded: boolean
  onToggleTutorial: () => void
  onOpenImage: (src: string, alt: string) => void
}) {
  const { t } = useTranslation('training')
  const locale = getLocale()
  const guideButtonRef = useRef<HTMLButtonElement>(null)
  const name = exerciseName(exercise, locale)
  const snapshot = exercise.snapshot
  const sectionId = 'plan-reading-' + exercise.id
  const instructions = exerciseLines(exercise, 'instructions', locale)
  const notes = [
    {
      key: 'tips' as const,
      title: t(($) => $.reading.tips),
      lines: exerciseLines(exercise, 'tips', locale),
    },
    {
      key: 'mistakes' as const,
      title: t(($) => $.reading.mistakes),
      lines: exerciseLines(exercise, 'mistakes', locale),
    },
  ].filter((note) => note.lines.length > 0)

  const fields = valueFields(exercise.recordType)
  const hasRpe = exercise.sets.some((set) => set.rpe != null)
  const primaryMuscles = dedupeLabels(snapshot.primaryMuscles).map((code) => muscleLabel(code, t))
  const equipment = dedupeLabels(snapshot.equipment).map((code) => equipmentLabel(code, t))
  const tutorialParts = countTutorialParts(exercise, locale)

  const summarySegments: string[] = []
  if (tutorialParts.mediaCount > 0) {
    summarySegments.push(
      t(($) => $.reading.tutorialSummaryImages, { count: tutorialParts.mediaCount }),
    )
  }
  if (tutorialParts.stepCount > 0) {
    summarySegments.push(
      t(($) => $.reading.tutorialSummarySteps, { count: tutorialParts.stepCount }),
    )
  }
  if (tutorialParts.hasNotes) {
    summarySegments.push(t(($) => $.reading.tutorialSummaryTips))
  }
  const tutorialSummary = summarySegments.join(' · ')

  const hasMedia = Boolean(snapshot.media?.length)
  const hasInstructions = instructions.length > 0
  const mediaLayout = (snapshot.media?.length ?? 0) > 2 || !hasInstructions ? 'grid' : 'stack'

  const tutorialBody = (
    <>
      <div className={styles.lesson} data-media={hasMedia} data-has-instructions={hasInstructions}>
        {snapshot.media?.length ? (
          <div className={styles.media} data-layout={mediaLayout}>
            {snapshot.media.map((image, mediaIndex) => (
              <TeachingImage
                key={image.path}
                image={image}
                name={name}
                number={mediaIndex + 1}
                onOpenImage={onOpenImage}
              />
            ))}
          </div>
        ) : (
          <p className={styles.hint}>{t(($) => $.reading.noMedia)}</p>
        )}
        <div className={styles.instructions}>
          <div className={styles.instructionsHead}>
            <h4>{t(($) => $.reading.instructions)}</h4>
            {hasInstructions && (
              <span className={styles.instructionsCount}>
                {t(($) => $.reading.tutorialSummarySteps, { count: instructions.length })}
              </span>
            )}
          </div>
          {instructions.length ? (
            <ol>
              {instructions.map((line, lineIndex) => (
                <li key={lineIndex}>
                  <span className={styles.stepIndex} aria-hidden="true">
                    <span>{padded(lineIndex + 1)}</span>
                  </span>
                  <span className={styles.stepText}>{line}</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className={styles.hint}>{t(($) => $.reading.noInstructions)}</p>
          )}
        </div>
      </div>
      {notes.length > 0 && (
        <div className={styles.teachingNotes}>
          {notes.map((note) => (
            <section
              key={note.key}
              className={styles.teachingNoteSection}
              data-note-kind={note.key}
              aria-labelledby={sectionId + '-' + note.key}
            >
              <h4 id={sectionId + '-' + note.key}>{note.title}</h4>
              <ul>
                {note.lines.map((line, lineIndex) => (
                  <li key={lineIndex}>{line}</li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </>
  )

  return (
    <article
      className={styles.exercise}
      id={sectionId}
      data-reading-section
      aria-labelledby={sectionId + '-title'}
      tabIndex={-1}
    >
      <header className={styles.exerciseHeading} data-has-guide={tutorialParts.hasAny || undefined}>
        <span className={styles.exerciseIndex} aria-hidden="true">
          {padded(index + 1)}
        </span>
        <div className={styles.exerciseIdentity} aria-hidden={tutorialExpanded || undefined}>
          <h2 id={sectionId + '-title'}>{name}</h2>
          <p className={styles.exerciseMeta}>
            {primaryMuscles.length > 0 && <span>{primaryMuscles.join(' / ')}</span>}
            {equipment.length > 0 && <span>{equipment.join(' / ')}</span>}
            <span>
              <RecordLabel type={exercise.recordType} />
            </span>
          </p>
        </div>
        <div className={styles.exercisePills} aria-hidden={tutorialExpanded || undefined}>
          <span className={styles.metaPill}>
            {t(($) => $.setCount, { count: exercise.sets.length })}
          </span>
          <span className={styles.metaPill}>
            {t(($) => $.reading.defaultRestShort, { seconds: exercise.restSeconds })}
          </span>
        </div>
        {tutorialParts.hasAny && (
          <ExerciseGuideButton
            buttonRef={guideButtonRef}
            expanded={tutorialExpanded}
            controlsId={sectionId + '-tutorial-body'}
            label={
              tutorialExpanded
                ? `${name}：${t(($) => $.reading.collapseTutorial)}`
                : `${name}：${t(($) => $.reading.expandTutorial)}`
            }
            tooltip={
              tutorialExpanded
                ? t(($) => $.reading.collapseTutorial)
                : t(($) => $.reading.expandTutorial)
            }
            className={styles.guideButton}
            onClick={onToggleTutorial}
          />
        )}
      </header>

      <div className={styles.exerciseUnderlying} inert={tutorialExpanded}>
        {exercise.notes.trim() && (
          <section className={styles.exerciseNotes} aria-labelledby={sectionId + '-notes'}>
            <h3 id={sectionId + '-notes'}>{t(($) => $.reading.exerciseNotes)}</h3>
            <p>
              <GlossaryText text={exercise.notes} exercises contextExercises={contextExercises} />
            </p>
          </section>
        )}

        <section className={styles.arrangement} aria-labelledby={sectionId + '-arrangement'}>
          <div className={styles.sectionHeading}>
            <h3 id={sectionId + '-arrangement'}>{t(($) => $.reading.arrangement)}</h3>
            <p>{t(($) => $.reading.defaultRest, { seconds: exercise.restSeconds })}</p>
          </div>
          <div className={styles.tableWrap}>
            <table
              className={styles.sets}
              aria-labelledby={sectionId + '-title ' + sectionId + '-arrangement'}
            >
              <thead>
                <tr>
                  <th scope="col">{t(($) => $.reading.setColumn)}</th>
                  {fields.map((field) => {
                    const meta = fieldColumnMeta(field, exercise.recordType, t)
                    return (
                      <th key={field} scope="col">
                        <span>{meta.label}</span>
                        <span className={styles.columnUnit}>{meta.unit}</span>
                      </th>
                    )
                  })}
                  {hasRpe && (
                    <th scope="col">
                      <GlossaryTerm term="rpe">{t(($) => $.rpeLabel)}</GlossaryTerm>
                    </th>
                  )}
                  <th scope="col">{t(($) => $.reading.restColumn)}</th>
                </tr>
              </thead>
              <tbody>
                {exercise.sets.map((set, setIndex) => {
                  const setType: SetType = set.setType ?? 'NORMAL'
                  const finalSet = isPlanLastSet(plan, index, setIndex)
                  return (
                    <tr key={setIndex} data-set-type={setType}>
                      <th scope="row" aria-label={t(($) => $.set, { number: setIndex + 1 })}>
                        <span className={styles.setRowIdentity}>
                          <span className={styles.setNumber}>{padded(setIndex + 1)}</span>
                          {setType !== 'NORMAL' && (
                            <span className={styles.setTypeBadge} data-set-type={setType}>
                              {setTypeLabel(setType, t)}
                            </span>
                          )}
                        </span>
                      </th>
                      {fields.map((field) => {
                        const raw = set.values[field]
                        return (
                          <td key={field}>
                            {raw !== null ? (
                              <span className={styles.cellValue}>{formatNumber(raw, locale)}</span>
                            ) : (
                              <span
                                className={styles.cellEmpty}
                                aria-label={t(($) => $.reading.unsetTarget)}
                              >
                                —
                              </span>
                            )}
                          </td>
                        )
                      })}
                      {hasRpe && (
                        <td>
                          {set.rpe != null ? (
                            <span className={styles.cellRpe}>{formatNumber(set.rpe, locale)}</span>
                          ) : (
                            <span
                              className={styles.cellEmpty}
                              aria-label={t(($) => $.reading.unsetTarget)}
                            >
                              —
                            </span>
                          )}
                        </td>
                      )}
                      <td>
                        {finalSet ? (
                          <span className={styles.restCell}>
                            <span className={styles.cellEmpty}>—</span>
                            <span className={styles.finalRestBadge}>
                              {t(($) => $.reading.finalSetRest)}
                            </span>
                          </span>
                        ) : (
                          <span className={styles.restCell}>
                            <span>
                              {t(($) => $.reading.restSeconds, {
                                seconds: set.restSeconds ?? exercise.restSeconds,
                              })}
                            </span>
                            {set.restSeconds !== null && (
                              <span className={styles.customRest}>
                                {t(($) => $.reading.customRest)}
                              </span>
                            )}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </section>

        <ReadingCredits exercise={exercise} />
      </div>

      {tutorialParts.hasAny && (
        <ExerciseGuideOverlay
          id={sectionId + '-tutorial-body'}
          open={tutorialExpanded}
          getTrigger={() => guideButtonRef.current}
          title={t(($) => $.teaching)}
          exerciseTitle={name}
          summary={tutorialSummary || undefined}
          headingId={sectionId + '-teaching'}
          onClose={onToggleTutorial}
        >
          {tutorialBody}
        </ExerciseGuideOverlay>
      )}
    </article>
  )
}

function TeachingImage({
  image,
  name,
  number,
  onOpenImage,
}: {
  image: { path: string; caption: string }
  name: string
  number: number
  onOpenImage: (src: string, alt: string) => void
}) {
  const { t } = useTranslation('training')
  const [failedPath, setFailedPath] = useState<string>()
  const trimmedCaption = image.caption.trim()
  const importedIndex = image.path.startsWith('/exercise-media/free-exercise-db/')
    ? /^动作示范 ([1-9]\d*)$/.exec(trimmedCaption)?.[1]
    : undefined
  const caption = importedIndex
    ? t(($) => $.reading.mediaLabel, { number: Number(importedIndex) })
    : trimmedCaption || t(($) => $.reading.mediaLabel, { number })
  const alt = t(($) => $.reading.imageAlt, { name, caption })
  return (
    <figure>
      {failedPath === image.path ? (
        <p className={styles.mediaMissing} role="img" aria-label={alt}>
          {t(($) => $.reading.mediaUnavailable)}
        </p>
      ) : (
        <button
          type="button"
          className={styles.mediaButton}
          aria-label={t(($) => $.reading.openImage, { caption })}
          onClick={() => onOpenImage(image.path, alt)}
        >
          <img
            src={image.path}
            alt={alt}
            width={640}
            height={480}
            loading="lazy"
            decoding="async"
            onError={() => setFailedPath(image.path)}
          />
          <span className={styles.mediaZoom} aria-hidden="true">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
            </svg>
          </span>
        </button>
      )}
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

function ReadingCredits({ exercise }: { exercise: PlanItem }) {
  const { t } = useTranslation('training')
  const { items, hint } = collectExerciseCredits(exercise)
  if (!items.length) return null
  return (
    <ExerciseCreditsDisclosure
      className={styles.credits}
      title={t(($) => $.reading.credits)}
      hint={hint || undefined}
    >
      <div className={styles.creditList}>
        {items.map(({ key, credit }) => (
          <dl key={key}>
            {credit.sourceName && (
              <div>
                <dt>{t(($) => $.reading.source)}</dt>
                <dd>
                  <CreditLink value={credit.sourceName} url={credit.sourceUrl} />
                </dd>
              </div>
            )}
            {credit.author && (
              <div>
                <dt>{t(($) => $.reading.author)}</dt>
                <dd>{credit.author}</dd>
              </div>
            )}
            {credit.license && (
              <div>
                <dt>{t(($) => $.reading.license)}</dt>
                <dd>
                  <CreditLink value={credit.license} url={credit.licenseUrl} />
                </dd>
              </div>
            )}
            {credit.changes && (
              <div>
                <dt>{t(($) => $.reading.changes)}</dt>
                <dd>{credit.changes}</dd>
              </div>
            )}
          </dl>
        ))}
      </div>
    </ExerciseCreditsDisclosure>
  )
}

function CreditLink({ value, url }: { value: string; url: string }) {
  const href = sourceLink(url)
  return href ? (
    <a href={href} target="_blank" rel="noreferrer">
      {value}
    </a>
  ) : (
    value
  )
}
