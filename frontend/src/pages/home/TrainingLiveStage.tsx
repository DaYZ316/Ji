import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { JioIcon } from '@/shared/jio/JioIcon'
import { Button } from '@/shared/ui/Button'
import { GlossaryTerm } from '@/shared/ui/glossary/GlossaryTerm'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { NumberField } from '@/shared/ui/NumberField'
import { TextButton } from '@/shared/ui/TextButton'
import { RollingNumber } from './HomeMotion'
import { HomeSectionHeader } from './HomeSectionHeader'
import styles from './TrainingLiveStage.module.css'
import { useHomeReveal } from './useHomeReveal'

type SetKind = 'WARMUP' | 'NORMAL' | 'DROP' | 'FAILURE'

type SimSet = {
  id: number
  kind: SetKind
  weight: number
  reps: number
  prevWeight: number
  prevReps: number
  rpe: number | null
  completed: boolean
}

const REST_TARGET_SECONDS = 90
const RPE_OPTIONS = [6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10] as const
const KIND_ORDER: SetKind[] = ['NORMAL', 'WARMUP', 'DROP', 'FAILURE']

const initialSets = (): SimSet[] => [
  {
    id: 1,
    kind: 'WARMUP',
    weight: 50,
    reps: 10,
    prevWeight: 50,
    prevReps: 10,
    rpe: null,
    completed: true,
  },
  {
    id: 2,
    kind: 'NORMAL',
    weight: 75,
    reps: 8,
    prevWeight: 75,
    prevReps: 8,
    rpe: 7.5,
    completed: true,
  },
  {
    id: 3,
    kind: 'NORMAL',
    weight: 80,
    reps: 8,
    prevWeight: 77.5,
    prevReps: 8,
    rpe: null,
    completed: false,
  },
  {
    id: 4,
    kind: 'NORMAL',
    weight: 80,
    reps: 8,
    prevWeight: 77.5,
    prevReps: 8,
    rpe: null,
    completed: false,
  },
]

const weekPlan = [
  { key: 'mon', focusKey: 'push', load: 'high', normalSets: 16, deloadSets: 10 },
  { key: 'tue', focusKey: 'pull', load: 'high', normalSets: 16, deloadSets: 10 },
  { key: 'wed', focusKey: 'rest', load: 'rest', normalSets: 0, deloadSets: 0 },
  { key: 'thu', focusKey: 'legs', load: 'high', normalSets: 18, deloadSets: 11 },
  { key: 'fri', focusKey: 'upper', load: 'mid', normalSets: 14, deloadSets: 8 },
  { key: 'sat', focusKey: 'rest', load: 'rest', normalSets: 0, deloadSets: 0 },
  { key: 'sun', focusKey: 'rest', load: 'rest', normalSets: 0, deloadSets: 0 },
] as const

