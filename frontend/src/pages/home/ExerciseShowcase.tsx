import { type KeyboardEvent, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button } from '@/shared/ui/Button'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { ExerciseStageCanvas } from './ExerciseStageCanvas'
import styles from './ExerciseShowcase.module.css'
import { RollingNumber, SplitHeading } from './HomeMotion'
import { useHomeReveal } from './useHomeReveal'

type Category = 'all' | 'push' | 'pull' | 'legs'

type ExerciseDemo = {
  id: 'squat' | 'bench' | 'deadlift' | 'pullup' | 'row' | 'press'
  category: Exclude<Category, 'all'>
  frame0: string
  frame1: string
}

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

export function ExerciseShowcase() {
  const { t } = useTranslation('home')
  const { ref: headerRevealRef, revealed: headerRevealed } = useHomeReveal<HTMLDivElement>()
  const { ref: toolbarRevealRef, revealed: toolbarRevealed } = useHomeReveal<HTMLDivElement>()
  const { ref: stageRevealRef, revealed: stageRevealed } = useHomeReveal<HTMLDivElement>()
  const [category, setCategory] = useState<Category>('all')
  const [activeId, setActiveId] = useState<ExerciseDemo['id']>(demos[0].id)
  const [poses, setPoses] = useState<Record<string, 0 | 1>>({})
  const [webglReady, setWebglReady] = useState(false)

  const visibleDemos = category === 'all' ? demos : demos.filter((d) => d.category === category)
  const visibleIds = visibleDemos.map((d) => d.id)
  const activeIndex = Math.max(
    0,
    visibleDemos.findIndex((d) => d.id === activeId),
  )
  const activeDemo = visibleDemos[activeIndex] ?? visibleDemos[0]
  const activePose = poses[activeDemo.id] ?? 0
  const activeName = t(($) => $.exercises.items[activeDemo.id].name)
  const activeMuscle = t(($) => $.exercises.items[activeDemo.id].muscle)
  const activeType = t(($) => $.exercises.items[activeDemo.id].recordType)

  const handleCategoryChange = (value: string) => {
    const nextCategory = value as Category
    setCategory(nextCategory)
    const nextList =
      nextCategory === 'all' ? demos : demos.filter((d) => d.category === nextCategory)
    if (nextList.length > 0 && !nextList.some((d) => d.id === activeId)) {
      setActiveId(nextList[0].id)
    }
  }

  const togglePose = (id: string) => {
    setPoses((prev) => ({ ...prev, [id]: prev[id] === 1 ? 0 : 1 }))
  }

  const stepActive = (delta: number) => {
    if (visibleDemos.length <= 1) return
    const nextIdx = (activeIndex + delta + visibleDemos.length) % visibleDemos.length
    setActiveId(visibleDemos[nextIdx].id)
  }

  const handleStageKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault()
      stepActive(-1)
      return
    }
    if (event.key === 'ArrowRight') {
      event.preventDefault()
      stepActive(1)
      return
    }
    if (event.target === event.currentTarget && (event.key === 'Enter' || event.key === ' ')) {
      event.preventDefault()
      togglePose(activeDemo.id)
    }
  }

  return (
    <section id="exercises" className={styles.section} aria-labelledby="exercises-title">
      <div className={styles.inner}>
        <div
          ref={headerRevealRef}
          className={styles.header}
          data-revealed={headerRevealed ? 'true' : undefined}
        >
          <div className={styles.headerCopy}>
            <span className={styles.eyebrow}>
              <span className={styles.eyebrowDot} aria-hidden="true" />
              {t(($) => $.exercises.eyebrow)}
            </span>
            <SplitHeading
              as="h2"
              id="exercises-title"
              className={styles.heading}
              active={headerRevealed}
              baseDelay={70}
              stepMs={30}
              maxSpanMs={450}
              segments={[{ text: t(($) => $.exercises.title) }]}
            />
            <p className={styles.description}>{t(($) => $.exercises.description)}</p>
          </div>
          <div className={styles.statsStrip}>
            <div className={styles.statItem}>
              <span>
                <span className={styles.statFigure}>
                  <RollingNumber value={876} active={headerRevealed} delay={220} duration={960} />
                </span>
                <span className={styles.statUnit}>{t(($) => $.exercises.countUnit)}</span>
              </span>
              <span className={styles.statLabel}>{t(($) => $.exercises.totalLabel)}</span>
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
          <div className={styles.recordPills}>
            <span className={styles.recordPill}>{t(($) => $.exercises.recordTag)}</span>
          </div>
        </div>

        <div
          ref={stageRevealRef}
          className={styles.stageGroup}
          data-revealed={stageRevealed ? 'true' : undefined}
        >
          <div
            className={styles.stageShell}
            role="region"
            aria-roledescription="carousel"
            aria-label={t(($) => $.exercises.stageAria)}
            tabIndex={0}
            onKeyDown={handleStageKeyDown}
          >
            <ExerciseStageCanvas
              items={demos}
              visibleIds={visibleIds}
              activeId={activeDemo.id}
              poses={poses}
              revealed={stageRevealed}
              onSelect={(id) => setActiveId(id as ExerciseDemo['id'])}
              onTogglePose={togglePose}
              onReady={() => setWebglReady(true)}
            />

            <div
              className={styles.stageFallback}
              data-webgl-ready={webglReady ? 'true' : undefined}
              aria-hidden={webglReady || undefined}
            >
              <div className={styles.fallbackCard}>
                <img
                  className={styles.fallbackImg}
                  data-active={activePose === 0}
                  src={activeDemo.frame0}
                  alt={`${activeName} · ${t(($) => $.exercises.poseStart)}`}
                  loading="lazy"
                  decoding="async"
                />
                <img
                  className={styles.fallbackImg}
                  data-active={activePose === 1}
                  src={activeDemo.frame1}
                  alt={`${activeName} · ${t(($) => $.exercises.posePeak)}`}
                  loading="lazy"
                  decoding="async"
                />
              </div>
            </div>

            <div className={styles.stageHud} aria-hidden="true">
              <span className={styles.stageBadge} data-pose={activePose}>
                <span className={styles.stageBadgeDot} />
                {activePose === 0
                  ? t(($) => $.exercises.poseStart)
                  : t(($) => $.exercises.posePeak)}
              </span>
              <span className={styles.stageHint}>{t(($) => $.exercises.stageHint)}</span>
            </div>

            <div className={styles.stageNav}>
              <Button
                shape="circle"
                variant="secondary"
                className={styles.navBtn}
                disabled={visibleDemos.length <= 1}
                aria-label={t(($) => $.exercises.prevExercise)}
                onClick={() => stepActive(-1)}
              >
                <ArrowIcon direction="left" />
              </Button>
              <Button
                shape="circle"
                variant="secondary"
                className={styles.navBtn}
                disabled={visibleDemos.length <= 1}
                aria-label={t(($) => $.exercises.nextExercise)}
                onClick={() => stepActive(1)}
              >
                <ArrowIcon direction="right" />
              </Button>
            </div>
          </div>

          <div className={styles.telemetryDock}>
            <div key={activeDemo.id} className={styles.dockMain}>
              <div className={styles.dockCounter}>
                <span className={styles.dockFigure}>
                  <RollingNumber
                    value={String(activeIndex + 1).padStart(2, '0')}
                    active={stageRevealed}
                    delay={60}
                    duration={620}
                    spin={false}
                  />
                </span>
                <span className={styles.dockTotal}>
                  / {String(visibleDemos.length).padStart(2, '0')}
                </span>
              </div>

              <div className={styles.dockIdentity}>
                <h3 className={styles.dockTitle}>{activeName}</h3>
                <div className={styles.dockSpecs}>
                  <span>{activeMuscle}</span>
                  <span>{activeType}</span>
                </div>
              </div>
            </div>

            <div className={styles.dockActions}>
              <Button
                variant={activePose === 1 ? 'accent' : 'primary'}
                width="compact"
                aria-pressed={activePose === 1}
                onClick={() => togglePose(activeDemo.id)}
              >
                {activePose === 0
                  ? t(($) => $.exercises.switchToPeak)
                  : t(($) => $.exercises.switchToStart)}
              </Button>
            </div>
          </div>

          <div
            className={styles.laneStrip}
            role="group"
            aria-label={t(($) => $.exercises.deckLabel)}
          >
            {visibleDemos.map((item, idx) => {
              const selected = item.id === activeDemo.id
              return (
                <button
                  key={item.id}
                  type="button"
                  className={styles.laneItem}
                  aria-pressed={selected}
                  onClick={() => setActiveId(item.id)}
                >
                  <span className={styles.laneIndex}>{String(idx + 1).padStart(2, '0')}</span>
                  <span className={styles.laneName}>
                    {t(($) => $.exercises.items[item.id].name)}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
