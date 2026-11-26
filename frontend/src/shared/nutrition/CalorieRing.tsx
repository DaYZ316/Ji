import { useLayoutEffect, useRef } from 'react'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { useRevealState } from '@/shared/ui/reveal/useReveal'
import { useAnimatedNumber } from '@/shared/ui/useAnimatedNumber'
import type { Targets, TrainingBonus } from './api'
import styles from './CalorieRing.module.css'
import { MacroSplitBar } from './MacroSplitBar'

export type CalorieRingLabels = {
  kcal: string
  remaining: string
  over: string
  protein: string
  carbs: string
  fat: string
  bonus: string
}

export type CalorieRingMacroSplitLabels = {
  title: string
  protein: string
  carbs: string
  fat: string
}

const CENTER = 100
const RADIUS = 74
const CIRCUMFERENCE = 2 * Math.PI * RADIUS

const DIAL_TICKS = Array.from({ length: 36 }, (_, index) => {
  const angle = (index * 10 * Math.PI) / 180
  const major = index % 9 === 0
  const inner = major ? 85 : 87.5
  const outer = 91
  return {
    index,
    major,
    x1: Math.round((CENTER + inner * Math.cos(angle)) * 100) / 100,
    y1: Math.round((CENTER + inner * Math.sin(angle)) * 100) / 100,
    x2: Math.round((CENTER + outer * Math.cos(angle)) * 100) / 100,
    y2: Math.round((CENTER + outer * Math.sin(angle)) * 100) / 100,
  }
})

function percent(value: number, target: number) {
  if (target <= 0) return 0
  return Math.max(0, Math.min(1, value / target))
}

function round1(value: number) {
  return Math.round(value * 10) / 10
}

function formatMacroDelta(delta: number) {
  const rounded = round1(delta)
  if (Math.abs(rounded) < 0.1) return null
  const prefix = rounded > 0 ? '+' : ''
  return `${prefix}${Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1)}`
}

function NutrientTrack({
  label,
  consumed,
  target,
  previewDelta = 0,
  revealed,
  beat,
}: {
  label: string
  consumed: number
  target: number
  previewDelta?: number
  revealed: boolean
  beat: 1 | 2 | 3
}) {
  const fill = percent(consumed, target)
  const projected = Math.max(0, consumed + previewDelta)
  const projectedFill = percent(projected, target)
  const hasPreview = Math.abs(previewDelta) >= 0.1
  const over = target > 0 ? consumed > target : consumed > 0
  const projectedOver = hasPreview && (target > 0 ? projected > target : projected > 0)
  const ratioPercent = target > 0 ? Math.round((consumed / target) * 100) : 0
  const deltaText = hasPreview ? formatMacroDelta(previewDelta) : null
  const trackRef = useRef<HTMLDivElement>(null)
  const delay = beat * 70
  const animatedConsumed = useAnimatedNumber(Math.round(consumed), 560, 0, {
    active: revealed,
    delay,
  })
  const animatedTarget = useAnimatedNumber(Math.round(target), 560, 0, {
    active: revealed,
    delay,
  })
  const animatedPercent = useAnimatedNumber(ratioPercent, 560, 0, {
    active: revealed,
    delay,
  })

  useLayoutEffect(() => {
    const node = trackRef.current
    if (!node) return
    node.style.setProperty('--nutrient-fill', `${fill * 100}%`)
    node.style.setProperty('--nutrient-preview', `${projectedFill * 100}%`)
    node.style.setProperty('--nutrient-reduce-start', `${projectedFill * 100}%`)
    node.style.setProperty('--nutrient-reduce-width', `${(fill - projectedFill) * 100}%`)
  }, [fill, projectedFill])

  return (
    <div className={styles.nutrient} data-beat={beat}>
      <div className={styles.nutrientHeader}>
        <span className={styles.nutrientLabelGroup}>
          <span className={styles.nutrientLabel}>{label}</span>
          {target > 0 && <span className={styles.nutrientPercent}>{animatedPercent}%</span>}
        </span>
        <span className={styles.nutrientValue}>
          <strong className={styles.nutrientConsumed} data-over={over ? 'true' : undefined}>
            {animatedConsumed}
          </strong>
          {deltaText && (
            <span
              className={styles.nutrientDelta}
              data-tone={projectedOver ? 'over' : previewDelta > 0 ? 'add' : 'sub'}
            >
              {deltaText}
            </span>
          )}
          <span className={styles.nutrientTarget}>/ {animatedTarget}</span>
          <span className={styles.macroUnit}>g</span>
        </span>
      </div>
      <div ref={trackRef} className={styles.nutrientTrack} aria-hidden="true">
        {hasPreview && previewDelta > 0 && projectedFill > fill && (
          <div className={styles.nutrientPreview} data-over={projectedOver ? 'true' : undefined} />
        )}
        <div className={styles.nutrientFill} data-over={over ? 'true' : undefined} />
        {hasPreview && previewDelta < 0 && fill > projectedFill && (
          <div className={styles.nutrientReduce} />
        )}
      </div>
    </div>
  )
}

