import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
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
  const headerReveal = useHomeReveal<HTMLDivElement>()
  const toolbarReveal = useHomeReveal<HTMLDivElement>()
  const gridReveal = useHomeReveal<HTMLDivElement>()
  const [category, setCategory] = useState<Category>('all')
  const [poses, setPoses] = useState<Record<string, 0 | 1>>({})

  const visibleDemos = category === 'all' ? demos : demos.filter((d) => d.category === category)

  const togglePose = (id: string) => {
    setPoses((prev) => ({ ...prev, [id]: prev[id] === 1 ? 0 : 1 }))
  }

  return (
    <section id="exercises" className={styles.section} aria-labelledby="exercises-title">
      <div className={styles.inner}>
        <div
          ref={headerReveal.ref}
          className={styles.header}
          data-revealed={headerReveal.revealed ? 'true' : undefined}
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
              active={headerReveal.revealed}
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
                  <RollingNumber
                    value={876}
                    active={headerReveal.revealed}
                    delay={220}
                    duration={960}
                  />
                </span>
                <span className={styles.statUnit}>{t(($) => $.exercises.countUnit)}</span>
              </span>
              <span className={styles.statLabel}>{t(($) => $.exercises.totalLabel)}</span>
            </div>
          </div>
        </div>

        <div
          ref={toolbarReveal.ref}
          className={styles.toolbar}
          data-revealed={toolbarReveal.revealed ? 'true' : undefined}
        >
          <div className={styles.filterControl}>
            <SegmentedControl
              label={t(($) => $.exercises.filterLabel)}
              variant="option"
              value={category}
              onChange={(value) => setCategory(value as Category)}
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
          ref={gridReveal.ref}
          className={styles.grid}
          data-revealed={gridReveal.revealed ? 'true' : undefined}
        >
          {visibleDemos.map((item) => {
            const pose = poses[item.id] ?? 0
            const name = t(($) => $.exercises.items[item.id].name)
            const muscle = t(($) => $.exercises.items[item.id].muscle)
            const type = t(($) => $.exercises.items[item.id].recordType)
            return (
              <article key={`${category}-${item.id}`} className={styles.card}>
                <div className={styles.mediaStage} data-pose={pose}>
                  <img
                    className={styles.frameImg}
                    data-active={pose === 0}
                    src={item.frame0}
                    alt={`${name} · ${t(($) => $.exercises.poseStart)}`}
                    loading="lazy"
                    decoding="async"
                  />
                  <img
                    className={styles.frameImg}
                    data-active={pose === 1}
                    src={item.frame1}
                    alt={`${name} · ${t(($) => $.exercises.posePeak)}`}
                    loading="lazy"
                    decoding="async"
                  />
                  <span className={styles.phaseBadge}>
                    {pose === 0 ? t(($) => $.exercises.poseStart) : t(($) => $.exercises.posePeak)}
                  </span>
                  <button
                    type="button"
                    className={styles.poseButton}
                    aria-pressed={pose === 1}
                    onClick={() => togglePose(item.id)}
                  >
                    {pose === 0
                      ? t(($) => $.exercises.switchToPeak)
                      : t(($) => $.exercises.switchToStart)}
                  </button>
                  <span className={styles.phaseLine} aria-hidden="true" />
                </div>
                <div className={styles.cardBody}>
                  <div className={styles.cardHead}>
                    <h3 className={styles.cardTitle}>{name}</h3>
                  </div>
                  <div className={styles.specRow}>
                    <span>{muscle}</span>
                    <span>{type}</span>
                  </div>
                </div>
              </article>
            )
          })}
        </div>
      </div>
    </section>
  )
}
