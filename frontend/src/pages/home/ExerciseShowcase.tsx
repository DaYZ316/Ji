import { type KeyboardEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button } from '@/shared/ui/Button'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import styles from './ExerciseShowcase.module.css'
import { RollingNumber, SplitHeading } from './HomeMotion'
import { useHomeReveal } from './useHomeReveal'

type Category = 'all' | 'push' | 'pull' | 'legs'
type PosePhase = 0 | 1

type ExerciseDemo = {
  id: 'squat' | 'bench' | 'deadlift' | 'pullup' | 'row' | 'press'
  category: Exclude<Category, 'all'>
  frame0: string
  frame1: string
}

const BEAT_DURATION_MS = 2000

const demos: readonly ExerciseDemo[] = [
  {
    id: 'squat',
    category: 'legs',
    frame0: '/exercise-media/free-exercise-db/Barbell_Squat-0.webp',
    frame1: '/exercise-media/free-exercise-db/Barbell_Squat-1.webp',
  },
  {
    id: 'bench',
    category: 'push',
    frame0: '/exercise-media/free-exercise-db/Barbell_Bench_Press_-_Medium_Grip-0.webp',
    frame1: '/exercise-media/free-exercise-db/Barbell_Bench_Press_-_Medium_Grip-1.webp',
  },
  {
    id: 'deadlift',
    category: 'legs',
    frame0: '/exercise-media/free-exercise-db/Barbell_Deadlift-0.webp',
    frame1: '/exercise-media/free-exercise-db/Barbell_Deadlift-1.webp',
  },
  {
    id: 'pullup',
    category: 'pull',
    frame0: '/exercise-media/free-exercise-db/Pullups-0.webp',
    frame1: '/exercise-media/free-exercise-db/Pullups-1.webp',
  },
  {
    id: 'row',
    category: 'pull',
    frame0: '/exercise-media/free-exercise-db/Bent_Over_Barbell_Row-0.webp',
    frame1: '/exercise-media/free-exercise-db/Bent_Over_Barbell_Row-1.webp',
  },
  {
    id: 'press',
    category: 'push',
    frame0: '/exercise-media/free-exercise-db/Standing_Military_Press-0.webp',
    frame1: '/exercise-media/free-exercise-db/Standing_Military_Press-1.webp',
  },
]

const pillarKeys = ['p1', 'p2', 'p3'] as const

function readReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function readPageHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden'
}

