import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { TextButton } from '@/shared/ui/TextButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import styles from './TrainingLiveStage.module.css'

type SetKind = 'WARMUP' | 'NORMAL' | 'DROP' | 'FAILURE'

type SimSet = {
  id: number
  kind: SetKind
  weight: number
  reps: number
  prevWeight: number
  prevReps: number
  completed: boolean
}

const initialSets = (): SimSet[] => [
  { id: 1, kind: 'WARMUP', weight: 50, reps: 10, prevWeight: 50, prevReps: 10, completed: true },
  { id: 2, kind: 'NORMAL', weight: 80, reps: 8, prevWeight: 80, prevReps: 8, completed: false },
  { id: 3, kind: 'NORMAL', weight: 80, reps: 8, prevWeight: 77.5, prevReps: 8, completed: false },
]

const kindOrder: SetKind[] = ['NORMAL', 'WARMUP', 'DROP', 'FAILURE']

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
  const copyReveal = useReveal<HTMLDivElement>()
  const stepsReveal = useReveal<HTMLOListElement>()
  const progressFillRef = useRef<HTMLSpanElement>(null)

  const [swappedExercise, setSwappedExercise] = useState(false)
  const [sets, setSets] = useState<SimSet[]>(initialSets)
  const [restSeconds, setRestSeconds] = useState(0)
  const [jioApplied, setJioApplied] = useState(false)
  const [deloadMode, setDeloadMode] = useState(false)

  const activeIndex = sets.findIndex((s) => !s.completed)
  const allCompleted = activeIndex === -1
  const completedCount = sets.filter((s) => s.completed).length
  const progressPct = Math.round((completedCount / sets.length) * 100)

  useEffect(() => {
    progressFillRef.current?.style.setProperty('--sim-progress', `${progressPct}%`)
  }, [progressPct])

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

  const showJioNudge = sets[1].completed && !sets[2].completed && !jioApplied

  const updateSet = (id: number, updater: (prev: SimSet) => SimSet) => {
    setSets((current) => current.map((item) => (item.id === id ? updater(item) : item)))
  }

  const handleComplete = (index: number) => {
    if (index !== activeIndex) return
    setSets((current) =>
      current.map((item, idx) => (idx === index ? { ...item, completed: true } : item)),
    )
    if (index < sets.length - 1) {
      setRestSeconds(90)
    } else {
      setRestSeconds(0)
    }
  }

  const handleApplyJio = () => {
    setSets((current) =>
      current.map((item, idx) =>
        idx === 2 ? { ...item, weight: swappedExercise ? 32.5 : 82.5, reps: 8 } : item,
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
                prevWeight: next ? 27.5 : 80,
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

  return (
    <section id="training" className={styles.section} aria-labelledby="training-title">
      <div className={styles.inner}>
        <div className={styles.topGrid}>
          <div ref={copyReveal} className={styles.copyColumn}>
            <span className={styles.eyebrow}>
              <span className={styles.eyebrowDot} aria-hidden="true" />
              {t(($) => $.training.eyebrow)}
            </span>
            <h2 id="training-title" className={styles.heading}>
              {t(($) => $.training.titleFirst)}
              <br />
              {t(($) => $.training.titleSecond)}
            </h2>
            <p className={styles.description}>{t(($) => $.training.description)}</p>
            <div className={styles.featureTags}>
              <span className={styles.featureTag}>{t(($) => $.training.tags.queue)}</span>
              <span className={styles.featureTag}>{t(($) => $.training.tags.deload)}</span>
              <span className={styles.featureTag}>{t(($) => $.training.tags.pr)}</span>
            </div>
          </div>

          <div className={styles.consoleWrap}>
            <div className={styles.captionRow}>
              <span className={styles.caption}>{t(($) => $.previewLabel)}</span>
              <TextButton size="sm" onClick={handleReset}>
                {t(($) => $.training.reset)}
              </TextButton>
            </div>
            <div className={styles.console}>
              <div className={styles.consoleHead}>
                <span className={styles.statusBadge} data-state={statusState}>
                  <span className={styles.statusDot} aria-hidden="true" />
                  {allCompleted
                    ? t(($) => $.training.statusDone)
                    : restSeconds > 0
                      ? t(($) => $.training.statusRest, { time: formatTimer(restSeconds) })
                      : t(($) => $.training.statusActive)}
                </span>
                <div className={styles.headActions}>
                  <button
                    type="button"
                    className={styles.subButton}
                    data-active={swappedExercise}
                    onClick={handleSwapExercise}
                  >
                    {swappedExercise
                      ? t(($) => $.training.swappedBadge)
                      : t(($) => $.training.swapAction)}
                  </button>
                </div>
              </div>

              <div className={styles.progressTrack} aria-hidden="true">
                <span ref={progressFillRef} className={styles.progressFill} />
              </div>

              <div className={styles.exerciseRow}>
                <div>
                  <h3 className={styles.exerciseName}>
                    {swappedExercise
                      ? t(($) => $.training.altExercise)
                      : t(($) => $.training.mainExercise)}
                  </h3>
                  <p className={styles.exerciseMeta}>{t(($) => $.training.exerciseMeta)}</p>
                </div>
                <div className={styles.telemetryPair}>
                  <div className={styles.metricItem}>
                    <span className={styles.metricLabel}>{t(($) => $.training.volumeLabel)}</span>
                    <span className={styles.metricValue}>
                      <span className={styles.figure}>
                        <AnimatedNumber value={effectiveVolume} duration={360} fromZero={false} />
                      </span>
                      <span className={styles.unit}>kg</span>
                    </span>
                  </div>
                  <div className={styles.metricItem}>
                    <span className={styles.metricLabel}>{t(($) => $.training.e1rmLabel)}</span>
                    <span className={styles.metricValue}>
                      <span className={styles.figure}>
                        <AnimatedNumber
                          value={bestE1rm}
                          decimals={1}
                          duration={360}
                          fromZero={false}
                        />
                      </span>
                      <span className={styles.unit}>kg</span>
                    </span>
                  </div>
                </div>
              </div>

              <div className={styles.setList}>
                {sets.map((set, index) => {
                  const status = set.completed
                    ? 'completed'
                    : index === activeIndex
                      ? 'active'
                      : 'pending'
                  const editable = !set.completed
                  return (
                    <div key={set.id} className={styles.setRow} data-status={status}>
                      <button
                        type="button"
                        className={styles.typeBadge}
                        data-kind={set.kind}
                        disabled={set.completed}
                        aria-label={t(($) => $.training.cycleSetType)}
                        onClick={() =>
                          updateSet(set.id, (prev) => ({
                            ...prev,
                            kind: kindOrder[(kindOrder.indexOf(prev.kind) + 1) % kindOrder.length],
                          }))
                        }
                      >
                        {kindLabel(set.kind)}
                      </button>

                      <div className={styles.setInfo}>
                        <div className={styles.setValues}>
                          <span className={styles.valueGroup}>
                            {editable && (
                              <button
                                type="button"
                                className={styles.stepBtn}
                                aria-label={t(($) => $.training.minusWeight)}
                                onClick={() =>
                                  updateSet(set.id, (p) => ({
                                    ...p,
                                    weight: Math.max(0, p.weight - 2.5),
                                  }))
                                }
                              >
                                -2.5
                              </button>
                            )}
                            <span className={styles.valueText}>
                              <span className={styles.figure}>{set.weight}</span>
                              <span className={styles.unit}>kg</span>
                            </span>
                            {editable && (
                              <button
                                type="button"
                                className={styles.stepBtn}
                                aria-label={t(($) => $.training.plusWeight)}
                                onClick={() =>
                                  updateSet(set.id, (p) => ({ ...p, weight: p.weight + 2.5 }))
                                }
                              >
                                +2.5
                              </button>
                            )}
                          </span>

                          <span className={styles.valueGroup}>
                            {editable && (
                              <button
                                type="button"
                                className={styles.stepBtn}
                                aria-label={t(($) => $.training.minusRep)}
                                onClick={() =>
                                  updateSet(set.id, (p) => ({
                                    ...p,
                                    reps: Math.max(1, p.reps - 1),
                                  }))
                                }
                              >
                                -1
                              </button>
                            )}
                            <span className={styles.valueText}>
                              <span className={styles.figure}>{set.reps}</span>
                              <span className={styles.unit}>{t(($) => $.training.repUnit)}</span>
                            </span>
                            {editable && (
                              <button
                                type="button"
                                className={styles.stepBtn}
                                aria-label={t(($) => $.training.plusRep)}
                                onClick={() =>
                                  updateSet(set.id, (p) => ({ ...p, reps: p.reps + 1 }))
                                }
                              >
                                +1
                              </button>
                            )}
                          </span>
                        </div>
                        <span className={styles.prevHint}>
                          {t(($) => $.training.previousSet, {
                            weight: set.prevWeight,
                            reps: set.prevReps,
                          })}
                        </span>
                      </div>

                      <button
                        type="button"
                        className={styles.completeBtn}
                        data-active={index === activeIndex}
                        data-done={set.completed}
                        disabled={index !== activeIndex}
                        aria-label={t(($) => $.training.completeSet)}
                        onClick={() => handleComplete(index)}
                      >
                        <svg
                          viewBox="0 0 16 16"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.8"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="m3.5 8.5 3 3 6-6" />
                        </svg>
                      </button>
                    </div>
                  )
                })}
              </div>

              {restSeconds > 0 && !allCompleted && (
                <div className={styles.restBar}>
                  <span className={styles.restTimer}>
                    <strong>{t(($) => $.training.restingLabel)}</strong>
                    <span className={styles.figure}>{formatTimer(restSeconds)}</span>
                  </span>
                  <TextButton tone="brand" size="sm" onClick={() => setRestSeconds(0)}>
                    {t(($) => $.training.skipRest)}
                  </TextButton>
                </div>
              )}

              {showJioNudge && (
                <div className={styles.jioNudge}>
                  <span className={styles.jioNudgeText}>
                    {t(($) => $.training.jioSuggestion, {
                      weight: swappedExercise ? 32.5 : 82.5,
                    })}
                  </span>
                  <button type="button" className={styles.jioApplyBtn} onClick={handleApplyJio}>
                    {t(($) => $.training.applySuggestion)}
                  </button>
                </div>
              )}

              {allCompleted && (
                <div className={styles.doneBanner}>
                  {t(($) => $.training.doneBanner, { volume: effectiveVolume })}
                </div>
              )}
            </div>
          </div>
        </div>

        <ol ref={stepsReveal} className={styles.steps}>
          <li>
            <span className={styles.stepNumber} aria-hidden="true">
              01
            </span>
            <h3>{t(($) => $.training.step1Title)}</h3>
            <p>{t(($) => $.training.step1Desc)}</p>
          </li>
          <li>
            <span className={styles.stepNumber} aria-hidden="true">
              02
            </span>
            <h3>{t(($) => $.training.step2Title)}</h3>
            <p>{t(($) => $.training.step2Desc)}</p>
          </li>
          <li>
            <span className={styles.stepNumber} aria-hidden="true">
              03
            </span>
            <h3>{t(($) => $.training.step3Title)}</h3>
            <p>{t(($) => $.training.step3Desc)}</p>
          </li>
        </ol>

        <div className={styles.weekPanel}>
          <div className={styles.weekHeader}>
            <div className={styles.weekTitleGroup}>
              <h3 className={styles.weekTitle}>{t(($) => $.training.weekTitle)}</h3>
              <p className={styles.weekSubtitle}>
                {deloadMode
                  ? t(($) => $.training.weekDeloadNote)
                  : t(($) => $.training.weekNormalNote)}
              </p>
            </div>
            <button
              type="button"
              className={styles.deloadToggle}
              aria-pressed={deloadMode}
              onClick={() => setDeloadMode((v) => !v)}
            >
              {deloadMode
                ? t(($) => $.training.deloadActiveBtn)
                : t(($) => $.training.deloadIdleBtn)}
            </button>
          </div>
          <div className={styles.weekBars} data-deload={deloadMode}>
            {weekPlan.map((day) => {
              const setsCount = deloadMode ? day.deloadSets : day.normalSets
              return (
                <div
                  key={day.key}
                  className={styles.dayCard}
                  data-kind={day.load === 'rest' ? 'rest' : 'train'}
                  data-load={day.load}
                >
                  <div className={styles.pillarTrack} aria-hidden="true">
                    <span className={styles.pillar} />
                  </div>
                  <span className={styles.dayName}>{t(($) => $.training.days[day.key])}</span>
                  <span className={styles.dayFocus}>
                    {t(($) => $.training.focuses[day.focusKey])}
                  </span>
                  <span className={styles.daySets}>
                    {setsCount > 0
                      ? t(($) => $.training.daySetsCount, { count: setsCount })
                      : t(($) => $.training.dayRestLabel)}
                  </span>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
