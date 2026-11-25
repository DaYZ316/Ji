import { useTranslation } from 'react-i18next'
import type { AdaptiveTdee, NutritionConfidence } from '@/shared/nutrition/api'
import { formatMetricValue } from '@/shared/training/e1rm'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Skeleton } from '@/shared/ui/Skeleton'
import styles from './AdaptiveTdeePanel.module.css'

type AdaptiveTdeePanelProps = {
  adaptive: AdaptiveTdee | undefined
  loading: boolean
  revealed: boolean
  calibrating: boolean
  onCalibrate: () => void
}

function signedValue(value: number) {
  return value > 0 ? `+${formatMetricValue(value)}` : formatMetricValue(value)
}

function signedInteger(value: number) {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : String(rounded)
}

function confidenceBars(level: NutritionConfidence) {
  if (level === 'HIGH') return 3
  if (level === 'MEDIUM') return 2
  return 1
}

const RULER_TICKS = Array.from({ length: 25 }, (_, index) => index)

export function AdaptiveTdeePanel({
  adaptive,
  loading,
  revealed,
  calibrating,
  onCalibrate,
}: AdaptiveTdeePanelProps) {
  const { t } = useTranslation('progress')
  const { t: nutrition } = useTranslation('nutrition')

  const confidence = adaptive?.confidence ?? null

  return (
    <aside
      className={styles.panel}
      data-revealed={revealed ? 'true' : undefined}
      aria-label={t(($) => $.weight.adaptive.title)}
    >
      {loading ? (
        <div className={styles.skeleton} aria-hidden="true">
          <div className={styles.head}>
            <span className={styles.skeletonTitle}>
              <Skeleton />
            </span>
            <span className={styles.skeletonSignal}>
              <Skeleton />
            </span>
          </div>
          <span className={styles.skeletonNote}>
            <Skeleton />
          </span>
          <span className={styles.skeletonFigure}>
            <Skeleton />
          </span>
          <span className={styles.skeletonScale}>
            <Skeleton />
          </span>
          <div className={styles.skeletonGrid}>
            {[0, 1, 2, 3].map((slot) => (
              <div key={slot} className={styles.skeletonCell}>
                <span className={styles.skeletonLabel}>
                  <Skeleton />
                </span>
                <span className={styles.skeletonValue}>
                  <Skeleton />
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : adaptive?.status === 'READY' &&
        adaptive.estimatedTdeeKcal !== null &&
        adaptive.recommendedTargets ? (
        <ReadyAdaptiveContent
          adaptive={adaptive}
          confidence={confidence}
          estimatedTdeeKcal={adaptive.estimatedTdeeKcal}
          recommendedTargets={adaptive.recommendedTargets}
          revealed={revealed}
          calibrating={calibrating}
          onCalibrate={onCalibrate}
          t={t}
          nutrition={nutrition}
        />
      ) : adaptive ? (
        <InsufficientAdaptiveContent adaptive={adaptive} revealed={revealed} t={t} />
      ) : null}
    </aside>
  )
}

function ReadyAdaptiveContent({
  adaptive,
  confidence,
  estimatedTdeeKcal,
  recommendedTargets,
  revealed,
  calibrating,
  onCalibrate,
  t,
  nutrition,
}: {
  adaptive: AdaptiveTdee
  confidence: NutritionConfidence | null
  estimatedTdeeKcal: number
  recommendedTargets: NonNullable<AdaptiveTdee['recommendedTargets']>
  revealed: boolean
  calibrating: boolean
  onCalibrate: () => void
  t: ReturnType<typeof useTranslation<'progress'>>['t']
  nutrition: ReturnType<typeof useTranslation<'nutrition'>>['t']
}) {
  const formulaDelta = Math.round(estimatedTdeeKcal - adaptive.formulaTdeeKcal)
  const intake = adaptive.averageIntakeKcal
  const energyBalance = intake !== null ? Math.round(intake - estimatedTdeeKcal) : null

  // Compute caliper domain across formula, adaptive TDEE, and average intake
  const scaleValues =
    intake !== null
      ? [adaptive.formulaTdeeKcal, estimatedTdeeKcal, intake]
      : [adaptive.formulaTdeeKcal, estimatedTdeeKcal]
  const rawMin = Math.min(...scaleValues)
  const rawMax = Math.max(...scaleValues)
  const span = Math.max(rawMax - rawMin, 240)
  const pad = span * 0.22
  const domainMin = rawMin - pad
  const domainSpan = rawMax + pad - domainMin

  const toX = (val: number) => 12 + ((val - domainMin) / domainSpan) * 296
  const formulaX = toX(adaptive.formulaTdeeKcal)
  const tdeeX = toX(estimatedTdeeKcal)
  const intakeX = intake !== null ? toX(intake) : null

  const calibrationStartX = Math.min(formulaX, tdeeX)
  const calibrationWidth = Math.max(0, Math.abs(tdeeX - formulaX))

  const balanceStartX = intakeX !== null ? Math.min(tdeeX, intakeX) : 0
  const balanceEndX = intakeX !== null ? Math.max(tdeeX, intakeX) : 0

  // Compute macro calorie proportions for the recommended target bar
  const proteinKcal = recommendedTargets.proteinG * 4
  const carbsKcal = recommendedTargets.carbsG * 4
  const fatKcal = recommendedTargets.fatG * 9
  const totalMacroKcal = Math.max(1, proteinKcal + carbsKcal + fatKcal)
  const gap = 3
  const usableWidth = 320 - gap * 2
  const proteinW = Math.max(4, (proteinKcal / totalMacroKcal) * usableWidth)
  const carbsW = Math.max(4, (carbsKcal / totalMacroKcal) * usableWidth)
  const fatW = Math.max(4, usableWidth - proteinW - carbsW)

  const targetDelta =
    adaptive.targetDeltaKcal !== null
      ? adaptive.targetDeltaKcal
      : Math.round(recommendedTargets.caloriesKcal - adaptive.currentBaseTargets.caloriesKcal)

  const macroRows = [
    {
      key: 'protein',
      tone: 'protein' as const,
      label: nutrition(($) => $.summary.protein),
      recommended: recommendedTargets.proteinG,
      delta:
        Math.round((recommendedTargets.proteinG - adaptive.currentBaseTargets.proteinG) * 10) / 10,
    },
    {
      key: 'carbs',
      tone: 'carbs' as const,
      label: nutrition(($) => $.summary.carbs),
      recommended: recommendedTargets.carbsG,
      delta: Math.round((recommendedTargets.carbsG - adaptive.currentBaseTargets.carbsG) * 10) / 10,
    },
    {
      key: 'fat',
      tone: 'fat' as const,
      label: nutrition(($) => $.summary.fat),
      recommended: recommendedTargets.fatG,
      delta: Math.round((recommendedTargets.fatG - adaptive.currentBaseTargets.fatG) * 10) / 10,
    },
  ]

  const activeBars = confidence ? confidenceBars(confidence) : 0

  return (
    <>
      <header className={styles.head}>
        <div className={styles.titleGroup}>
          <h3>{t(($) => $.weight.adaptive.title)}</h3>
        </div>
        {confidence && (
          <div className={styles.confidenceSignal} data-level={confidence}>
            <svg className={styles.signalBars} viewBox="0 0 15 14" aria-hidden="true">
              <rect
                x={0}
                y={8}
                width={3}
                height={6}
                rx={1.5}
                className={activeBars >= 1 ? styles.signalBarActive : styles.signalBarIdle}
              />
              <rect
                x={6}
                y={4}
                width={3}
                height={10}
                rx={1.5}
                className={activeBars >= 2 ? styles.signalBarActive : styles.signalBarIdle}
              />
              <rect
                x={12}
                y={0}
                width={3}
                height={14}
                rx={1.5}
                className={activeBars >= 3 ? styles.signalBarActive : styles.signalBarIdle}
              />
            </svg>
            <span className={styles.confidenceText}>
              {t(($) => $.weight.adaptive.confidence[confidence])}
            </span>
          </div>
        )}
      </header>

      <p className={styles.note}>{t(($) => $.weight.adaptive.readyNote)}</p>

      <div className={styles.heroBlock}>
        <p className={styles.heroFigure}>
          <strong className={styles.sportDisplay}>
            <AnimatedNumber
              value={estimatedTdeeKcal}
              active={revealed}
              delay={120}
              duration={640}
            />
          </strong>
          <span className={styles.unit}>{t(($) => $.weight.adaptive.perDay)}</span>
        </p>
      </div>

      <div className={styles.scaleBlock}>
        <svg
          className={styles.scaleSvg}
          viewBox="0 0 320 44"
          role="img"
          aria-label={t(($) => $.weight.adaptive.scaleLabel)}
        >
          <line className={styles.scaleAxis} x1={12} y1={28} x2={308} y2={28} />
          {RULER_TICKS.map((tick) => {
            const x = 12 + (tick / 24) * 296
            const major = tick % 6 === 0
            return (
              <line
                key={tick}
                className={major ? styles.scaleTickMajor : styles.scaleTickMinor}
                x1={x}
                y1={major ? 23 : 25.5}
                x2={x}
                y2={major ? 33 : 30.5}
              />
            )
          })}

          {calibrationWidth > 0.5 && (
            <rect
              className={styles.scaleCalibrationSpan}
              x={calibrationStartX}
              y={26.5}
              width={calibrationWidth}
              height={3}
              rx={1.5}
            />
          )}

          {intakeX !== null && (
            <>
              {balanceEndX - balanceStartX > 1 && (
                <line
                  className={styles.scaleBalanceSpan}
                  x1={balanceStartX}
                  y1={11}
                  x2={balanceEndX}
                  y2={11}
                />
              )}
              <line className={styles.scaleDropLine} x1={intakeX} y1={14} x2={intakeX} y2={28} />
              <line className={styles.scaleDropLine} x1={tdeeX} y1={11} x2={tdeeX} y2={19} />
              <circle className={styles.scaleIntakeMarker} cx={intakeX} cy={11} r={3.5} />
            </>
          )}

          <circle className={styles.scaleFormulaMarker} cx={formulaX} cy={28} r={3.5} />
          <rect
            className={styles.scaleTdeeNeedle}
            x={tdeeX - 1.5}
            y={19}
            width={3}
            height={18}
            rx={1.5}
          />
        </svg>

        <div className={styles.scaleSummary}>
          <span className={styles.scaleInsight}>
            {formulaDelta === 0
              ? t(($) => $.weight.adaptive.sameAsFormula)
              : t(($) => $.weight.adaptive.vsFormula, {
                  delta: signedInteger(formulaDelta),
                })}
          </span>
          {energyBalance !== null && (
            <span className={styles.scaleBalanceText}>
              {energyBalance > 0
                ? t(($) => $.weight.adaptive.energySurplus, {
                    delta: signedInteger(energyBalance),
                  })
                : energyBalance < 0
                  ? t(($) => $.weight.adaptive.energyDeficit, {
                      delta: signedInteger(energyBalance),
                    })
                  : t(($) => $.weight.adaptive.energyBalanced)}
            </span>
          )}
        </div>
      </div>

      <dl className={styles.ledger}>
        <div className={styles.ledgerCell}>
          <dt>
            <span className={styles.markerDot} data-kind="formula" aria-hidden="true" />
            {t(($) => $.weight.adaptive.formula)}
          </dt>
          <dd>
            <AnimatedNumber
              value={adaptive.formulaTdeeKcal}
              active={revealed}
              delay={190}
              duration={540}
            />{' '}
            <span className={styles.unitSmall}>{t(($) => $.weight.kcalUnit)}</span>
          </dd>
        </div>

        <div className={styles.ledgerCell}>
          <dt>
            <span className={styles.markerDot} data-kind="intake" aria-hidden="true" />
            {t(($) => $.weight.adaptive.avgIntake)}
          </dt>
          <dd>
            {intake !== null ? (
              <AnimatedNumber value={intake} active={revealed} delay={240} duration={540} />
            ) : (
              '—'
            )}{' '}
            <span className={styles.unitSmall}>{t(($) => $.weight.kcalUnit)}</span>
          </dd>
        </div>

        <div className={styles.ledgerCell}>
          <dt>{t(($) => $.weight.adaptive.trendDelta)}</dt>
          <dd>
            {adaptive.trendChangeKg !== null ? (
              <AnimatedNumber
                value={adaptive.trendChangeKg}
                decimals={1}
                active={revealed}
                delay={290}
                duration={540}
                format={signedValue}
              />
            ) : (
              '—'
            )}{' '}
            <span className={styles.unitSmall}>{t(($) => $.weight.unit)}</span>
          </dd>
        </div>

        <div className={styles.ledgerCell}>
          <dt>{t(($) => $.weight.weeklyRate)}</dt>
          <dd>
            {adaptive.weeklyRateKg !== null ? (
              <AnimatedNumber
                value={adaptive.weeklyRateKg}
                decimals={1}
                active={revealed}
                delay={340}
                duration={540}
                format={signedValue}
              />
            ) : (
              '—'
            )}{' '}
            <span className={styles.unitSmall}>{t(($) => $.weight.perWeek)}</span>
          </dd>
        </div>
      </dl>

      <div className={styles.targetSection}>
        <div className={styles.targetCompare}>
          <div className={styles.targetCol}>
            <span className={styles.targetLabel}>{t(($) => $.weight.adaptive.currentTarget)}</span>
            <p className={styles.targetBaselineValue}>
              <AnimatedNumber
                value={adaptive.currentBaseTargets.caloriesKcal}
                active={revealed}
                delay={280}
                duration={520}
              />
              <span className={styles.unitMuted}>{t(($) => $.weight.kcalUnit)}</span>
            </p>
          </div>

          <div className={styles.targetArrowCol} aria-hidden="true">
            <svg className={styles.targetArrowSvg} viewBox="0 0 28 12">
              <line x1={0} y1={6} x2={24} y2={6} />
              <polyline points="19,2 25,6 19,10" />
            </svg>
            <span
              className={styles.targetDeltaPill}
              data-changed={targetDelta !== 0 ? 'true' : undefined}
            >
              {signedInteger(targetDelta)}
            </span>
          </div>

          <div className={styles.targetColRecommended}>
            <span className={styles.targetLabelAccent}>
              {t(($) => $.weight.adaptive.recommended)}
            </span>
            <p className={styles.targetRecommendedValue}>
              <strong className={styles.targetSportFigure}>
                <AnimatedNumber
                  value={recommendedTargets.caloriesKcal}
                  active={revealed}
                  delay={340}
                  duration={540}
                />
              </strong>
              <span className={styles.unitSmall}>{t(($) => $.weight.kcalUnit)}</span>
            </p>
          </div>
        </div>

        <svg
          className={styles.macroBar}
          viewBox="0 0 320 4"
          preserveAspectRatio="none"
          role="img"
          aria-label={t(($) => $.weight.adaptive.macroBarLabel)}
        >
          <rect
            className={styles.macroSegmentProtein}
            x={0}
            y={0}
            width={proteinW}
            height={4}
            rx={2}
          />
          <rect
            className={styles.macroSegmentCarbs}
            x={proteinW + gap}
            y={0}
            width={carbsW}
            height={4}
            rx={2}
          />
          <rect
            className={styles.macroSegmentFat}
            x={proteinW + gap + carbsW + gap}
            y={0}
            width={fatW}
            height={4}
            rx={2}
          />
        </svg>

        <dl className={styles.macroStrip}>
          {macroRows.map((macro, index) => {
            const changed = Math.abs(macro.delta) >= 0.05
            return (
              <div key={macro.key} className={styles.macroItem}>
                <dt>
                  <span className={styles.macroDot} data-macro={macro.tone} aria-hidden="true" />
                  {macro.label}
                </dt>
                <dd className={styles.macroValue}>
                  <AnimatedNumber
                    value={macro.recommended}
                    decimals={1}
                    active={revealed}
                    delay={360 + index * 40}
                    duration={480}
                    format={formatMetricValue}
                  />
                  {nutrition(($) => $.units.g)}
                </dd>
                <dd className={changed ? styles.macroDeltaChanged : styles.macroDeltaSame}>
                  {changed
                    ? `${signedValue(macro.delta)}${nutrition(($) => $.units.g)}`
                    : t(($) => $.weight.adaptive.unchanged)}
                </dd>
              </div>
            )
          })}
        </dl>
      </div>

      {adaptive.calibrationSuggested && adaptive.targetDeltaKcal !== null && (
        <div className={styles.calibration}>
          <p className={styles.note}>
            {t(($) => $.weight.adaptive.targetDelta, {
              delta: signedValue(adaptive.targetDeltaKcal),
            })}
          </p>
          <LoadingButton
            type="button"
            width="full"
            busy={calibrating}
            busyLabel={t(($) => $.weight.adaptive.calibrating)}
            disabled={calibrating}
            onClick={onCalibrate}
          >
            {t(($) => $.weight.adaptive.calibrate)}
          </LoadingButton>
        </div>
      )}
    </>
  )
}

function InsufficientAdaptiveContent({
  adaptive,
  revealed,
  t,
}: {
  adaptive: AdaptiveTdee
  revealed: boolean
  t: ReturnType<typeof useTranslation<'progress'>>['t']
}) {
  const milestones = [
    {
      key: 'mealDays',
      label: t(($) => $.weight.adaptive.mealDays),
      current: adaptive.loggedMealDays,
      required: adaptive.requiredMealDays,
      unit: t(($) => $.weight.adaptive.daysUnit),
    },
    {
      key: 'weightEntries',
      label: t(($) => $.weight.adaptive.weightEntries),
      current: adaptive.weightEntries,
      required: adaptive.requiredWeightEntries,
      unit: t(($) => $.weight.adaptive.timesUnit),
    },
    {
      key: 'spanDays',
      label: t(($) => $.weight.adaptive.spanDays),
      current: adaptive.spanDays,
      required: adaptive.requiredSpanDays,
      unit: t(($) => $.weight.adaptive.daysUnit),
    },
  ]

  const completedCount = milestones.filter((item) => item.current >= item.required).length

  return (
    <>
      <header className={styles.head}>
        <div className={styles.titleGroup}>
          <h3>{t(($) => $.weight.adaptive.insufficientTitle)}</h3>
        </div>
        <div className={styles.stepCounter} aria-hidden="true">
          {milestones.map((item, idx) => (
            <span
              key={item.key}
              className={styles.stepPip}
              data-done={idx < completedCount ? 'true' : undefined}
            />
          ))}
          <span className={styles.stepCountText}>
            {completedCount} / {milestones.length}
          </span>
        </div>
      </header>

      <p className={styles.note}>{t(($) => $.weight.adaptive.insufficientNote)}</p>

      <ul className={styles.progressList}>
        {milestones.map((milestone, index) => {
          const percent = Math.min(100, Math.round((milestone.current / milestone.required) * 100))
          const done = milestone.current >= milestone.required
          return (
            <li key={milestone.key} className={styles.progressItem}>
              <div className={styles.progressHead}>
                <span className={styles.progressLabel}>
                  <span
                    className={styles.progressDot}
                    data-done={done ? 'true' : undefined}
                    aria-hidden="true"
                  />
                  {milestone.label}
                </span>
                <span className={styles.progressCount}>
                  <AnimatedNumber
                    value={milestone.current}
                    active={revealed}
                    delay={140 + index * 70}
                    duration={520}
                  />{' '}
                  / {milestone.required} {milestone.unit}
                </span>
              </div>
              <svg
                className={styles.progressBar}
                viewBox="0 0 100 3"
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <rect
                  className={styles.progressTrack}
                  x={0}
                  y={0}
                  width={100}
                  height={3}
                  rx={1.5}
                />
                <rect
                  className={styles.progressFill}
                  x={0}
                  y={0}
                  width={percent}
                  height={3}
                  rx={1.5}
                />
              </svg>
            </li>
          )
        })}
      </ul>

      <p className={styles.formulaFooter}>
        {t(($) => $.weight.adaptive.formulaReference, {
          value: adaptive.formulaTdeeKcal,
        })}
      </p>
    </>
  )
}
