import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { WeightTrendChart } from '@/shared/nutrition/WeightTrendChart'
import type { WeightTrendInputPoint } from '@/shared/nutrition/weightTrend'
import { E1rmTrendChart } from '@/shared/training/E1rmTrendChart'
import { formatMetricValue, type E1rmTrendPoint } from '@/shared/training/e1rm'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { RollingNumber, SplitHeading } from './HomeMotion'
import styles from './NutritionProgressSection.module.css'
import { useHomeReveal } from './useHomeReveal'

type TrainingLoad = 'none' | 'moderate' | 'high'
type OilTier = 'light' | 'normal' | 'heavy'
type ProgressTab = 'e1rm' | 'tdee'
type WindowRange = '30' | '90' | '180'

const loadBonuses: Record<TrainingLoad, { kcal: number; protein: number; carbs: number }> = {
  none: { kcal: 0, protein: 0, carbs: 0 },
  moderate: { kcal: 220, protein: 10, carbs: 45 },
  high: { kcal: 360, protein: 15, carbs: 75 },
}

const oilFactors: Record<OilTier, number> = {
  light: 0.85,
  normal: 1.0,
  heavy: 1.2,
}

const BASE_MEAL = {
  baseCalories: 680,
  baseFat: 22.0,
  protein: 44,
  carbs: 76,
}

const e1rmSeries: Record<WindowRange, readonly E1rmTrendPoint[]> = {
  '30': [
    { date: '2026-11-01', weight: 105, reps: 5, e1rm: 122.5 },
    { date: '2026-11-07', weight: 107.5, reps: 5, e1rm: 125.4 },
    { date: '2026-11-13', weight: 110, reps: 5, e1rm: 128.3 },
    { date: '2026-11-19', weight: 112.5, reps: 6, e1rm: 135.0 },
    { date: '2026-11-25', weight: 115, reps: 6, e1rm: 138.0 },
  ],
  '90': [
    { date: '2026-09-05', weight: 92.5, reps: 5, e1rm: 107.9 },
    { date: '2026-09-25', weight: 97.5, reps: 5, e1rm: 113.8 },
    { date: '2026-10-15', weight: 102.5, reps: 6, e1rm: 123.0 },
    { date: '2026-11-04', weight: 110, reps: 6, e1rm: 132.0 },
    { date: '2026-11-25', weight: 115, reps: 6, e1rm: 138.0 },
  ],
  '180': [
    { date: '2026-06-15', weight: 80, reps: 5, e1rm: 93.3 },
    { date: '2026-07-25', weight: 87.5, reps: 5, e1rm: 102.1 },
    { date: '2026-09-04', weight: 95, reps: 5, e1rm: 110.8 },
    { date: '2026-10-15', weight: 105, reps: 6, e1rm: 126.0 },
    { date: '2026-11-25', weight: 115, reps: 6, e1rm: 138.0 },
  ],
}

const e1rmEffectiveSets: Record<WindowRange, number> = {
  '30': 24,
  '90': 72,
  '180': 144,
}

const weightPoints: readonly WeightTrendInputPoint[] = [
  { date: '2026-11-01', weightKg: 74.2, trendWeightKg: 74.2 },
  { date: '2026-11-07', weightKg: 73.6, trendWeightKg: 74.1 },
  { date: '2026-11-13', weightKg: 73.9, trendWeightKg: 74.0 },
  { date: '2026-11-19', weightKg: 73.1, trendWeightKg: 73.7 },
  { date: '2026-11-25', weightKg: 72.7, trendWeightKg: 73.5 },
]

const RING_RADIUS = 56
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS
const TICK_ANGLES = Array.from({ length: 36 }, (_, i) => i * 10)
const CALIPER_TICKS = Array.from({ length: 25 }, (_, i) => i)