export function TrainingLiveStage() {
  const { t } = useTranslation('home')
  const { ref: copyRevealRef, revealed: copyRevealed } = useHomeReveal<HTMLDivElement>()
  const { ref: consoleRevealRef, revealed: consoleRevealed } = useHomeReveal<HTMLDivElement>()
  const { ref: stepsRevealRef, revealed: stepsRevealed } = useHomeReveal<HTMLOListElement>()
  const { ref: weekRevealRef, revealed: weekRevealed } = useHomeReveal<HTMLDivElement>()
  const [swappedExercise, setSwappedExercise] = useState(false)
  const [sets, setSets] = useState<SimSet[]>(initialSets)
  const [restSeconds, setRestSeconds] = useState(0)
  const [rpeOpen, setRpeOpen] = useState(false)
  const [jioApplied, setJioApplied] = useState(false)
  const [deloadMode, setDeloadMode] = useState(false)

  const activeIndex = sets.findIndex((s) => !s.completed)
  const allCompleted = activeIndex === -1

  useEffect(() => {
    if (restSeconds <= 0) return
    const timer = window.setInterval(() => {
      setRestSeconds((prev) => (prev <= 1 ? 0 : prev - 1))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [restSeconds])

  // Match Ji backend rule: warmups are excluded from effective volume & e1RM
  const effectiveSets = sets.filter((s) => s.completed && s.kind !== 'WARMUP')
  const effectiveVolume = effectiveSets.reduce((sum, s) => sum + s.weight * s.reps, 0)
  const bestE1rm = effectiveSets.reduce((best, s) => {
    const est = s.weight * (1 + s.reps / 30)
    return Math.max(best, est)
  }, 0)

  const showJioNudge = sets[2].completed && !sets[3].completed && !jioApplied

  const updateSet = (id: number, updater: (prev: SimSet) => SimSet) => {
    setSets((current) => current.map((item) => (item.id === id ? updater(item) : item)))
  }

  const handleComplete = (index: number) => {
    if (index !== activeIndex) return
    setSets((current) =>
      current.map((item, idx) => (idx === index ? { ...item, completed: true } : item)),
    )
    setRpeOpen(false)
    if (index < sets.length - 1) {
      setRestSeconds(REST_TARGET_SECONDS)
    } else {
      setRestSeconds(0)
    }
  }

  const handleApplyJio = () => {
    setSets((current) =>
      current.map((item, idx) =>
        idx === 3 ? { ...item, weight: swappedExercise ? 32.5 : 82.5, reps: 8 } : item,
      ),
    )
    setJioApplied(true)
  }

  const handleSwapExercise = () => {
    setSwappedExercise((prev) => {
      const next = !prev
      setSets((current) =>
        current.map((item) =>
          item.completed
            ? item
            : {
                ...item,
                weight: next ? 30 : 80,
                prevWeight: next ? 27.5 : 77.5,
              },
        ),
      )
      setJioApplied(false)
      return next
    })
  }

  const handleReset = () => {
    setSwappedExercise(false)
    setSets(initialSets())
    setRestSeconds(0)
    setRpeOpen(false)
    setJioApplied(false)
  }

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  const kindLabel = (kind: SetKind) => {
    if (kind === 'WARMUP') return t(($) => $.training.setTypes.warmup)
    if (kind === 'DROP') return t(($) => $.training.setTypes.drop)
    if (kind === 'FAILURE') return t(($) => $.training.setTypes.failure)
    return t(($) => $.training.setTypes.normal)
  }

  const statusState = allCompleted ? 'done' : restSeconds > 0 ? 'rest' : 'active'
  const restProgress = Math.max(0, Math.min(1, restSeconds / REST_TARGET_SECONDS))
  const exerciseThumbSrc = swappedExercise
    ? '/exercise-media/free-exercise-db/Incline_Dumbbell_Press-0.webp'
    : '/exercise-media/free-exercise-db/Barbell_Bench_Press_-_Medium_Grip-0.webp'

  return (
    <section id="training" className={styles.section} aria-labelledby="training-title">
      <div className={styles.inner}>
        <div className={styles.topGrid}>
          <HomeSectionHeader
            step={1}
            headerRef={copyRevealRef}
            revealed={copyRevealed}
            label={t(($) => $.training.eyebrow)}
            headingId="training-title"
            headingStepMs={32}
            headingMaxSpanMs={460}
            headingSegments={[
              { text: t(($) => $.training.titleFirst), breakAfter: true },
              { text: t(($) => $.training.titleSecond) },
            ]}
            description={t(($) => $.training.description)}
          >
            <div className={styles.featureTags} data-revealed={copyRevealed ? 'true' : undefined}>
              <span className={styles.featureTag}>
                <GlossaryText text={t(($) => $.training.tags.queue)} />
              </span>
              <span className={styles.featureTag}>
                <GlossaryText text={t(($) => $.training.tags.deload)} />
              </span>
              <span className={styles.featureTag}>
                <GlossaryText text={t(($) => $.training.tags.pr)} />
              </span>
            </div>
          </HomeSectionHeader>

          <div
            ref={consoleRevealRef}
            className={styles.consoleWrap}
            data-revealed={consoleRevealed ? 'true' : undefined}
          >
            <div className={styles.captionRow}>
              <span className={styles.caption}>{t(($) => $.previewLabel)}</span>
              <TextButton size="sm" onClick={handleReset}>
                {t(($) => $.training.reset)}
              </TextButton>
            </div>

            <div className={styles.console}>
              <div className={styles.consoleBody}>
                <div className={styles.exerciseHead}>
                  <div className={styles.exerciseIdentity}>
                    <img
                      className={styles.exerciseThumb}
                      src={exerciseThumbSrc}
                      alt=""
                      width={52}
                      height={52}
                      loading="lazy"
                    />
                    <div className={styles.exerciseTitleBlock}>
                      <h3 className={styles.exerciseName}>
                        {swappedExercise
                          ? t(($) => $.training.altExercise)
                          : t(($) => $.training.mainExercise)}
                      </h3>
                      <span className={styles.phaseMeta} data-state={statusState}>
                        {allCompleted
                          ? t(($) => $.training.statusDone)
                          : restSeconds > 0
                            ? t(($) => $.training.statusRest, { time: formatTimer(restSeconds) })
                            : t(($) => $.training.setProgress, {
                                current: activeIndex + 1,
                                total: sets.length,
                              })}
                      </span>
                    </div>
                  </div>
                  <span className={styles.substituteInline}>
                    <span className={styles.substitutePrompt}>
                      {swappedExercise
                        ? t(($) => $.training.swappedPrompt)
                        : t(($) => $.training.swapPrompt)}
                    </span>
                    <TextButton
                      tone="brand"
                      size="sm"
                      className={styles.substituteAction}
                      aria-pressed={swappedExercise}
                      onClick={handleSwapExercise}
                    >
                      {swappedExercise
                        ? t(($) => $.training.swappedBadge)
                        : t(($) => $.training.swapAction)}
                    </TextButton>
                  </span>
                </div>

                <div className={styles.telemetryStrip}>
                  <div className={styles.metricItem}>
                    <span className={styles.metricLabel}>
                      <GlossaryText text={t(($) => $.training.volumeLabel)} />
                    </span>
                    <span className={styles.metricValue}>
                      <span className={`${styles.figure} ${styles.metricFigure}`}>
                        <RollingNumber
                          value={effectiveVolume}
                          active={consoleRevealed}
                          delay={200}
                          duration={860}
                        />
                      </span>
                      <span className={styles.unit}>kg</span>
                    </span>
                  </div>
                  <div className={styles.metricItem}>
                    <span className={styles.metricLabel}>
                      <GlossaryText text={t(($) => $.training.e1rmLabel)} />
                    </span>
                    <span className={styles.metricValue}>
                      <span className={`${styles.figure} ${styles.metricFigure}`}>
                        <RollingNumber
                          value={bestE1rm}
                          decimals={1}
                          active={consoleRevealed}
                          delay={290}
                          duration={860}
                        />
                      </span>
                      <span className={styles.unit}>kg</span>
                    </span>
                  </div>
                </div>

                <div className={styles.setTable}>
                  <div className={styles.setHeader} aria-hidden="true">
                    <span>{t(($) => $.training.colSet)}</span>
                    <span>
                      {t(($) => $.training.colWeight)} <span className={styles.colUnit}>kg</span>
                    </span>
                    <span>
                      {t(($) => $.training.colReps)}{' '}
                      <span className={styles.colUnit}>{t(($) => $.training.repUnit)}</span>
                    </span>
                    <span>{t(($) => $.training.colAction)}</span>
                  </div>

                  <ol className={styles.setRows}>
                    {sets.map((set, index) => {
                      const status = set.completed
                        ? 'completed'
                        : index === activeIndex
                          ? 'active'
                          : 'pending'
                      const isActive = status === 'active'
                      const isResting = isActive && restSeconds > 0
                      return (
                        <li
                          key={set.id}
                          className={styles.setRow}
                          data-status={status}
                          data-kind={set.kind}
                        >
                          <div className={styles.typeCell}>
                            {set.completed ? (
                              <span className={styles.typeStatic}>
                                <span className={styles.setIndex}>
                                  {String(index + 1).padStart(2, '0')}
                                </span>
                                {set.kind !== 'NORMAL' && (
                                  <span className={styles.typeBadge} data-kind={set.kind}>
                                    {kindLabel(set.kind)}
                                  </span>
                                )}
                              </span>
                            ) : (
                              <button
                                type="button"
                                className={styles.typeButton}
                                aria-label={t(($) => $.training.cycleSetType)}
                                onClick={() =>
                                  updateSet(set.id, (prev) => ({
                                    ...prev,
                                    kind: KIND_ORDER[
                                      (KIND_ORDER.indexOf(prev.kind) + 1) % KIND_ORDER.length
                                    ],
                                  }))
                                }
                              >
                                <span className={styles.setIndex}>
                                  {String(index + 1).padStart(2, '0')}
                                </span>
                                {set.kind !== 'NORMAL' && (
                                  <span className={styles.typeBadge} data-kind={set.kind}>
                                    {kindLabel(set.kind)}
                                  </span>
                                )}
                              </button>
                            )}
                          </div>

                          <div className={styles.fieldColumn}>
                            {set.completed ? (
                              <span className={styles.valueReadout}>
                                <span className={`${styles.figure} ${styles.valueFigure}`}>
                                  {set.weight}
                                </span>
                                <span className={styles.valueUnit}>kg</span>
                              </span>
                            ) : (
                              <StageValueField
                                label={t(($) => $.training.colWeight)}
                                ariaLabel={`${t(($) => $.training.colWeight)} ${set.weight} kg`}
                                unit="kg"
                                value={set.weight}
                                min={0}
                                max={500}
                                step={0.5}
                                onChange={(next) =>
                                  updateSet(set.id, (p) => ({ ...p, weight: next }))
                                }
                              />
                            )}
                          </div>

                          <div className={styles.fieldColumn}>
                            {set.completed ? (
                              <span className={styles.valueReadout}>
                                <span className={`${styles.figure} ${styles.valueFigure}`}>
                                  {set.reps}
                                </span>
                                <span className={styles.valueUnit}>
                                  {t(($) => $.training.repUnit)}
                                </span>
                              </span>
                            ) : (
                              <StageValueField
                                label={t(($) => $.training.colReps)}
                                ariaLabel={`${t(($) => $.training.colReps)} ${set.reps} ${t(($) => $.training.repUnit)}`}
                                unit={t(($) => $.training.repUnit)}
                                value={set.reps}
                                min={1}
                                max={100}
                                step={1}
                                onChange={(next) =>
                                  updateSet(set.id, (p) => ({ ...p, reps: next }))
                                }
                              />
                            )}
                          </div>

                          <div className={styles.actionCell}>
                            {set.completed ? (
                              <span className={styles.doneMark} aria-hidden="true">
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                >
                                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                                </svg>
                              </span>
                            ) : isResting ? (
                              <button
                                type="button"
                                className={styles.restRingButton}
                                aria-label={t(($) => $.training.skipRestAria)}
                                onClick={() => setRestSeconds(0)}
                              >
                                <svg
                                  className={styles.restRingSvg}
                                  viewBox="0 0 44 44"
                                  aria-hidden="true"
                                >
                                  <circle
                                    className={styles.restRingTrack}
                                    cx="22"
                                    cy="22"
                                    r="19.5"
                                  />
                                  <circle
                                    className={styles.restRingValue}
                                    cx="22"
                                    cy="22"
                                    r="19.5"
                                    pathLength={1}
                                    strokeDasharray={1}
                                    strokeDashoffset={1 - restProgress}
                                  />
                                </svg>
                                <strong aria-hidden="true">{formatTimer(restSeconds)}</strong>
                              </button>
                            ) : isActive ? (
                              <Button
                                shape="circle"
                                className={styles.completeButton}
                                aria-label={t(($) => $.training.completeSet)}
                                onClick={() => handleComplete(index)}
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  aria-hidden="true"
                                >
                                  <path d="m5 12.5 4.5 4.5L19 7.5" />
                                </svg>
                              </Button>
                            ) : (
                              <span className={styles.pendingLabel}>
                                {t(($) => $.training.pendingLabel)}
                              </span>
                            )}
                          </div>

                          {isActive && (
                            <div className={styles.activeFooter}>
                              <div className={styles.activeMetaLine}>
                                <span className={styles.prevGroup}>
                                  <span>
                                    {t(($) => $.training.previousSet, {
                                      weight: set.prevWeight,
                                      reps: set.prevReps,
                                    })}
                                  </span>
                                  <TextButton
                                    tone="brand"
                                    size="sm"
                                    className={styles.applyPrevBtn}
                                    onClick={() =>
                                      updateSet(set.id, (p) => ({
                                        ...p,
                                        weight: p.prevWeight,
                                        reps: p.prevReps,
                                      }))
                                    }
                                  >
                                    {t(($) => $.training.usePrev)}
                                  </TextButton>
                                </span>

                                {set.kind !== 'WARMUP' && (
                                  <button
                                    type="button"
                                    className={styles.rpeToggle}
                                    aria-expanded={rpeOpen}
                                    data-has-value={set.rpe != null || undefined}
                                    onClick={() => setRpeOpen((v) => !v)}
                                  >
                                    {set.rpe != null
                                      ? t(($) => $.training.rpeValue, { value: set.rpe })
                                      : `+ ${t(($) => $.training.rpeLabel)}`}
                                  </button>
                                )}
                              </div>

                              {set.kind !== 'WARMUP' && (
                                <div
                                  className={styles.rpeCollapse}
                                  data-open={rpeOpen}
                                  aria-hidden={!rpeOpen || undefined}
                                  inert={!rpeOpen || undefined}
                                >
                                  <div className={styles.rpeCollapseInner}>
                                    <span className={styles.rpeTrackLabel}>
                                      <GlossaryTerm term="rpe">
                                        {t(($) => $.training.rpeLabel)}
                                      </GlossaryTerm>
                                    </span>
                                    <div
                                      className={styles.rpeTrack}
                                      role="group"
                                      aria-label={t(($) => $.training.rpeLabel)}
                                    >
                                      {RPE_OPTIONS.map((option) => (
                                        <button
                                          key={option}
                                          type="button"
                                          className={styles.rpeOption}
                                          aria-pressed={set.rpe === option}
                                          onClick={() => {
                                            updateSet(set.id, (p) => ({
                                              ...p,
                                              rpe: p.rpe === option ? null : option,
                                            }))
                                            setRpeOpen(false)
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
                              )}
                            </div>
                          )}
                        </li>
                      )
                    })}
                  </ol>
                </div>

                <div
                  className={styles.bannerCollapse}
                  data-open={showJioNudge}
                  aria-hidden={!showJioNudge || undefined}
                  inert={!showJioNudge || undefined}
                >
                  <div className={styles.bannerCollapseInner}>
                    <div className={styles.jioNudge}>
                      <span className={styles.jioNudgeText}>
                        <JioIcon state="idle" active={false} className={styles.jioNudgeIcon} />
                        {t(($) => $.training.jioSuggestion, {
                          weight: swappedExercise ? 32.5 : 82.5,
                        })}
                      </span>
                      <Button size="sm" width="compact" onClick={handleApplyJio}>
                        {t(($) => $.training.applySuggestion)}
                      </Button>
                    </div>
                  </div>
                </div>

                <div
                  className={styles.bannerCollapse}
                  data-open={allCompleted}
                  aria-hidden={!allCompleted || undefined}
                  inert={!allCompleted || undefined}
                >
                  <div className={styles.bannerCollapseInner}>
                    <div className={styles.doneBanner}>
                      <svg
                        className={styles.doneBannerIcon}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="m5 12.5 4.5 4.5L19 7.5" />
                      </svg>
                      <span>
                        <GlossaryText
                          text={t(($) => $.training.doneBanner, { volume: effectiveVolume })}
                        />
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <ol
          ref={stepsRevealRef}
          className={styles.steps}
          data-revealed={stepsRevealed ? 'true' : undefined}
        >
          <li>
            <span className={styles.stepNumber} aria-hidden="true">
              01
            </span>
            <h3>{t(($) => $.training.step1Title)}</h3>
            <p>
              <GlossaryText text={t(($) => $.training.step1Desc)} />
            </p>
          </li>
          <li>
            <span className={styles.stepNumber} aria-hidden="true">
              02
            </span>
            <h3>{t(($) => $.training.step2Title)}</h3>
            <p>
              <GlossaryText text={t(($) => $.training.step2Desc)} />
            </p>
          </li>
          <li>
            <span className={styles.stepNumber} aria-hidden="true">
              03
            </span>
            <h3>
              <GlossaryText text={t(($) => $.training.step3Title)} />
            </h3>
            <p>
              <GlossaryText text={t(($) => $.training.step3Desc)} />
            </p>
          </li>
        </ol>

        <div
          ref={weekRevealRef}
          className={styles.weekPanel}
          data-revealed={weekRevealed ? 'true' : undefined}
        >
          <div className={styles.weekHeader}>
            <div className={styles.weekTitleGroup}>
              <h3 className={styles.weekTitle}>
                <GlossaryText text={t(($) => $.training.weekTitle)} />
              </h3>
              <p className={styles.weekSubtitle}>
                <GlossaryText
                  text={
                    deloadMode
                      ? t(($) => $.training.weekDeloadNote)
                      : t(($) => $.training.weekNormalNote)
                  }
                />
              </p>
            </div>
            <Button
              size="sm"
              width="compact"
              variant={deloadMode ? 'accent' : 'secondary'}
              aria-pressed={deloadMode}
              onClick={() => setDeloadMode((v) => !v)}
            >
              {deloadMode
                ? t(($) => $.training.deloadActiveBtn)
                : t(($) => $.training.deloadIdleBtn)}
            </Button>
          </div>
          <div className={styles.weekBars} data-deload={deloadMode}>
            {weekPlan.map((day, idx) => {
              const setsCount = deloadMode ? day.deloadSets : day.normalSets
              return (
                <div
                  key={day.key}
                  className={styles.dayCard}
                  data-kind={day.load === 'rest' ? 'rest' : 'train'}
                  data-load={day.load}
                >
                  <span className={styles.daySets}>
                    {setsCount > 0 ? (
                      <span
                        className={styles.dayCountRow}
                        aria-label={t(($) => $.training.daySetsCount, { count: setsCount })}
                      >
                        <span className={`${styles.figure} ${styles.dayFigure}`} aria-hidden="true">
                          <RollingNumber
                            value={setsCount}
                            active={weekRevealed}
                            delay={120 + idx * 40}
                            duration={680}
                            spin={false}
                          />
                        </span>
                        <span className={styles.dayUnit} aria-hidden="true">
                          {t(($) => $.nutrition.setsUnit)}
                        </span>
                      </span>
                    ) : (
                      <span
                        className={styles.dayRest}
                        aria-label={t(($) => $.training.dayRestLabel)}
                      >
                        —
                      </span>
                    )}
                  </span>
                  <div className={styles.pillarTrack} aria-hidden="true">
                    <span className={styles.pillar} />
                  </div>
                  <span className={styles.dayFocus}>
                    {t(($) => $.training.focuses[day.focusKey])}
                  </span>
                  <span className={styles.dayName}>{t(($) => $.training.days[day.key])}</span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

function StageValueField({
  label,
  ariaLabel,
  unit,
  value,
  min,
  max,
  step,
  onChange,
}: {
  label: string
  ariaLabel: string
  unit: string
  value: number
  min: number
  max: number
  step: number
  onChange: (value: number) => void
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

  if (!editing) {
    return (
      <button
        ref={trigger}
        type="button"
        className={styles.valueTrigger}
        aria-label={ariaLabel}
        aria-haspopup="dialog"
        onClick={() => setEditing(true)}
      >
        <span className={styles.valueReadout}>
          <span className={`${styles.figure} ${styles.valueFigure}`}>{value}</span>
          <span className={styles.valueUnit}>{unit}</span>
        </span>
      </button>
    )
  }

  return (
    <div ref={editor} className={styles.valueEditor}>
      <NumberField
        autoOpen
        compact
        label={label}
        aria-label={ariaLabel}
        unit={unit}
        value={value}
        min={min}
        max={max}
        step={step}
        onValueChange={(next) => {
          if (next === '') return
          const parsed = Number(next)
          if (Number.isFinite(parsed)) onChange(parsed)
        }}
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