export function CalorieRing({
  consumed,
  target,
  bonus,
  labels,
  variant = 'default',
  preview = null,
  goalLabel,
  previewLabel,
  macroSplitLabels,
}: {
  consumed: Targets
  target: Targets
  bonus: TrainingBonus
  labels: CalorieRingLabels
  variant?: 'default' | 'hero' | 'compact'
  preview?: Targets | null
  goalLabel?: string
  previewLabel?: string
  macroSplitLabels?: CalorieRingMacroSplitLabels
}) {
  const { ref: ringRef, revealed } = useRevealState<HTMLElement>()
  const tipRef = useRef<SVGGElement>(null)
  const fill = percent(consumed.caloriesKcal, target.caloriesKcal)
  const visibleFill = revealed ? fill : 0
  const previewKcal = preview ? preview.caloriesKcal : 0
  const hasPreview =
    preview !== null &&
    (Math.round(previewKcal) !== 0 ||
      Math.abs(preview.proteinG) >= 0.1 ||
      Math.abs(preview.carbsG) >= 0.1 ||
      Math.abs(preview.fatG) >= 0.1)

  const projectedCalories = Math.max(0, consumed.caloriesKcal + previewKcal)
  const projectedFill = percent(projectedCalories, target.caloriesKcal)
  const remaining = target.caloriesKcal - consumed.caloriesKcal
  const over = remaining < 0
  const projectedOver = projectedCalories > target.caloriesKcal
  const displayDelta = Math.abs(Math.round(remaining))
  const deltaLabel = over ? labels.over : labels.remaining

  const animatedConsumed = useAnimatedNumber(Math.round(consumed.caloriesKcal), 660, 0, {
    active: revealed,
  })
  const animatedDelta = useAnimatedNumber(displayDelta, 620, 0, {
    active: revealed,
    delay: 70,
  })

  const previewRoundedKcal = Math.round(previewKcal)
  const previewSpan = hasPreview ? Math.abs(projectedFill - fill) : 0
  const previewStart = previewKcal >= 0 ? fill : projectedFill

  useLayoutEffect(() => {
    const node = tipRef.current
    if (!node) return
    node.style.setProperty('--tip-angle', `${(visibleFill * 360).toFixed(2)}deg`)
  }, [visibleFill])

  const proteinKcal = Math.max(0, consumed.proteinG) * 4
  const carbsKcal = Math.max(0, consumed.carbsG) * 4
  const fatKcal = Math.max(0, consumed.fatG) * 9
  const totalMacroKcal = proteinKcal + carbsKcal + fatKcal
  const proteinPct = totalMacroKcal > 0 ? Math.round((proteinKcal / totalMacroKcal) * 100) : 0
  const carbsPct =
    totalMacroKcal > 0
      ? Math.min(100 - proteinPct, Math.round((carbsKcal / totalMacroKcal) * 100))
      : 0
  const fatPct = totalMacroKcal > 0 ? Math.max(0, 100 - proteinPct - carbsPct) : 0

  const summary = `${Math.round(consumed.caloriesKcal)} / ${Math.round(target.caloriesKcal)} ${labels.kcal}, ${deltaLabel} ${displayDelta}`

  return (
    <section
      ref={ringRef}
      className={styles.ring}
      data-variant={variant}
      data-revealed={revealed || undefined}
      aria-label={summary}
    >
      <div className={styles.canvas}>
        <svg viewBox="0 0 200 200" role="img" aria-label={summary}>
          <g className={styles.dialTicks} aria-hidden="true">
            {DIAL_TICKS.map((tick) => (
              <line
                key={tick.index}
                className={tick.major ? styles.dialTickMajor : styles.dialTick}
                x1={tick.x1}
                y1={tick.y1}
                x2={tick.x2}
                y2={tick.y2}
              />
            ))}
          </g>
          <circle className={styles.track} cx={CENTER} cy={CENTER} r={RADIUS} />
          <circle className={styles.hairline} cx={CENTER} cy={CENTER} r={RADIUS - 12} />
          {hasPreview && previewSpan > 0.004 && (
            <circle
              className={styles.previewArc}
              data-mode={previewKcal < 0 ? 'reduce' : projectedOver ? 'over' : 'add'}
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              strokeDasharray={`${previewSpan * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
              strokeDashoffset={-(previewStart * CIRCUMFERENCE)}
            />
          )}
          <circle
            className={styles.progress}
            data-empty={visibleFill <= 0 ? 'true' : undefined}
            data-over={over ? 'true' : undefined}
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            strokeDasharray={`${visibleFill * CIRCUMFERENCE} ${CIRCUMFERENCE}`}
          />
          <g
            ref={tipRef}
            className={styles.tipGroup}
            data-visible={visibleFill > 0.015 ? 'true' : undefined}
            data-over={over ? 'true' : undefined}
            aria-hidden="true"
          >
            <circle className={styles.tipDot} cx={CENTER + RADIUS} cy={CENTER} r={3.8} />
          </g>
        </svg>
        <div className={styles.center}>
          {goalLabel && <span className={styles.goalTag}>{goalLabel}</span>}
          <span className={styles.value}>{animatedConsumed}</span>
          <span className={styles.unit}>{labels.kcal}</span>
          {hasPreview && previewRoundedKcal !== 0 ? (
            <span
              className={styles.previewDelta}
              data-tone={projectedOver ? 'over' : previewRoundedKcal > 0 ? 'add' : 'sub'}
            >
              {previewLabel ? `${previewLabel} ` : ''}
              {previewRoundedKcal > 0 ? `+${previewRoundedKcal}` : previewRoundedKcal} {labels.kcal}
            </span>
          ) : (
            <span className={styles.delta} data-over={over ? 'true' : undefined}>
              {deltaLabel} {animatedDelta}
            </span>
          )}
        </div>
      </div>

      <div className={styles.nutrients}>
        <NutrientTrack
          label={labels.protein}
          consumed={consumed.proteinG}
          target={target.proteinG}
          previewDelta={preview?.proteinG ?? 0}
          revealed={revealed}
          beat={1}
        />
        <NutrientTrack
          label={labels.carbs}
          consumed={consumed.carbsG}
          target={target.carbsG}
          previewDelta={preview?.carbsG ?? 0}
          revealed={revealed}
          beat={2}
        />
        <NutrientTrack
          label={labels.fat}
          consumed={consumed.fatG}
          target={target.fatG}
          previewDelta={preview?.fatG ?? 0}
          revealed={revealed}
          beat={3}
        />

        {variant === 'hero' && macroSplitLabels && totalMacroKcal > 0 && (
          <div className={styles.macroSplit}>
            <div className={styles.macroSplitHeader}>
              <span>{macroSplitLabels.title}</span>
              <span className={styles.macroSplitLegend}>
                <span className={styles.splitLegendItem}>
                  <span className={styles.splitDot} data-macro="protein" aria-hidden="true" />
                  {macroSplitLabels.protein}{' '}
                  <AnimatedNumber value={proteinPct} active={revealed} delay={280} duration={500} />
                  %
                </span>
                <span className={styles.splitLegendItem}>
                  <span className={styles.splitDot} data-macro="carbs" aria-hidden="true" />
                  {macroSplitLabels.carbs}{' '}
                  <AnimatedNumber value={carbsPct} active={revealed} delay={320} duration={500} />%
                </span>
                <span className={styles.splitLegendItem}>
                  <span className={styles.splitDot} data-macro="fat" aria-hidden="true" />
                  {macroSplitLabels.fat}{' '}
                  <AnimatedNumber value={fatPct} active={revealed} delay={360} duration={500} />%
                </span>
              </span>
            </div>
            <MacroSplitBar
              className={styles.macroSplitBar}
              proteinPct={proteinPct}
              carbsPct={carbsPct}
              fatPct={fatPct}
            />
          </div>
        )}

        {bonus.level !== 'NONE' && bonus.caloriesKcal > 0 && (
          <p className={styles.bonus}>
            <svg
              className={styles.bonusIcon}
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.75"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M9.2 1.8 3.8 9h4.4l-1.4 5.2L12.2 7H7.8l1.4-5.2Z" />
            </svg>
            <span>{labels.bonus}</span>
            <span className={styles.bonusValue}>
              +<AnimatedNumber value={bonus.caloriesKcal} active={revealed} delay={280} />
            </span>
            <span className={styles.macroUnit}>{labels.kcal}</span>
            {variant === 'hero' && (bonus.proteinG > 0 || bonus.carbsG > 0) && (
              <span className={styles.bonusSplit}>
                · +{bonus.proteinG}g / +{bonus.carbsG}g
              </span>
            )}
          </p>
        )}
      </div>
    </section>
  )
}