export function ExerciseShowcase() {
  const { t } = useTranslation('home')
  const { ref: headerRevealRef, revealed: headerRevealed } = useHomeReveal<HTMLDivElement>()
  const { ref: toolbarRevealRef, revealed: toolbarRevealed } = useHomeReveal<HTMLDivElement>()
  const { ref: stageRevealRef, revealed: stageRevealed } = useHomeReveal<HTMLDivElement>()
  const { ref: pillarsRevealRef, revealed: pillarsRevealed } = useHomeReveal<HTMLOListElement>()

  const [category, setCategory] = useState<Category>('all')
  const [activeId, setActiveId] = useState<ExerciseDemo['id']>(demos[0].id)
  const [phase, setPhase] = useState<PosePhase>(0)
  const [paused, setPaused] = useState(false)
  const [stageHovered, setStageHovered] = useState(false)
  const [beatNonce, setBeatNonce] = useState(0)
  const [reducedMotion, setReducedMotion] = useState(readReducedMotion)
  const [pageHidden, setPageHidden] = useState(readPageHidden)

  const remainingMsRef = useRef(BEAT_DURATION_MS)

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onMotionChange = () => setReducedMotion(motionQuery.matches)
    const onVisibilityChange = () => setPageHidden(document.visibilityState === 'hidden')

    motionQuery.addEventListener('change', onMotionChange)
    document.addEventListener('visibilitychange', onVisibilityChange)

    return () => {
      motionQuery.removeEventListener('change', onMotionChange)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [])

  const visibleDemos = category === 'all' ? demos : demos.filter((d) => d.category === category)
  const activeIndex = Math.max(
    0,
    visibleDemos.findIndex((d) => d.id === activeId),
  )
  const activeDemo = visibleDemos[activeIndex] ?? visibleDemos[0]

  const isCadenceActive = stageRevealed && !paused && !reducedMotion
  const canTick = isCadenceActive && !stageHovered && !pageHidden

  useEffect(() => {
    if (!canTick) return

    const startedAt = performance.now()
    const timeoutId = window.setTimeout(() => {
      remainingMsRef.current = BEAT_DURATION_MS
      setPhase((prev) => (prev === 0 ? 1 : 0))
    }, remainingMsRef.current)

    return () => {
      window.clearTimeout(timeoutId)
      const elapsed = performance.now() - startedAt
      remainingMsRef.current = Math.max(80, remainingMsRef.current - elapsed)
    }
  }, [canTick, phase, activeDemo.id, beatNonce])

  const selectExercise = (nextId: ExerciseDemo['id']) => {
    remainingMsRef.current = BEAT_DURATION_MS
    setActiveId(nextId)
    setPhase(0)
    setBeatNonce((n) => n + 1)
  }

  const handleCategoryChange = (value: string) => {
    const nextCategory = value as Category
    setCategory(nextCategory)
    const nextList =
      nextCategory === 'all' ? demos : demos.filter((d) => d.category === nextCategory)
    if (nextList.length > 0 && !nextList.some((d) => d.id === activeId)) {
      selectExercise(nextList[0].id)
    }
  }

  const stepActive = (delta: number) => {
    if (visibleDemos.length <= 1) return
    const nextIdx = (activeIndex + delta + visibleDemos.length) % visibleDemos.length
    selectExercise(visibleDemos[nextIdx].id)
  }

  const selectPose = (nextPhase: PosePhase) => {
    remainingMsRef.current = BEAT_DURATION_MS
    setPhase(nextPhase)
    setPaused(true)
    setBeatNonce((n) => n + 1)
  }

  const togglePhotoPose = () => {
    selectPose(phase === 0 ? 1 : 0)
  }

  const toggleCadencePlayback = () => {
    remainingMsRef.current = BEAT_DURATION_MS
    setBeatNonce((n) => n + 1)
    if (paused) {
      setPhase((prev) => (prev === 0 ? 1 : 0))
      setPaused(false)
    } else {
      setPaused(true)
    }
  }

  const handleStageKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      stepActive(-1)
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      stepActive(1)
    }
  }

  const activeName = t(($) => $.exercises.items[activeDemo.id].name)
  const activeCategory = t(($) => $.exercises.items[activeDemo.id].category)
  const activeMuscle = t(($) => $.exercises.items[activeDemo.id].muscle)
  const activeEquipment = t(($) => $.exercises.items[activeDemo.id].equipment)
  const activeRecordMode = t(($) => $.exercises.items[activeDemo.id].recordMode)
  const activeStartCue = t(($) => $.exercises.items[activeDemo.id].startCue)
  const activePeakCue = t(($) => $.exercises.items[activeDemo.id].peakCue)

  const indexText = String(activeIndex + 1).padStart(2, '0')
  const totalText = String(visibleDemos.length).padStart(2, '0')

  const phaseRows: readonly {
    id: PosePhase
    numeral: string
    label: string
    cue: string
  }[] = [
    {
      id: 0,
      numeral: '01',
      label: t(($) => $.exercises.poseStart),
      cue: activeStartCue,
    },
    {
      id: 1,
      numeral: '02',
      label: t(($) => $.exercises.posePeak),
      cue: activePeakCue,
    },
  ]

  return (
    <section id="exercises" className={styles.section} aria-labelledby="exercises-title">
      <div className={styles.inner}>
        <div
          ref={headerRevealRef}
          className={styles.header}
          data-revealed={headerRevealed ? 'true' : undefined}
        >
          <div className={styles.headerCopy}>
            <span className={styles.eyebrow}>{t(($) => $.exercises.eyebrow)}</span>
            <SplitHeading
              as="h2"
              id="exercises-title"
              className={styles.heading}
              active={headerRevealed}
              baseDelay={70}
              stepMs={30}
              maxSpanMs={450}
              segments={[
                { text: t(($) => $.exercises.titleFirst), breakAfter: true },
                { text: t(($) => $.exercises.titleSecond) },
              ]}
            />
            <p className={styles.description}>{t(($) => $.exercises.description)}</p>
          </div>

          <div className={styles.statsStrip}>
            <div className={styles.statItem}>
              <span className={styles.statValueRow}>
                <span className={styles.statFigure}>
                  <RollingNumber value={876} active={headerRevealed} delay={200} duration={960} />
                </span>
                <span className={styles.statUnit}>{t(($) => $.exercises.countUnit)}</span>
              </span>
              <span className={styles.statLabel}>{t(($) => $.exercises.totalLabel)}</span>
            </div>
            <div className={styles.statItem}>
              <span className={styles.statValueRow}>
                <span className={styles.statFigure}>
                  <RollingNumber value={5} active={headerRevealed} delay={300} duration={840} />
                </span>
                <span className={styles.statUnit}>{t(($) => $.exercises.modesUnit)}</span>
              </span>
              <span className={styles.statLabel}>{t(($) => $.exercises.modesLabel)}</span>
            </div>
          </div>
        </div>

        <div
          ref={toolbarRevealRef}
          className={styles.toolbar}
          data-revealed={toolbarRevealed ? 'true' : undefined}
        >
          <div className={styles.filterControl}>
            <SegmentedControl
              label={t(($) => $.exercises.filterLabel)}
              variant="option"
              value={category}
              onChange={handleCategoryChange}
              options={[
                { value: 'all', label: t(($) => $.exercises.filters.all) },
                { value: 'push', label: t(($) => $.exercises.filters.push) },
                { value: 'pull', label: t(($) => $.exercises.filters.pull) },
                { value: 'legs', label: t(($) => $.exercises.filters.legs) },
              ]}
            />
          </div>
          <span className={styles.previewTag}>{t(($) => $.previewLabel)}</span>
        </div>

        <div
          ref={stageRevealRef}
          className={styles.monolith}
          data-revealed={stageRevealed ? 'true' : undefined}
          role="region"
          aria-label={t(($) => $.exercises.stageAria)}
          tabIndex={0}
          onKeyDown={handleStageKeyDown}
        >
          <span className={styles.srOnly} aria-live="polite">
            {`${activeName} · ${activeMuscle} · ${activeEquipment} · ${
              phase === 0 ? t(($) => $.exercises.poseStart) : t(($) => $.exercises.posePeak)
            }`}
          </span>

          <div className={styles.stageGrid}>
            <div className={styles.mediaCol}>
              <button
                type="button"
                className={styles.photoFrame}
                aria-label={t(($) => $.exercises.togglePoseAria, { name: activeName })}
                aria-pressed={phase === 1}
                onClick={togglePhotoPose}
                onPointerEnter={(event) => {
                  if (event.pointerType !== 'touch') setStageHovered(true)
                }}
                onPointerLeave={(event) => {
                  if (event.pointerType !== 'touch') setStageHovered(false)
                }}
              >
                <img
                  className={styles.photoStart}
                  src={activeDemo.frame0}
                  alt={`${activeName} · ${t(($) => $.exercises.poseStart)}`}
                  decoding="async"
                />
                <img
                  className={styles.photoPeak}
                  data-active={phase === 1 ? 'true' : undefined}
                  src={activeDemo.frame1}
                  alt={`${activeName} · ${t(($) => $.exercises.posePeak)}`}
                  decoding="async"
                />
              </button>

              <div className={styles.beatBar}>
                <div className={styles.beatPhases}>
                  {phaseRows.map((row) => {
                    const isActive = phase === row.id
                    const fillState = !isActive ? 'idle' : isCadenceActive ? 'sweeping' : 'solid'
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className={styles.beatPhaseBtn}
                        aria-pressed={isActive}
                        onClick={() => selectPose(row.id)}
                      >
                        <span className={styles.beatLabelRow}>
                          <span className={styles.beatNum}>{row.numeral}</span>
                          <span className={styles.beatText}>{row.label}</span>
                        </span>
                        <span className={styles.beatTrack} aria-hidden="true">
                          <span
                            key={
                              fillState === 'sweeping'
                                ? `${activeDemo.id}-${row.id}-${beatNonce}`
                                : `static-${row.id}`
                            }
                            className={styles.beatFill}
                            data-state={fillState}
                            data-paused={
                              fillState === 'sweeping' && (stageHovered || pageHidden)
                                ? 'true'
                                : undefined
                            }
                          />
                        </span>
                      </button>
                    )
                  })}
                </div>

                <Button
                  shape="circle"
                  size="sm"
                  variant="secondary"
                  className={styles.transportBtn}
                  aria-label={
                    paused ? t(($) => $.exercises.playCadence) : t(($) => $.exercises.pauseCadence)
                  }
                  aria-pressed={paused}
                  onClick={toggleCadencePlayback}
                >
                  {paused ? <PlayIcon /> : <PauseIcon />}
                </Button>
              </div>
            </div>

            <div key={activeDemo.id} className={styles.detailCol}>
              <div className={styles.detailTop}>
                <div className={styles.counterGroup}>
                  <span className={styles.counterIndex}>
                    <RollingNumber
                      value={indexText}
                      active={stageRevealed}
                      delay={80}
                      duration={620}
                      spin={false}
                    />
                  </span>
                  <span className={styles.counterTotal}>/ {totalText}</span>
                </div>

                <div className={styles.navControls}>
                  <Button
                    shape="circle"
                    size="sm"
                    variant="secondary"
                    disabled={visibleDemos.length <= 1}
                    aria-label={t(($) => $.exercises.prevExercise)}
                    onClick={() => stepActive(-1)}
                  >
                    <ArrowIcon direction="left" />
                  </Button>
                  <Button
                    shape="circle"
                    size="sm"
                    variant="secondary"
                    disabled={visibleDemos.length <= 1}
                    aria-label={t(($) => $.exercises.nextExercise)}
                    onClick={() => stepActive(1)}
                  >
                    <ArrowIcon direction="right" />
                  </Button>
                </div>
              </div>

              <div className={styles.tagRow}>
                <span className={styles.categoryTag}>{activeCategory}</span>
                <span className={styles.recordTag}>{activeRecordMode}</span>
              </div>

              <h3 className={styles.exerciseName}>{activeName}</h3>

              <dl className={styles.specGrid}>
                <div className={styles.specCell}>
                  <dt className={styles.specLabel}>{t(($) => $.exercises.muscleLabel)}</dt>
                  <dd className={styles.specMuscle}>{activeMuscle}</dd>
                </div>
                <div className={styles.specCell}>
                  <dt className={styles.specLabel}>{t(($) => $.exercises.equipmentLabel)}</dt>
                  <dd className={styles.specEquipment}>{activeEquipment}</dd>
                </div>
              </dl>

              <div className={styles.cueSection}>
                <span className={styles.cueHeading}>{t(($) => $.exercises.cuesLabel)}</span>
                <div className={styles.cueList}>
                  {phaseRows.map((row) => {
                    const isActive = phase === row.id
                    return (
                      <button
                        key={row.id}
                        type="button"
                        className={styles.cueRow}
                        data-active={isActive ? 'true' : undefined}
                        aria-pressed={isActive}
                        onClick={() => selectPose(row.id)}
                      >
                        <span className={styles.cueNum}>{row.numeral}</span>
                        <span className={styles.cueBody}>
                          <span className={styles.cuePoseLabel}>{row.label}</span>
                          <span className={styles.cueText}>{row.cue}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>

          <div
            className={styles.roster}
            data-count={visibleDemos.length}
            role="group"
            aria-label={t(($) => $.exercises.rosterLabel)}
          >
            {visibleDemos.map((demo) => {
              const isActive = demo.id === activeDemo.id
              const itemName = t(($) => $.exercises.items[demo.id].name)
              const itemMuscle = t(($) => $.exercises.items[demo.id].muscle)
              return (
                <button
                  key={demo.id}
                  type="button"
                  className={styles.rosterItem}
                  aria-pressed={isActive}
                  onClick={() => selectExercise(demo.id)}
                >
                  <span className={styles.rosterThumb} aria-hidden="true">
                    <img src={demo.frame0} alt="" loading="lazy" decoding="async" />
                    <img
                      className={styles.rosterThumbPeak}
                      src={demo.frame1}
                      alt=""
                      loading="lazy"
                      decoding="async"
                    />
                  </span>
                  <span className={styles.rosterText}>
                    <span className={styles.rosterName}>{itemName}</span>
                    <span className={styles.rosterMuscle}>{itemMuscle}</span>
                  </span>
                  <span className={styles.rosterRunner} aria-hidden="true" />
                </button>
              )
            })}
          </div>
        </div>

        <ol
          ref={pillarsRevealRef}
          className={styles.pillars}
          data-revealed={pillarsRevealed ? 'true' : undefined}
        >
          {pillarKeys.map((key, idx) => (
            <li key={key}>
              <span className={styles.pillarNum} aria-hidden="true">
                {String(idx + 1).padStart(2, '0')}
              </span>
              <h3>{t(($) => $.exercises.pillars[key].title)}</h3>
              <p>{t(($) => $.exercises.pillars[key].desc)}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  )
}

function PlayIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <path d="M5 3.5l7.5 4.5L5 12.5V3.5z" fill="currentColor" />
    </svg>
  )
}

function PauseIcon() {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
      <rect x="4" y="3.5" width="2.75" height="9" rx="1" fill="currentColor" />
      <rect x="9.25" y="3.5" width="2.75" height="9" rx="1" fill="currentColor" />
    </svg>
  )
}
