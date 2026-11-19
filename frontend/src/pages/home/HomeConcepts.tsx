import { useTranslation } from 'react-i18next'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { usePreferences } from '@/shared/lib/preferences'
import styles from './HomeConcepts.module.css'

function ConceptLabel() {
  const { t } = useTranslation('home')
  return <figcaption className={styles.caption}>{t(($) => $.conceptCaption)}</figcaption>
}

function ProductMark() {
  const { theme } = usePreferences()
  return (
    <span className={styles.productMark}>
      <img
        src={`/brand/ji-logo-${theme}.svg?v=6`}
        width="28"
        height="28"
        alt=""
        draggable={false}
      />
      <span lang="zh-CN">迹 Ji</span>
    </span>
  )
}

function ExerciseRows() {
  const { t } = useTranslation('home')
  return (
    <div className={styles.sets}>
      <div className={styles.setHeading}>
        <span>{t(($) => $.sets)}</span>
        <span>{t(($) => $.weight)}</span>
        <span>{t(($) => $.reps)}</span>
        <span>{t(($) => $.record)}</span>
      </div>
      {['01', '02', '03'].map((set) => (
        <div className={styles.setRow} key={set}>
          <span>{set}</span>
          <strong>
            <span className={styles.figure}>40</span> <small>kg</small>
          </strong>
          <strong>
            <span className={styles.figure}>10</span> <small>{t(($) => $.repUnit)}</small>
          </strong>
          <span className={styles.check} role="img" aria-label={t(($) => $.recorded)}>
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="m3.5 8.5 3 3 6-6" />
            </svg>
          </span>
        </div>
      ))}
    </div>
  )
}

export function OverviewConcept() {
  const { t } = useTranslation('home')
  return (
    <figure className={styles.overview} aria-label={t(($) => $.overviewLabel)}>
      <ConceptLabel />
      <div className={styles.appWindow}>
        <div className={styles.appBar}>
          <ProductMark />
          <span>{t(($) => $.conceptTagline)}</span>
          <span className={styles.sample}>{t(($) => $.conceptBadge)}</span>
        </div>
        <div className={styles.appLayout}>
          <aside className={styles.sidebar} aria-label={t(($) => $.sidebarLabel)}>
            <p className={styles.activeItem}>
              {t(($) => $.overview)}
              <span className={styles.activeArrow} aria-hidden="true">
                <ArrowIcon direction="up-right" />
              </span>
            </p>
            <p>{t(($) => $.myPlans)}</p>
            <p>{t(($) => $.trainingHistory)}</p>
            <div className={styles.sidebarNote}>
              {t(($) => $.everySet)}
              <br />
              {t(($) => $.counts)}
            </div>
          </aside>
          <div className={styles.overviewBody}>
            <div className={styles.overviewTitle}>
              <div>
                <p className={styles.eyebrow}>{t(($) => $.thisWeek)}</p>
                <h2>{t(($) => $.ownPace)}</h2>
              </div>
              <span className={styles.weekRange}>10.19 — 10.25</span>
            </div>
            <div className={styles.week} aria-label={t(($) => $.weekLabel)}>
              {[
                t(($) => $.days.mon),
                t(($) => $.days.tue),
                t(($) => $.days.wed),
                t(($) => $.days.thu),
                t(($) => $.days.fri),
                t(($) => $.days.sat),
                t(($) => $.days.sun),
              ].map((day, index) => (
                <div key={day} className={index === 2 ? styles.selectedDay : undefined}>
                  <span>{day}</span>
                  <strong className={styles.figure}>{19 + index}</strong>
                  <span>{[0, 2, 4].includes(index) ? t(($) => $.train) : t(($) => $.rest)}</span>
                </div>
              ))}
            </div>
            <div className={styles.overviewBottom}>
              <div className={styles.today}>
                <p className={styles.eyebrow}>{t(($) => $.wednesdayStrength)}</p>
                <h3>{t(($) => $.focus)}</h3>
                <p>{t(($) => $.squat)}</p>
                <ExerciseRows />
              </div>
              <div className={styles.nextSession}>
                <span>{t(($) => $.nextWorkout)}</span>
                <strong>
                  {t(($) => $.friday)}
                  <br />
                  {t(($) => $.strength)}
                </strong>
                <p>
                  {t(($) => $.continuePlan)}
                  <br />
                  {t(($) => $.restWhenNeeded)}
                </p>
                <span className={styles.sessionArrow} aria-hidden="true">
                  <ArrowIcon direction="up-right" />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </figure>
  )
}

