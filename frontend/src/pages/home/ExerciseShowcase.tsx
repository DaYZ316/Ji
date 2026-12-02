import { type KeyboardEvent, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button } from '@/shared/ui/Button'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { ExerciseStageCanvas, type ExerciseStageItem } from './ExerciseStageCanvas'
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
  const [webglReady, setWebglReady] = useState(false)

  const stageItems: readonly ExerciseStageItem[] = useMemo(
    () =>
      demos.map((demo) => ({
        id: demo.id,
        name: t(($) => $.exercises.items[demo.id].name),
        category: t(($) => $.exercises.items[demo.id].category),
        muscle: t(($) => $.exercises.items[demo.id].muscle),
        equipment: t(($) => $.exercises.items[demo.id].equipment),
        frame0: demo.frame0,
        frame1: demo.frame1,
      })),
    [t],
  )

  const visibleDemos = category === 'all' ? demos : demos.filter((d) => d.category === category)
  const visibleIds = visibleDemos.map((d) => d.id)
  const activeIndex = Math.max(
    0,
    visibleDemos.findIndex((d) => d.id === activeId),
  )
  const activeDemo = visibleDemos[activeIndex] ?? visibleDemos[0]
  const activeItem = stageItems.find((item) => item.id === activeDemo.id) ?? stageItems[0]

  const handleCategoryChange = (value: string) => {
    const nextCategory = value as Category
    setCategory(nextCategory)
    const nextList =
      nextCategory === 'all' ? demos : demos.filter((d) => d.category === nextCategory)
    if (nextList.length > 0 && !nextList.some((d) => d.id === activeId)) {
      setActiveId(nextList[0].id)
    }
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
    } else if (event.key === 'ArrowRight') {
      event.preventDefault()
      stepActive(1)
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
          className={styles.stageShell}
          data-revealed={stageRevealed ? 'true' : undefined}
          role="region"
          aria-roledescription="carousel"
          aria-label={t(($) => $.exercises.stageAria)}
          tabIndex={0}
          onKeyDown={handleStageKeyDown}
        >
          <span className={styles.srOnly} aria-live="polite">
            {`${activeItem.name} · ${activeItem.muscle} · ${activeItem.equipment}`}
          </span>

          <ExerciseStageCanvas
            items={stageItems}
            visibleIds={visibleIds}
            activeId={activeDemo.id}
            revealed={stageRevealed}
            onSelect={(id) => setActiveId(id as ExerciseDemo['id'])}
            onReady={() => setWebglReady(true)}
          />

          <div
            className={styles.stageFallback}
            data-webgl-ready={webglReady ? 'true' : undefined}
            aria-hidden={webglReady || undefined}
          >
            <article className={styles.fallbackCard}>
              <div className={styles.fallbackStage}>
                <span className={styles.fallbackPhoto}>
                  <img
                    src={activeDemo.frame0}
                    alt={`${activeItem.name} · ${t(($) => $.exercises.poseStart)}`}
                    loading="lazy"
                    decoding="async"
                  />
                  <img
                    className={styles.fallbackFrameEnd}
                    src={activeDemo.frame1}
                    alt={`${activeItem.name} · ${t(($) => $.exercises.posePeak)}`}
                    loading="lazy"
                    decoding="async"
                  />
                </span>
                <span className={styles.fallbackCategory}>{activeItem.category}</span>
                <span className={styles.fallbackRail} aria-hidden="true">
                  <span />
                  <span />
                </span>
              </div>
              <div className={styles.fallbackBody}>
                <strong className={styles.fallbackName}>{activeItem.name}</strong>
                <span className={styles.fallbackMeta}>
                  <span className={styles.fallbackMuscle}>{activeItem.muscle}</span>
                  <span className={styles.fallbackEquipment}>{activeItem.equipment}</span>
                </span>
              </div>
            </article>
          </div>

          <div className={styles.stageHud} aria-hidden="true">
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
      </div>
    </section>
  )
}