export function NutritionProgressSection() {
  const { t } = useTranslation('home')
  const headerReveal = useHomeReveal<HTMLDivElement>()
  const nutritionReveal = useHomeReveal<HTMLElement>()
  const progressReveal = useHomeReveal<HTMLElement>()

  const [trainingLoad, setTrainingLoad] = useState<TrainingLoad>('moderate')
  const [oilTier, setOilTier] = useState<OilTier>('normal')
  const [progressTab, setProgressTab] = useState<ProgressTab>('e1rm')
  const [windowRange, setWindowRange] = useState<WindowRange>('90')

  const ringTipRef = useRef<SVGGElement>(null)
  const proteinFillRef = useRef<HTMLSpanElement>(null)
  const carbsFillRef = useRef<HTMLSpanElement>(null)
  const fatFillRef = useRef<HTMLSpanElement>(null)

  const bonus = loadBonuses[trainingLoad]
  const targetKcal = 2200 + bonus.kcal
  const targetProtein = 150 + bonus.protein
  const targetCarbs = 240 + bonus.carbs
  const targetFat = 65

  // Exact backend formula from docs/nutrition.md
  const mealFat = Math.round(BASE_MEAL.baseFat * oilFactors[oilTier] * 10) / 10
  const mealKcal = Math.max(
    0,
    Math.round(BASE_MEAL.baseCalories + (mealFat - BASE_MEAL.baseFat) * 9),
  )

  const consumedKcal = 1140 + mealKcal
  const consumedProtein = 92 + BASE_MEAL.protein
  const consumedCarbs = 128 + BASE_MEAL.carbs
  const consumedFat = Math.round((34 + mealFat) * 10) / 10

  const ringRatio = Math.min(1, consumedKcal / targetKcal)
  const displayedRingRatio = nutritionReveal.revealed ? ringRatio : 0
  const ringOffset = RING_CIRCUMFERENCE * (1 - displayedRingRatio)

  const proteinPct = Math.min(100, Math.round((consumedProtein / targetProtein) * 100))
  const carbsPct = Math.min(100, Math.round((consumedCarbs / targetCarbs) * 100))
  const fatPct = Math.min(100, Math.round((consumedFat / targetFat) * 100))

  useEffect(() => {
    ringTipRef.current?.style.setProperty('--ring-tip-deg', `${displayedRingRatio * 360}deg`)
  }, [displayedRingRatio])

  useEffect(() => {
    proteinFillRef.current?.style.setProperty(
      '--macro-pct',
      nutritionReveal.revealed ? `${proteinPct}%` : '0%',
    )
    carbsFillRef.current?.style.setProperty(
      '--macro-pct',
      nutritionReveal.revealed ? `${carbsPct}%` : '0%',
    )
    fatFillRef.current?.style.setProperty(
      '--macro-pct',
      nutritionReveal.revealed ? `${fatPct}%` : '0%',
    )
  }, [proteinPct, carbsPct, fatPct, nutritionReveal.revealed])

  const activeSeries = e1rmSeries[windowRange]
  const bestWeight = Math.max(...activeSeries.map((p) => p.weight ?? 0))
  const bestSetVolume = Math.max(...activeSeries.map((p) => (p.weight ?? 0) * (p.reps ?? 0)))
  const effectiveSets = e1rmEffectiveSets[windowRange]

  return (
    <section id="nutrition" className={styles.section} aria-labelledby="nutrition-title">
      <div className={styles.inner}>
        <div
          ref={headerReveal.ref}
          className={styles.sectionHeader}
          data-revealed={headerReveal.revealed ? 'true' : undefined}
        >
          <div className={styles.headerCopy}>
            <span className={styles.eyebrow}>
              <span className={styles.eyebrowDot} aria-hidden="true" />
              {t(($) => $.nutrition.eyebrow)}
            </span>
            <SplitHeading
              as="h2"
              id="nutrition-title"
              className={styles.heading}
              active={headerReveal.revealed}
              baseDelay={70}
              stepMs={26}
              maxSpanMs={460}
              segments={[{ text: t(($) => $.nutrition.title) }]}
            />
            <p className={styles.description}>{t(($) => $.nutrition.description)}</p>
          </div>
          <span className={styles.caption}>{t(($) => $.previewLabel)}</span>
        </div>

        <div className={styles.stageGrid}>
          {/* Left: Nutrition + Training-Day Bonus + Oil Tier Lab */}
          <article
            ref={nutritionReveal.ref}
            className={styles.nutritionPanel}
            aria-labelledby="nutrition-console-title"
            data-revealed={nutritionReveal.revealed ? 'true' : undefined}
          >
            <div className={styles.panelTop}>
              <h3 id="nutrition-console-title" className={styles.panelTitle}>
                {t(($) => $.nutrition.calorieTitle)}
              </h3>
              <div
                className={styles.pillGroup}
                role="group"
                aria-label={t(($) => $.nutrition.loadLabel)}
              >
                {(['none', 'moderate', 'high'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    className={styles.modePill}
                    aria-pressed={trainingLoad === tier}
                    onClick={() => setTrainingLoad(tier)}
                  >
                    {t(($) => $.nutrition.loads[tier])}
                  </button>
                ))}
              </div>
            </div>

            <div className={styles.energyStage}>
              <div className={styles.ringWrap}>
                <svg className={styles.ringSvg} viewBox="0 0 152 152" aria-hidden="true">
                  <g className={styles.ringTicks}>
                    {TICK_ANGLES.map((angle) => {
                      const rad = (angle * Math.PI) / 180
                      const r1 = 69
                      const r2 = angle % 30 === 0 ? 74 : 72
                      return (
                        <line
                          key={angle}
                          x1={76 + r1 * Math.cos(rad)}
                          y1={76 + r1 * Math.sin(rad)}
                          x2={76 + r2 * Math.cos(rad)}
                          y2={76 + r2 * Math.sin(rad)}
                        />
                      )
                    })}
                  </g>
                  <circle className={styles.ringTrack} cx="76" cy="76" r={RING_RADIUS} />
                  <circle
                    className={styles.ringArc}
                    cx="76"
                    cy="76"
                    r={RING_RADIUS}
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={ringOffset}
                    transform="rotate(-90 76 76)"
                  />
                  <g ref={ringTipRef} className={styles.ringTipGroup}>
                    <circle className={styles.ringTipDot} cx="76" cy={76 - RING_RADIUS} r="4" />
                  </g>
                </svg>
                <div className={styles.ringCenter}>
                  <span className={styles.ringLabel}>{t(($) => $.nutrition.consumedLabel)}</span>
                  <span className={`${styles.figure} ${styles.ringValue}`}>
                    <RollingNumber
                      value={consumedKcal}
                      active={nutritionReveal.revealed}
                      delay={160}
                      duration={920}
                    />
                  </span>
                  <span className={styles.ringLabel}>
                    /{' '}
                    <RollingNumber
                      value={targetKcal}
                      active={nutritionReveal.revealed}
                      delay={240}
                      duration={840}
                    />{' '}
                    <span className={styles.unit}>kcal</span>
                  </span>
                </div>
              </div>

              <div className={styles.macroList}>
                <div className={styles.macroRow}>
                  <div className={styles.macroText}>
                    <span>{t(($) => $.nutrition.protein)}</span>
                    <span>
                      <RollingNumber
                        value={consumedProtein}
                        active={nutritionReveal.revealed}
                        delay={180}
                        duration={820}
                      />{' '}
                      / {targetProtein} g
                    </span>
                  </div>
                  <div className={styles.macroTrack}>
                    <span ref={proteinFillRef} className={styles.macroFill} data-tone="accent" />
                  </div>
                </div>
                <div className={styles.macroRow}>
                  <div className={styles.macroText}>
                    <span>{t(($) => $.nutrition.carbs)}</span>
                    <span>
                      <RollingNumber
                        value={consumedCarbs}
                        active={nutritionReveal.revealed}
                        delay={260}
                        duration={820}
                      />{' '}
                      / {targetCarbs} g
                    </span>
                  </div>
                  <div className={styles.macroTrack}>
                    <span ref={carbsFillRef} className={styles.macroFill} />
                  </div>
                </div>
                <div className={styles.macroRow}>
                  <div className={styles.macroText}>
                    <span>{t(($) => $.nutrition.fat)}</span>
                    <span>
                      <RollingNumber
                        value={consumedFat}
                        decimals={1}
                        active={nutritionReveal.revealed}
                        delay={340}
                        duration={820}
                      />{' '}
                      / {targetFat} g
                    </span>
                  </div>
                  <div className={styles.macroTrack}>
                    <span ref={fatFillRef} className={styles.macroFill} />
                  </div>
                </div>
              </div>
            </div>

            <div className={styles.oilLab}>
              <div className={styles.oilHead}>
                <h4 className={styles.oilTitle}>{t(($) => $.nutrition.oilTitle)}</h4>
              </div>
              <div
                className={styles.pillGroup}
                role="group"
                aria-label={t(($) => $.nutrition.oilLabel)}
              >
                {(['light', 'normal', 'heavy'] as const).map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    className={styles.modePill}
                    aria-pressed={oilTier === tier}
                    onClick={() => setOilTier(tier)}
                  >
                    {t(($) => $.nutrition.oils[tier])}
                  </button>
                ))}
              </div>
              <div className={styles.mealCard}>
                <div className={styles.mealMeta}>
                  <span className={styles.mealName}>{t(($) => $.nutrition.sampleMeal)}</span>
                  <span className={styles.mealSub}>
                    {t(($) => $.nutrition.mealMacros, {
                      protein: BASE_MEAL.protein,
                      carbs: BASE_MEAL.carbs,
                    })}
                  </span>
                </div>
                <div className={styles.mealNumbers}>
                  <div className={styles.mealStat}>
                    <span className={styles.mealStatLabel}>{t(($) => $.nutrition.fat)}</span>
                    <span>
                      <span className={`${styles.figure} ${styles.mealStatVal}`}>
                        <RollingNumber
                          value={mealFat}
                          decimals={1}
                          active={nutritionReveal.revealed}
                          delay={320}
                          duration={860}
                        />
                      </span>
                      <span className={styles.unit}>g</span>
                    </span>
                  </div>
                  <div className={styles.mealStat}>
                    <span className={styles.mealStatLabel}>{t(($) => $.nutrition.calories)}</span>
                    <span>
                      <span className={`${styles.figure} ${styles.mealStatVal}`}>
                        <RollingNumber
                          value={mealKcal}
                          active={nutritionReveal.revealed}
                          delay={390}
                          duration={880}
                        />
                      </span>
                      <span className={styles.unit}>kcal</span>
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </article>

          {/* Right: Progress Hub (e1RM + Weight EMA & Adaptive TDEE) */}
          <article
            ref={progressReveal.ref}
            className={styles.progressPanel}
            aria-labelledby="progress-console-title"
            data-revealed={progressReveal.revealed ? 'true' : undefined}
          >
            <div className={styles.panelTop}>
              <h3 id="progress-console-title" className={styles.panelTitle}>
                {t(($) => $.nutrition.progressTitle)}
              </h3>
              <div className={styles.tabSwitch}>
                <SegmentedControl
                  label={t(($) => $.nutrition.progressSwitchLabel)}
                  variant="option"
                  value={progressTab}
                  onChange={(v) => setProgressTab(v as ProgressTab)}
                  options={[
                    { value: 'e1rm', label: t(($) => $.nutrition.tabs.e1rm) },
                    { value: 'tdee', label: t(($) => $.nutrition.tabs.tdee) },
                  ]}
                />
              </div>
            </div>

            <div key={progressTab} className={styles.progressBody}>
              {progressTab === 'e1rm' ? (
                <>
                  <div className={styles.chartControls}>
                    <span className={styles.readoutLabel}>{t(($) => $.nutrition.windowLabel)}</span>
                    <div
                      className={styles.pillGroup}
                      role="group"
                      aria-label={t(($) => $.nutrition.windowLabel)}
                    >
                      {(['30', '90', '180'] as const).map((range) => (
                        <button
                          key={range}
                          type="button"
                          className={styles.modePill}
                          aria-pressed={windowRange === range}
                          onClick={() => setWindowRange(range)}
                        >
                          {t(($) => $.nutrition.windows[range])}
                        </button>
                      ))}
                    </div>
                  </div>

                  <E1rmTrendChart
                    className={styles.embeddedChart}
                    points={activeSeries}
                    title={t(($) => $.nutrition.squatTitle)}
                    unitLabel={t(($) => $.nutrition.weightUnit)}
                    emptyLabel={t(($) => $.nutrition.e1rmEmpty)}
                    latestLabel={t(($) => $.nutrition.e1rmLatest)}
                    peakLabel={t(($) => $.nutrition.e1rmPeak)}
                    deltaLabel={t(($) => $.nutrition.e1rmDelta)}
                    ariaLabel={t(($) => $.nutrition.e1rmChartAria)}
                  />

                  <dl className={styles.trendHighlights}>
                    <div>
                      <dt>{t(($) => $.nutrition.e1rmBestWeight)}</dt>
                      <dd>
                        <strong className={`${styles.figure} ${styles.readoutMain}`}>
                          <RollingNumber
                            value={bestWeight}
                            decimals={1}
                            active={progressReveal.revealed}
                            delay={220}
                            duration={860}
                            format={formatMetricValue}
                          />
                        </strong>
                        <span className={styles.unit}>{t(($) => $.nutrition.weightUnit)}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>{t(($) => $.nutrition.e1rmBestVolume)}</dt>
                      <dd>
                        <strong className={`${styles.figure} ${styles.readoutMain}`}>
                          <RollingNumber
                            value={bestSetVolume}
                            decimals={1}
                            active={progressReveal.revealed}
                            delay={295}
                            duration={860}
                            format={formatMetricValue}
                          />
                        </strong>
                        <span className={styles.unit}>{t(($) => $.nutrition.weightUnit)}</span>
                      </dd>
                    </div>
                    <div>
                      <dt>{t(($) => $.nutrition.e1rmEffectiveSets)}</dt>
                      <dd>
                        <strong className={`${styles.figure} ${styles.readoutMain}`}>
                          <RollingNumber
                            value={effectiveSets}
                            active={progressReveal.revealed}
                            delay={370}
                            duration={860}
                          />
                        </strong>
                        <span className={styles.unit}>{t(($) => $.nutrition.setsUnit)}</span>
                      </dd>
                    </div>
                  </dl>
                </>
              ) : (
                <>
                  <div className={styles.chartStack}>
                    <WeightTrendChart
                      className={styles.embeddedChart}
                      points={weightPoints}
                      title={t(($) => $.nutrition.weightChartTitle)}
                      unitLabel={t(($) => $.nutrition.weightUnit)}
                      emptyLabel={t(($) => $.nutrition.weightEmpty)}
                      trendLabel={t(($) => $.nutrition.weightTrendLabel)}
                      rawLabel={t(($) => $.nutrition.weightRawLabel)}
                      deltaLabel={t(($) => $.nutrition.weightDeltaLabel)}
                      currentLabel={t(($) => $.nutrition.weightCurrentPoint)}
                      selectedLabel={t(($) => $.nutrition.weightSelectedPoint)}
                      selectedHint={t(($) => $.nutrition.weightSelectedHint)}
                      ariaLabel={t(($) => $.nutrition.emaChartAria)}
                    />
                    <p className={styles.oilNote}>{t(($) => $.nutrition.emaNote)}</p>
                  </div>

                  <div className={styles.tdeeSection}>
                    <div className={styles.tdeeHead}>
                      <h4 className={styles.tdeeTitle}>{t(($) => $.nutrition.tdeeLabel)}</h4>
                      <div className={styles.confidenceSignal}>
                        <svg className={styles.signalBars} viewBox="0 0 15 14" aria-hidden="true">
                          <rect
                            x={0}
                            y={8}
                            width={3}
                            height={6}
                            rx={1.5}
                            className={styles.signalBarActive}
                          />
                          <rect
                            x={6}
                            y={4}
                            width={3}
                            height={10}
                            rx={1.5}
                            className={styles.signalBarActive}
                          />
                          <rect
                            x={12}
                            y={0}
                            width={3}
                            height={14}
                            rx={1.5}
                            className={styles.signalBarActive}
                          />
                        </svg>
                        <span className={styles.confidenceText}>
                          {t(($) => $.nutrition.tdeeConfidence)}
                        </span>
                      </div>
                    </div>

                    <p className={styles.tdeeHeroFigure}>
                      <strong className={`${styles.figure} ${styles.tdeeValue}`}>
                        <RollingNumber
                          value={2540}
                          active={progressReveal.revealed}
                          delay={140}
                          duration={920}
                        />
                      </strong>
                      <span className={styles.unit}>kcal</span>
                    </p>

                    <div className={styles.scaleBlock}>
                      <svg className={styles.scaleSvg} viewBox="0 0 420 28" aria-hidden="true">
                        <line className={styles.scaleAxis} x1={12} y1={14} x2={408} y2={14} />
                        {CALIPER_TICKS.map((tick) => {
                          const x = 12 + (tick / 24) * 396
                          const major = tick % 6 === 0
                          return (
                            <line
                              key={tick}
                              className={major ? styles.scaleTickMajor : styles.scaleTickMinor}
                              x1={x}
                              y1={major ? 9 : 11.5}
                              x2={x}
                              y2={major ? 19 : 16.5}
                            />
                          )
                        })}
                        <rect
                          className={styles.scaleCalibrationSpan}
                          x={154.56}
                          y={12.5}
                          width={126.72}
                          height={3}
                          rx={1.5}
                        />
                        <circle className={styles.scaleFormulaMarker} cx={154.56} cy={14} r={4} />
                        <rect
                          className={styles.scaleTdeeNeedle}
                          x={279.53}
                          y={4}
                          width={3.5}
                          height={20}
                          rx={1.75}
                        />
                      </svg>
                      <div className={styles.scaleSummary}>
                        <span className={styles.scaleLegend}>
                          <span className={styles.markerDot} aria-hidden="true" />
                          {t(($) => $.nutrition.tdeePrior)}
                        </span>
                        <span className={styles.scaleLegendAccent}>
                          <span className={styles.markerNeedle} aria-hidden="true" />
                          {t(($) => $.nutrition.tdeeActual)}
                        </span>
                      </div>
                    </div>

                    <dl className={styles.tdeeSpecs}>
                      <div>
                        <dt>{t(($) => $.nutrition.tdeeDaysLabel)}</dt>
                        <dd>{t(($) => $.nutrition.tdeeDaysVal)}</dd>
                      </div>
                      <div>
                        <dt>{t(($) => $.nutrition.tdeeDiffLabel)}</dt>
                        <dd className={styles.tdeeDiffVal}>
                          +
                          <RollingNumber
                            value={160}
                            active={progressReveal.revealed}
                            delay={280}
                            duration={820}
                          />{' '}
                          kcal
                        </dd>
                      </div>
                      <div>
                        <dt>{t(($) => $.nutrition.weeklyReportLabel)}</dt>
                        <dd>{t(($) => $.nutrition.weeklyReportVal)}</dd>
                      </div>
                    </dl>
                  </div>
                </>
              )}
            </div>
          </article>
        </div>
      </div>
    </section>
  )
}
