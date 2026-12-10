import { useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useJio } from '@/shared/jio/context'
import {
  applyWeeklyPlan,
  computeProgramMuscleVolumes,
  createMesocycle,
  currentScheduleTimeZone,
  dayOfWeekKey,
  dispatchWeeklyScheduleUpdated,
  fetchWeeklySchedule,
  type Muscle,
  type ProgramDraftDay,
  type ProgramDraftPlan,
  type ProgramDraftResponse,
  requestAiProgramDraft,
} from '@/shared/training/weeklySchedule'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { Button } from '@/shared/ui/Button'
import { Checkbox } from '@/shared/ui/Checkbox'
import { FloatingField } from '@/shared/ui/FloatingField'
import { ExerciseTerm } from '@/shared/ui/glossary/ExerciseTerm'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { TextButton } from '@/shared/ui/TextButton'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import styles from './CycleWorkbench.module.css'

const GOALS = ['HYPERTROPHY', 'STRENGTH', 'FAT_LOSS', 'GENERAL'] as const
const DURATIONS = ['4', '5', '6', '7', '8'] as const
const FREQUENCIES = ['2', '3', '4', '5', '6'] as const

function laneNumber(index: number) {
  return String(index).padStart(2, '0')
}

function goalLabel(goal: string, t: ReturnType<typeof useTranslation<'training'>>['t']): string {
  switch (goal) {
    case 'HYPERTROPHY':
      return t(($) => $.weekly.cycleWorkbench.goals.HYPERTROPHY)
    case 'STRENGTH':
      return t(($) => $.weekly.cycleWorkbench.goals.STRENGTH)
    case 'FAT_LOSS':
      return t(($) => $.weekly.cycleWorkbench.goals.FAT_LOSS)
    case 'GENERAL':
      return t(($) => $.weekly.cycleWorkbench.goals.GENERAL)
    default:
      return goal
  }
}

function muscleLabel(
  muscle: Muscle,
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
  }
}

