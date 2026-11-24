import { useTranslation } from 'react-i18next'
import type { Plan, Session } from './api'
import { ValuesText } from './ValuesFields'
import type { WeeklyPlanPreview } from '@/shared/training/weeklySchedule'
import type { AdvisedPlan } from './jioApi'
import { type AdjustmentPreview, isAdjustmentPreview, type LegacyPlan } from './jioApi'
import { JioAdvice, type TrainingAdvice } from './JioAdvice'
import { JioWeeklyPlanPreview } from './JioWeeklyPlanPreview'
import styles from './Jio.module.css'

type AdvisedWeeklyPlan = { weeklyPlan: WeeklyPlanPreview; advice?: TrainingAdvice }

export function JioArtifact({
  value,
  compact = false,
}: {
  value: Plan | AdjustmentPreview | LegacyPlan | AdvisedPlan | AdvisedWeeklyPlan
  compact?: boolean
}) {
  const { t } = useTranslation('jio')
  if ('weeklyPlan' in value)
    return (
      <section className={styles.artifact}>
        <JioWeeklyPlanPreview value={value.weeklyPlan} compact={compact} />
        <JioAdvice advice={value.advice} />
      </section>
    )
  if ('plan' in value)
    return (
      <section>
        <JioArtifact value={value.plan} compact={compact} />
        <JioAdvice advice={value.advice} />
      </section>
    )
  if ('legacy' in value)
    return (
      <section className={styles.artifact}>
        <h3>{value.draft.name}</h3>
        <p className={styles.muted}>{t(($) => $.legacySnapshot)}</p>
        <ol className={styles.exerciseList}>
          {value.draft.exercises.map((item, i) => (
            <li key={i}>
              <strong>{item.exerciseId}</strong>
              {item.sets.map((set, j) => (
                <p key={j}>
                  <ValuesText type={item.recordType} value={set.values} /> ·{' '}
                  {t(($) => $.rest, { seconds: set.restSeconds ?? item.restSeconds })}
                </p>
              ))}
            </li>
          ))}
        </ol>
      </section>
    )
  if (isAdjustmentPreview(value))
    return (
      <div className={compact ? styles.compactComparison : styles.comparison}>
        <section>
          <h3>{t(($) => $.before)}</h3>
          <WorkoutSummary workout={value.before} />
        </section>
        <section>
          <h3>{t(($) => $.after)}</h3>
          <WorkoutSummary workout={value.after} />
        </section>
      </div>
    )
  return (
    <section className={styles.artifact}>
      <h3>{value.name}</h3>
      {value.notes && <p>{value.notes}</p>}
      <ol className={styles.exerciseList}>
        {value.exercises.map((item, i) => (
          <li key={item.id ?? i}>
            <div className={styles.row}>
              <strong>{item.name}</strong>
              <span>{t(($) => $.sets, { count: item.sets.length })}</span>
            </div>
            {['WEIGHT_REPS', 'WEIGHT_DURATION', 'ASSISTED_REPS'].includes(item.recordType) &&
              item.sets.every((set) => set.values?.weight == null) && (
                <p className={styles.muted}>{t(($) => $.advice.modes.SELF_SELECT)}</p>
              )}
            {item.notes && <p className={styles.muted}>{item.notes}</p>}
            {!compact &&
              item.sets.map((set, j) => (
                <p key={j}>
                  <ValuesText type={item.recordType} value={set.values} /> ·{' '}
                  {t(($) => $.rest, { seconds: set.restSeconds ?? item.restSeconds })}
                </p>
              ))}
          </li>
        ))}
      </ol>
    </section>
  )
}

function WorkoutSummary({ workout }: { workout: Session }) {
  const { t } = useTranslation('jio')
  const { t: training } = useTranslation('training')
  return (
    <ol className={styles.exerciseList}>
      {workout.exercises.map((item, i) => (
        <li key={item.id ?? i}>
          <strong>{item.name}</strong>
          {item.notes && <p className={styles.muted}>{item.notes}</p>}
          {item.sets.map((set, j) => (
            <p
              key={set.id ?? j}
              className={set.status !== 'PENDING' ? styles.protected : undefined}
            >
              <span>{j + 1}. </span>
              <ValuesText type={item.recordType} value={set.target} /> ·{' '}
              {t(($) => $.rest, { seconds: set.restSeconds })}
              {set.status !== 'PENDING' && (
                <span> · {training(($) => $.setStatuses[set.status])}</span>
              )}
            </p>
          ))}
        </li>
      ))}
    </ol>
  )
}