export function TrainingConcept() {
  const { t } = useTranslation('home')
  return (
    <figure className={styles.training} aria-label={t(($) => $.loggingLabel)}>
      <ConceptLabel />
      <div className={styles.workout}>
        <div className={styles.workoutTop}>
          <ProductMark />
          <span>{t(($) => $.wednesdayStrength)}</span>
        </div>
        <p className={styles.eyebrow}>{t(($) => $.workoutLog)}</p>
        <h3>{t(($) => $.squat)}</h3>
        <p className={styles.exerciseNote}>{t(($) => $.exerciseNote)}</p>
        <ExerciseRows />
        <div className={styles.workoutFoot}>
          <span>{t(($) => $.workoutNotes)}</span>
          <p>{t(($) => $.workoutNote)}</p>
          <span className={styles.check}>{t(($) => $.loggedSets)}</span>
        </div>
      </div>
    </figure>
  )
}

export function HistoryConcept() {
  const { t } = useTranslation('home')
  return (
    <figure className={styles.miniConcept} aria-label={t(($) => $.historyLabel)}>
      <ConceptLabel />
      <div className={styles.history}>
        <div className={styles.miniHeading}>
          <span>{t(($) => $.trainingHistory)}</span>
          <span>{t(($) => $.october)}</span>
        </div>
        {[
          ['21', t(($) => $.wednesday), t(($) => $.strength), t(($) => $.rowExercises)],
          ['19', t(($) => $.monday), t(($) => $.strength), t(($) => $.benchExercises)],
          ['16', t(($) => $.friday), t(($) => $.strength), t(($) => $.rowExercises)],
        ].map(([date, day, title, description]) => (
          <div className={styles.historyRow} key={date}>
            <div className={styles.historyDate}>
              <strong className={styles.figure}>{date}</strong>
              <span>{day}</span>
            </div>
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <span className={styles.rowArrow} aria-hidden="true">
              <ArrowIcon direction="up-right" />
            </span>
          </div>
        ))}
        <p className={styles.historyNote}>{t(($) => $.historyNote)}</p>
      </div>
    </figure>
  )
}

export function NutritionConcept() {
  const { t } = useTranslation('home')
  return (
    <figure className={styles.miniConcept} aria-label={t(($) => $.nutritionLabel)}>
      <ConceptLabel />
      <div className={styles.nutrition}>
        <div className={styles.miniHeading}>
          <span>{t(($) => $.dailyMeals)}</span>
          <span>{t(($) => $.wednesday)}</span>
        </div>
        {[
          [
            t(($) => $.breakfastMark),
            t(($) => $.breakfast),
            t(($) => $.breakfastFood),
            t(($) => $.breakfastNote),
          ],
          [t(($) => $.lunchMark), t(($) => $.lunch), t(($) => $.lunchFood), t(($) => $.lunchNote)],
          [
            t(($) => $.dinnerMark),
            t(($) => $.dinner),
            t(($) => $.dinnerFood),
            t(($) => $.dinnerNote),
          ],
        ].map(([mark, title, description, note]) => (
          <div className={styles.meal} key={title}>
            <span className={styles.mealMark}>{mark}</span>
            <div>
              <h3>{title}</h3>
              <p>{description}</p>
            </div>
            <span className={styles.mealNote}>{note}</span>
          </div>
        ))}
        <p className={styles.historyNote}>{t(($) => $.nutritionNote)}</p>
      </div>
    </figure>
  )
}
