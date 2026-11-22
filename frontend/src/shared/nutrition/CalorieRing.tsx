import type { Targets, TrainingBonus } from './api'
import styles from './CalorieRing.module.css'

export type CalorieRingLabels = {
  kcal: string
  remaining: string
  over: string
  protein: string
  carbs: string
  fat: string
  bonus: string
}

const RADIUS = 74
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

function percent(value: number, target: number) {
  if (target <= 0) return 0
  return Math.max(0, Math.min(1, value / target))
}

function NutrientTrack({
  label,
  consumed,
  target,
}: {
  label: string
  consumed: number
  target: number
}) {
  const fill = percent(consumed, target)
  const over = target > 0 ? consumed > target : consumed > 0
  return (
    <div className={styles.nutrient}>
      <div className={styles.nutrientHeader}>
        <span className={styles.nutrientLabel}>{label}</span>
        <span className={styles.nutrientValue}>
          <strong className={styles.nutrientConsumed} data-over={over ? 'true' : undefined}>
            {Math.round(consumed)}
          </strong>
          <span className={styles.nutrientTarget}>/ {Math.round(target)}</span>
          <span className={styles.macroUnit}>g</span>
        </span>
      </div>
      <svg
        className={styles.nutrientTrack}
        viewBox="0 0 100 6"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <rect
          className={styles.nutrientFill}
          data-over={over ? 'true' : undefined}
          x={0}
          y={0}
          width={fill * 100}
          height={6}
          rx={3}
        />
      </svg>
    </div>
  )
}

export function CalorieRing({
  consumed,
  target,
  bonus,
  labels,
}: {
  consumed: Targets
  target: Targets
  bonus: TrainingBonus
  labels: CalorieRingLabels
}) {
  const fill = percent(consumed.caloriesKcal, target.caloriesKcal)
  const remaining = target.caloriesKcal - consumed.caloriesKcal
  const over = remaining < 0
  const displayDelta = Math.abs(Math.round(remaining))
  const deltaLabel = over ? labels.over : labels.remaining
  const summary = `${Math.round(consumed.caloriesKcal)} / ${Math.round(target.caloriesKcal)} ${labels.kcal}, ${deltaLabel} ${displayDelta}`

  return (
    <section className={styles.ring} aria-label={summary}>
      <div className={styles.canvas}>
        <svg viewBox="0 0 180 180" role="img" aria-label={summary}>
          <circle className={styles.track} cx="90" cy="90" r={RADIUS} />
          <circle className={styles.hairline} cx="90" cy="90" r={RADIUS - 12} />
          <circle
            className={styles.progress}
            data-over={over ? 'true' : undefined}
            cx="90"
            cy="90"
            r={RADIUS}
            strokeDasharray={`${fill * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          />
        </svg>
        <div className={styles.center}>
          <span className={styles.value}>{Math.round(consumed.caloriesKcal)}</span>
          <span className={styles.unit}>{labels.kcal}</span>
          <span className={styles.delta} data-over={over ? 'true' : undefined}>
            {deltaLabel} {displayDelta}
          </span>
        </div>
      </div>
      <div className={styles.nutrients}>
        <NutrientTrack
          label={labels.protein}
          consumed={consumed.proteinG}
          target={target.proteinG}
        />
        <NutrientTrack label={labels.carbs} consumed={consumed.carbsG} target={target.carbsG} />
        <NutrientTrack label={labels.fat} consumed={consumed.fatG} target={target.fatG} />
        {bonus.level !== 'NONE' && bonus.caloriesKcal > 0 && (
          <p className={styles.bonus}>
            <span>{labels.bonus}</span>
            <span className={styles.bonusValue}>+{bonus.caloriesKcal}</span>
            <span className={styles.macroUnit}>{labels.kcal}</span>
          </p>
        )}
      </div>
    </section>
  )
}