export function CycleWorkbench() {
  const { t } = useTranslation('training')
  const jio = useJio()
  const navigate = useNavigate()
  const toast = useToast()

  const [goal, setGoal] = useState<(typeof GOALS)[number]>('HYPERTROPHY')
  const [durationWeeks, setDurationWeeks] = useState<(typeof DURATIONS)[number]>('6')
  const [daysPerWeek, setDaysPerWeek] = useState<(typeof FREQUENCIES)[number]>('4')
  const [deloadFinalWeek, setDeloadFinalWeek] = useState(true)
  const [instruction, setInstruction] = useState('')
  const [generating, setGenerating] = useState(false)
  const [activating, setActivating] = useState(false)
  const [draft, setDraft] = useState<ProgramDraftResponse | null>(null)
  const [error, setError] = useState<ErrorDescription>()
  const activateAttempt = useRef<{ operationId: string; occurredAt: string } | null>(null)

  useErrorNotification('training:cycle-workbench', error, 'save')

  const muscleVolumes = useMemo(() => {
    if (!draft) return []
    return computeProgramMuscleVolumes(draft.plans, draft.days)
  }, [draft])

  const planByKey = useMemo(() => {
    if (!draft) return new Map<string, ProgramDraftPlan>()
    return new Map(draft.plans.map((p) => [p.key, p]))
  }, [draft])

  const totalWeeklySets = useMemo(
    () => muscleVolumes.reduce((sum, item) => sum + item.effectiveSets, 0),
    [muscleVolumes],
  )

  async function handleGenerate() {
    if (generating || activating) return
    if (jio.plan && !jio.aiEnabled && jio.openUpgradeDialog) {
      jio.openUpgradeDialog('deep_required')
      return
    }
    setGenerating(true)
    setError(undefined)
    try {
      const response = await requestAiProgramDraft({
        goal,
        daysPerWeek: Number(daysPerWeek),
        durationWeeks: Number(durationWeeks),
        deloadFinalWeek,
        instruction: instruction.trim() || undefined,
      })
      setDraft(response)
      activateAttempt.current = null
      jio.refreshPlan?.()
    } catch (reason: unknown) {
      if (reason instanceof ApiError && jio.openUpgradeDialog) {
        if (reason.code === 'AI_QUOTA_EXCEEDED') {
          jio.refreshPlan?.()
          jio.openUpgradeDialog('quota_exceeded')
          return
        }
        if (
          reason.status === 403 &&
          (reason.code === 'AI_PLAN_REQUIRED' || reason.code === 'AI_DEEP_PLAN_REQUIRED')
        ) {
          jio.openUpgradeDialog('deep_required')
          return
        }
      }
      setError(describeError(reason))
    } finally {
      setGenerating(false)
    }
  }

  function updateExerciseSets(planKey: string, exerciseId: string, delta: number) {
    setDraft((prev) => {
      if (!prev) return prev
      return {
        ...prev,
        plans: prev.plans.map((plan) =>
          plan.key !== planKey
            ? plan
            : {
                ...plan,
                exercises: plan.exercises.map((ex) =>
                  ex.exerciseId !== exerciseId
                    ? ex
                    : { ...ex, sets: Math.min(10, Math.max(1, ex.sets + delta)) },
                ),
              },
        ),
      }
    })
  }

  function toggleDayType(day: ProgramDraftDay) {
    setDraft((prev) => {
      if (!prev) return prev
      const fallbackPlanKey = prev.plans[0]?.key ?? null
      return {
        ...prev,
        days: prev.days.map((item) => {
          if (item.dayOfWeek !== day.dayOfWeek) return item
          if (item.dayType === 'TRAINING') {
            return { ...item, dayType: 'REST', planKey: null }
          }
          return { ...item, dayType: 'TRAINING', planKey: item.planKey ?? fallbackPlanKey }
        }),
      }
    })
  }

  async function handleActivate() {
    if (!draft || activating || generating) return
    const usedKeys = new Set(
      draft.days
        .filter((d) => d.dayType === 'TRAINING' && d.planKey)
        .map((d) => d.planKey as string),
    )
    if (usedKeys.size === 0) return

    setActivating(true)
    setError(undefined)
    const attempt = activateAttempt.current ?? {
      operationId: crypto.randomUUID(),
      occurredAt: new Date().toISOString(),
    }
    activateAttempt.current = attempt

    try {
      const timeZone = currentScheduleTimeZone()
      const currentSchedule = await fetchWeeklySchedule(timeZone)
      const activePlans = draft.plans.filter((p) => usedKeys.has(p.key))
      const applied = await applyWeeklyPlan({
        ...attempt,
        draft: {
          scheduleVersion: currentSchedule.exists ? currentSchedule.version : 0,
          name: draft.scheduleName,
          notes: draft.notes,
          newPlans: activePlans.map((plan) => ({
            key: plan.key,
            draft: {
              name: plan.name,
              notes: plan.notes,
              exercises: plan.exercises.map((ex) => ({
                exerciseId: ex.exerciseId,
                recordType: ex.recordType,
                restSeconds: ex.restSeconds,
                notes: ex.notes,
                sets: Array.from({ length: ex.sets }, () => ({
                  values: {
                    reps:
                      ex.recordType === 'DURATION' ||
                      ex.recordType === 'WEIGHT_DURATION' ||
                      ex.recordType === 'DISTANCE_DURATION'
                        ? null
                        : (ex.reps ?? 10),
                    weight:
                      ex.recordType === 'BODYWEIGHT_REPS' ||
                      ex.recordType === 'DURATION' ||
                      ex.recordType === 'DISTANCE_DURATION'
                        ? null
                        : ex.weight,
                    durationSeconds:
                      ex.recordType === 'DURATION' || ex.recordType === 'WEIGHT_DURATION'
                        ? 45
                        : null,
                    distanceMeters: ex.recordType === 'DISTANCE_DURATION' ? 400 : null,
                  },
                  restSeconds: ex.restSeconds,
                  setType: 'NORMAL',
                  rpe: null,
                })),
              })),
            },
          })),
          days: draft.days.map((day) => ({
            dayOfWeek: day.dayOfWeek,
            dayType: day.dayType,
            planKey: day.dayType === 'TRAINING' ? day.planKey : null,
            existingPlanId: null,
            label: day.label,
            notes: '',
          })),
        },
      })

      await createMesocycle({
        operationId: crypto.randomUUID(),
        occurredAt: new Date().toISOString(),
        name: draft.scheduleName,
        goal: draft.goal,
        durationWeeks: draft.durationWeeks,
        timeZone,
        deloadFinalWeek: draft.deloadFinalWeek,
        scheduleId: applied.id,
        notes: draft.rationale,
        weeks: draft.weeks,
      })

      activateAttempt.current = null
      dispatchWeeklyScheduleUpdated()
      toast.show({
        id: 'cycle-workbench-activated',
        tone: 'success',
        title: (
          <LocalizedText ns="training">
            {(translate) => translate(($) => $.weekly.cycleWorkbench.activated)}
          </LocalizedText>
        ),
      })
      void navigate('/training#schedule')
    } catch (reason: unknown) {
      activateAttempt.current = null
      setError(describeError(reason))
    } finally {
      setActivating(false)
    }
  }

  return (
    <section className={styles.workbench} aria-labelledby="cycle-workbench-title">
      <div className={styles.controlDeck}>
        <header className={styles.deckHead}>
          <div className={styles.deckTitleGroup}>
            <div className={styles.deckEyebrowRow}>
              <span className={styles.deckAccentBar} aria-hidden="true" />
              <h2 id="cycle-workbench-title">{t(($) => $.weekly.cycleWorkbench.title)}</h2>
            </div>
            <p className={styles.subtitle}>
              <GlossaryText text={t(($) => $.weekly.cycleWorkbench.subtitle)} />
            </p>
          </div>

          <LoadingButton
            type="button"
            size="md"
            width="auto"
            busy={generating}
            busyLabel={t(($) => $.weekly.cycleWorkbench.generatingAi)}
            disabled={generating || activating}
            onClick={() => void handleGenerate()}
          >
            <ArrowButtonContent
              direction="right"
              label={t(($) => $.weekly.cycleWorkbench.generateAi)}
            />
          </LoadingButton>
        </header>

        <div className={styles.controlsTrack}>
          <div className={styles.controlCell}>
            <span className={styles.controlLabel}>
              {t(($) => $.weekly.cycleWorkbench.goalLabel)}
            </span>
            <SegmentedControl
              label={t(($) => $.weekly.cycleWorkbench.goalLabel)}
              value={goal}
              options={GOALS.map((g) => ({
                value: g,
                label: t(($) => $.weekly.cycleWorkbench.goals[g]),
              }))}
              onChange={(val) => setGoal(val as (typeof GOALS)[number])}
              variant="option"
            />
          </div>

          <div className={styles.controlCell}>
            <span className={styles.controlLabel}>
              {t(($) => $.weekly.cycleWorkbench.weeksLabel)}
            </span>
            <SegmentedControl
              label={t(($) => $.weekly.cycleWorkbench.weeksLabel)}
              value={durationWeeks}
              options={DURATIONS.map((w) => ({
                value: w,
                label: t(($) => $.weekly.cycleWorkbench.weeksOption, { count: Number(w) }),
              }))}
              onChange={(val) => setDurationWeeks(val as (typeof DURATIONS)[number])}
              variant="option"
            />
          </div>

          <div className={styles.controlCell}>
            <span className={styles.controlLabel}>
              {t(($) => $.weekly.cycleWorkbench.daysPerWeekLabel)}
            </span>
            <SegmentedControl
              label={t(($) => $.weekly.cycleWorkbench.daysPerWeekLabel)}
              value={daysPerWeek}
              options={FREQUENCIES.map((d) => ({
                value: d,
                label: t(($) => $.weekly.cycleWorkbench.daysOption, { count: Number(d) }),
              }))}
              onChange={(val) => setDaysPerWeek(val as (typeof FREQUENCIES)[number])}
              variant="option"
            />
          </div>
        </div>

        <div className={styles.bottomControls}>
          <Checkbox
            checked={deloadFinalWeek}
            onChange={(event) => setDeloadFinalWeek(event.target.checked)}
          >
            {t(($) => $.weekly.cycleWorkbench.deloadLabel)}
          </Checkbox>

          <FloatingField
            label={t(($) => $.weekly.cycleWorkbench.instructionLabel)}
            className={styles.instructionField}
          >
            <input
              type="text"
              maxLength={300}
              value={instruction}
              placeholder={t(($) => $.weekly.cycleWorkbench.instructionPlaceholder)}
              onChange={(event) => setInstruction(event.target.value)}
            />
          </FloatingField>
        </div>

        {jio.plan && !jio.aiEnabled && (
          <p className={styles.upgradeHint}>{t(($) => $.weekly.cycleWorkbench.deepUpgradeHint)}</p>
        )}
      </div>

      {!draft ? (
        <div className={styles.emptyStage}>
          <svg className={styles.emptyWaveSvg} viewBox="0 0 280 56" fill="none" aria-hidden="true">
            <line className={styles.emptyBaseline} x1="16" y1="48" x2="264" y2="48" />
            <rect className={styles.emptyBar} x="24" y="28" width="24" height="16" rx="4" />
            <rect className={styles.emptyBar} x="64" y="22" width="24" height="22" rx="4" />
            <rect className={styles.emptyBar} x="104" y="16" width="24" height="28" rx="4" />
            <rect className={styles.emptyBar} x="144" y="10" width="24" height="34" rx="4" />
            <rect className={styles.emptyBarPeak} x="184" y="6" width="24" height="38" rx="4" />
            <rect className={styles.emptyBarDeload} x="224" y="30" width="24" height="14" rx="4" />
          </svg>
          <p className={styles.emptyText}>{t(($) => $.weekly.cycleWorkbench.emptyDraft)}</p>
        </div>
      ) : (
        <div className={styles.draftWorkspace}>
          <section className={styles.summaryPanel}>
            <div className={styles.summaryHead}>
              <div className={styles.summaryCopy}>
                <div className={styles.summaryEyebrow}>
                  <span className={styles.goalPill}>{goalLabel(draft.goal, t)}</span>
                  <span className={styles.summarySpec}>
                    {t(($) => $.weekly.cycleWorkbench.weeksOption, { count: draft.durationWeeks })}
                  </span>
                </div>
                <h3>{draft.scheduleName}</h3>
                <p>{draft.rationale}</p>
              </div>
              <LoadingButton
                type="button"
                size="md"
                width="auto"
                busy={activating}
                busyLabel={t(($) => $.weekly.cycleWorkbench.activating)}
                disabled={activating || generating}
                onClick={() => void handleActivate()}
              >
                <ArrowButtonContent
                  direction="right"
                  label={t(($) => $.weekly.cycleWorkbench.activate)}
                />
              </LoadingButton>
            </div>

            <div className={styles.waveSection}>
              <div className={styles.sectionHeaderRow}>
                <h4>
                  <GlossaryText text={t(($) => $.weekly.cycleWorkbench.timelineTitle)} />
                </h4>
              </div>
              <div className={styles.waveGrid}>
                {draft.weeks.map((week) => {
                  const volHeight = Math.round(
                    Math.min(44, Math.max(10, week.volumeMultiplier * 36)),
                  )
                  const intHeight = Math.round(
                    Math.min(44, Math.max(10, week.intensityMultiplier * 36)),
                  )
                  return (
                    <div key={week.weekNumber} className={styles.weekNode} data-phase={week.phase}>
                      <div className={styles.weekHead}>
                        <span className={styles.weekIndex}>W{laneNumber(week.weekNumber)}</span>
                        <span className={styles.phaseTag}>
                          <GlossaryText text={t(($) => $.weekly.mesocycle.phases[week.phase])} />
                        </span>
                      </div>

                      <svg
                        className={styles.waveMeter}
                        viewBox="0 0 64 48"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <line className={styles.waveAxis} x1="0" y1="47" x2="64" y2="47" />
                        <rect
                          className={styles.waveVolBar}
                          x="8"
                          y={46 - volHeight}
                          width="20"
                          height={volHeight}
                          rx="4"
                        />
                        <rect
                          className={styles.waveIntBar}
                          x="36"
                          y={46 - intHeight}
                          width="20"
                          height={intHeight}
                          rx="4"
                        />
                      </svg>

                      <div className={styles.weekMetrics}>
                        <span className={styles.weekRir}>
                          <GlossaryText
                            text={t(($) => $.weekly.mesocycle.rirTarget, {
                              rir: week.targetRir.toFixed(1),
                            })}
                          />
                        </span>
                        <span className={styles.weekRatio}>
                          {Math.round(week.volumeMultiplier * 100)}% /{' '}
                          {Math.round(week.intensityMultiplier * 100)}%
                        </span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          </section>

          <div className={styles.splitLayout}>
            <section className={styles.boardColumn} aria-labelledby="cycle-board-title">
              <div className={styles.sectionHeaderRow}>
                <h4 id="cycle-board-title">{t(($) => $.weekly.cycleWorkbench.boardTitle)}</h4>
              </div>
              <div className={styles.daysGrid}>
                {draft.days.map((day) => {
                  const plan = day.planKey ? planByKey.get(day.planKey) : undefined
                  return (
                    <article key={day.dayOfWeek} className={styles.dayCard} data-type={day.dayType}>
                      <header className={styles.dayHead}>
                        <div className={styles.dayIdentity}>
                          <span className={styles.dayLane} aria-hidden="true">
                            {laneNumber(day.dayOfWeek)}
                          </span>
                          <div className={styles.dayTextGroup}>
                            <span className={styles.dayName}>
                              {t(($) => $.weekly.days[dayOfWeekKey(day.dayOfWeek)])}
                            </span>
                            <strong className={styles.dayTitle}>
                              {day.dayType === 'TRAINING'
                                ? (plan?.name ?? day.label)
                                : t(($) => $.weekly.restShort)}
                            </strong>
                          </div>
                        </div>
                        <TextButton
                          type="button"
                          size="sm"
                          tone="muted"
                          onClick={() => toggleDayType(day)}
                        >
                          {day.dayType === 'TRAINING'
                            ? t(($) => $.weekly.cycleWorkbench.toggleRest)
                            : t(($) => $.weekly.cycleWorkbench.toggleTrain)}
                        </TextButton>
                      </header>

                      {day.dayType === 'TRAINING' && plan && (
                        <ul className={styles.exerciseList}>
                          {plan.exercises.map((ex) => (
                            <li key={ex.exerciseId} className={styles.exerciseRow}>
                              <span className={styles.exerciseName}>
                                <ExerciseTerm exerciseId={ex.exerciseId}>{ex.name}</ExerciseTerm>
                              </span>
                              <div className={styles.setsStepper}>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  shape="circle"
                                  onClick={() => updateExerciseSets(plan.key, ex.exerciseId, -1)}
                                >
                                  −
                                </Button>
                                <span className={styles.setsCount}>
                                  <strong>{ex.sets}</strong>
                                  <span>{t(($) => $.weekly.cycleWorkbench.setsUnit)}</span>
                                </span>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  shape="circle"
                                  onClick={() => updateExerciseSets(plan.key, ex.exerciseId, 1)}
                                >
                                  +
                                </Button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )}
                    </article>
                  )
                })}
              </div>
            </section>

            {muscleVolumes.length > 0 && (
              <aside className={styles.telemetryColumn} aria-labelledby="cycle-volume-title">
                <div className={styles.telemetryPanel}>
                  <header className={styles.telemetryHead}>
                    <h4 id="cycle-volume-title">
                      <GlossaryText text={t(($) => $.weekly.cycleWorkbench.volumeTitle)} />
                    </h4>
                    <span className={styles.telemetryTotal}>
                      <strong>{totalWeeklySets}</strong>
                      <span>{t(($) => $.weekly.cycleWorkbench.setsUnit)}</span>
                    </span>
                  </header>

                  <div className={styles.volumeLedger}>
                    {muscleVolumes.map((item) => {
                      const fillWidth = Math.min(120, Math.max(4, (item.effectiveSets / 24) * 120))
                      return (
                        <div key={item.muscle} className={styles.volumeRow} data-zone={item.zone}>
                          <div className={styles.volumeHead}>
                            <span className={styles.volumeMuscle}>
                              {muscleLabel(item.muscle, t)}
                            </span>
                            <span className={styles.volumeMeta}>
                              <strong className={styles.volumeFigure}>{item.effectiveSets}</strong>
                              <span className={styles.volumeUnit}>
                                {t(($) => $.weekly.cycleWorkbench.setsUnit)}
                              </span>
                              <span className={styles.zoneTag}>
                                {t(($) => $.weekly.volumeZone[item.zone])}
                              </span>
                            </span>
                          </div>
                          <svg
                            className={styles.volumeSvg}
                            viewBox="0 0 120 8"
                            preserveAspectRatio="none"
                            aria-hidden="true"
                          >
                            <rect
                              className={styles.volumeTrackSvg}
                              x="0"
                              y="1"
                              width="120"
                              height="6"
                              rx="3"
                            />
                            <rect
                              className={styles.volumeOptimalSvg}
                              x="50"
                              y="0"
                              width="50"
                              height="8"
                              rx="2"
                            />
                            <rect
                              className={styles.volumeFillSvg}
                              x="0"
                              y="1"
                              width={fillWidth}
                              height="6"
                              rx="3"
                            />
                          </svg>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </aside>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
