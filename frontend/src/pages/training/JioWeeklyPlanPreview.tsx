import { useTranslation } from 'react-i18next'
import {
  dayOfWeekKey,
  type WeeklyPlanPreview,
  type WeeklyScheduleView,
} from '@/shared/training/weeklySchedule'
import { ValuesText } from './ValuesFields'
import styles from './JioWeeklyPlanPreview.module.css'

const EMPTY_VALUES = { reps: null, weight: null, durationSeconds: null, distanceMeters: null }

export function JioWeeklyPlanPreview({
  value,
  compact = false,
}: {
  value: WeeklyPlanPreview
  compact?: boolean
}) {
  const { t } = useTranslation('jio')
  const { t: training } = useTranslation('training')
  return (
    <section className={styles.preview}>
      <header className={styles.header}>
        <h4>{value.name}</h4>
        {value.notes && <p className={styles.notes}>{value.notes}</p>}
      </header>

      <div className={styles.stats}>
        <span className={styles.statChip}>
          {t(($) => $.weeklyPreview.trainingDays, { count: value.plannedTrainingDays })}
        </span>
        <span className={styles.statChip}>
          {t(($) => $.weeklyPreview.restDays, { count: value.restDays })}
        </span>
        {value.newPlanCount > 0 && (
          <span className={styles.statChip}>
            {t(($) => $.weeklyPreview.newPlans, { count: value.newPlanCount })}
          </span>
        )}
        {value.reusedPlanCount > 0 && (
          <span className={styles.statChip}>
            {t(($) => $.weeklyPreview.reusedPlans, { count: value.reusedPlanCount })}
          </span>
        )}
      </div>

      <ol className={styles.days}>
        {value.days.map((day) => {
          const dayName = training(($) => $.weekly.days[dayOfWeekKey(day.dayOfWeek)])
          const isRest = day.dayType === 'REST'
          return (
            <li key={day.dayOfWeek} className={styles.dayRow}>
              <span className={styles.dayName}>{dayName}</span>
              <span className={styles.dayInfo} data-rest={isRest || undefined}>
                {isRest
                  ? day.label || training(($) => $.weekly.restDay)
                  : day.planName || day.label}
                {day.source === 'NEW' && (
                  <span className={styles.sourceTag}>{t(($) => $.weeklyPreview.sourceNew)}</span>
                )}
                {day.source === 'EXISTING' && (
                  <span className={styles.sourceTag}>
                    {t(($) => $.weeklyPreview.sourceExisting)}
                  </span>
                )}
              </span>
              <span className={styles.dayMeta}>
                {isRest
                  ? training(($) => $.weekly.restShort)
                  : t(($) => $.weeklyPreview.dayMeta, {
                      exercises: day.exerciseCount,
                      sets: day.totalSets,
                    })}
              </span>
            </li>
          )
        })}
      </ol>

      {value.newPlans.length > 0 && (
        <details className={styles.details}>
          <summary>
            {t(($) => $.weeklyPreview.inspectTemplates, { count: value.newPlans.length })}
          </summary>
          <div className={styles.templateList}>
            {value.newPlans.map((template) => (
              <article key={template.key} className={styles.templateCard}>
                <h5>{template.name}</h5>
                {template.notes && <p className={styles.notes}>{template.notes}</p>}
                <ol className={styles.exerciseList}>
                  {template.exercises.map((item, idx) => (
                    <li key={`${item.exerciseId}-${idx}`} className={styles.exerciseItem}>
                      <span className={styles.exerciseName}>
                        {item.name} · {t(($) => $.sets, { count: item.sets.length })}
                      </span>
                      {!compact &&
                        item.sets.map((set, setIdx) => (
                          <p key={setIdx} className={styles.setRow}>
                            <ValuesText type={item.recordType} value={set.values ?? EMPTY_VALUES} />{' '}
                            · {t(($) => $.rest, { seconds: set.restSeconds ?? item.restSeconds })}
                          </p>
                        ))}
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </div>
        </details>
      )}

      {value.weeklyMuscleSets.length > 0 && (
        <details className={styles.details}>
          <summary>{t(($) => $.weeklyPreview.weeklyMuscles)}</summary>
          <div className={styles.muscleList}>
            {value.weeklyMuscleSets.map((item) => (
              <span key={item.muscle} className={styles.statChip}>
                {training(($) => $.muscles[item.muscle])} ·{' '}
                {t(($) => $.weeklyPreview.muscleSetsCount, {
                  primary: item.primarySets,
                  secondary: item.secondarySets,
                })}
              </span>
            ))}
          </div>
        </details>
      )}
    </section>
  )
}

export function JioWeeklyScheduleSnapshot({ value }: { value: WeeklyScheduleView }) {
  const { t: training } = useTranslation('training')
  return (
    <section className={styles.preview}>
      <header className={styles.header}>
        <h4>{value.name}</h4>
        {value.notes && <p className={styles.notes}>{value.notes}</p>}
      </header>
      <ol className={styles.days}>
        {value.days.map((day) => {
          const dayName = training(($) => $.weekly.days[dayOfWeekKey(day.dayOfWeek)])
          const isRest = day.dayType === 'REST'
          return (
            <li key={day.dayOfWeek} className={styles.dayRow}>
              <span className={styles.dayName}>{dayName}</span>
              <span className={styles.dayInfo} data-rest={isRest || undefined}>
                {isRest
                  ? day.label || training(($) => $.weekly.restDay)
                  : day.planMissing
                    ? training(($) => $.weekly.planMissingTitle)
                    : day.planName || day.label}
              </span>
              <span className={styles.dayMeta}>
                {isRest
                  ? training(($) => $.weekly.restShort)
                  : day.planExerciseCount != null
                    ? training(($) => $.planExerciseCount, { count: day.planExerciseCount })
                    : ''}
              </span>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
