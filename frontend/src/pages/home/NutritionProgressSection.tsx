import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import styles from './NutritionProgressSection.module.css'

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

const e1rmSeries: Record<
  WindowRange,
  readonly { date: string; weight: number; reps: number; e1rm: number }[]
> = {
  '30': [
    { date: '11-01', weight: 105, reps: 5, e1rm: 122.5 },
    { date: '11-06', weight: 107.5, reps: 5, e1rm: 125.4 },
    { date: '11-11', weight: 110, reps: 5, e1rm: 128.3 },
    { date: '11-16', weight: 110, reps: 6, e1rm: 132.0 },
    { date: '11-21', weight: 112.5, reps: 6, e1rm: 135.0 },
    { date: '11-25', weight: 115, reps: 6, e1rm: 138.0 },
  ],
  '90': [
    { date: '09-05', weight: 92.5, reps: 5, e1rm: 107.9 },
    { date: '09-22', weight: 97.5, reps: 5, e1rm: 113.8 },
    { date: '10-10', weight: 102.5, reps: 5, e1rm: 119.6 },
    { date: '10-28', weight: 105, reps: 6, e1rm: 126.0 },
    { date: '11-12', weight: 110, reps: 6, e1rm: 132.0 },
    { date: '11-25', weight: 115, reps: 6, e1rm: 138.0 },
  ],
  '180': [
    { date: '06-15', weight: 80, reps: 5, e1rm: 93.3 },
    { date: '07-20', weight: 87.5, reps: 5, e1rm: 102.1 },
    { date: '08-25', weight: 92.5, reps: 5, e1rm: 107.9 },
    { date: '09-30', weight: 100, reps: 5, e1rm: 116.7 },
    { date: '10-30', weight: 107.5, reps: 6, e1rm: 129.0 },
    { date: '11-25', weight: 115, reps: 6, e1rm: 138.0 },
  ],
}

const weightPoints = [
  { date: '11-01', actual: 74.2, ema: 74.2 },
  { date: '11-05', actual: 73.6, ema: 74.08 },
  { date: '11-10', actual: 73.9, ema: 74.04 },
  { date: '11-15', actual: 73.3, ema: 73.89 },
  { date: '11-20', actual: 73.0, ema: 73.71 },
  { date: '11-25', actual: 72.7, ema: 73.51 },
] as const

const RING_RADIUS = 56
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS
const TICK_ANGLES = Array.from({ length: 36 }, (_, i) => i * 10)

export function NutritionProgressSection() {
  const { t } = useTranslation('home')
  const headerReveal = useReveal<HTMLDivElement>()

  const [trainingLoad, setTrainingLoad] = useState<TrainingLoad>('moderate')
  const [oilTier, setOilTier] = useState<OilTier>('normal')
  const [progressTab, setProgressTab] = useState<ProgressTab>('e1rm')
  const [windowRange, setWindowRange] = useState<WindowRange>('90')
  const [selectedPointIndex, setSelectedPointIndex] = useState<number>(5)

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
  const ringOffset = RING_CIRCUMFERENCE * (1 - ringRatio)
  const tipAngle = -Math.PI / 2 + ringRatio * Math.PI * 2
  const tipX = 76 + RING_RADIUS * Math.cos(tipAngle)
  const tipY = 76 + RING_RADIUS * Math.sin(tipAngle)

  const proteinPct = Math.min(100, Math.round((consumedProtein / targetProtein) * 100))
  const carbsPct = Math.min(100, Math.round((consumedCarbs / targetCarbs) * 100))
  const fatPct = Math.min(100, Math.round((consumedFat / targetFat) * 100))

  useEffect(() => {
    proteinFillRef.current?.style.setProperty('--macro-pct', `${proteinPct}%`)
    carbsFillRef.current?.style.setProperty('--macro-pct', `${carbsPct}%`)
    fatFillRef.current?.style.setProperty('--macro-pct', `${fatPct}%`)
  }, [proteinPct, carbsPct, fatPct])

  // E1RM Chart geometry
  const activeSeries = e1rmSeries[windowRange]
  const clampedIndex = Math.min(selectedPointIndex, activeSeries.length - 1)
  const activePoint = activeSeries[clampedIndex]
  const minVal = Math.min(...activeSeries.map((p) => p.e1rm)) - 4
  const maxVal = Math.max(...activeSeries.map((p) => p.e1rm)) + 4
  const chartW = 460
  const chartH = 180
  const padX = 20
  const padY = 20
  const e1rmCoords = activeSeries.map((p, idx) => {
    const x = padX + (idx / (activeSeries.length - 1)) * (chartW - padX * 2)
    const y = padY + ((maxVal - p.e1rm) / (maxVal - minVal)) * (chartH - padY * 2)
    return { x, y, ...p }
  })
  const linePath = e1rmCoords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`)
    .join(' ')
  const areaPath = `${linePath} L${e1rmCoords[e1rmCoords.length - 1].x.toFixed(1)},${chartH - padY} L${e1rmCoords[0].x.toFixed(1)},${chartH - padY} Z`
  const activeCoord = e1rmCoords[clampedIndex]

  // Weight EMA Chart geometry
  const wMin = 72.2
  const wMax = 74.6
  const wCoords = weightPoints.map((p, idx) => {
    const x = padX + (idx / (weightPoints.length - 1)) * (chartW - padX * 2)
    const yActual = padY + ((wMax - p.actual) / (wMax - wMin)) * (chartH - padY * 2)
    const yEma = padY + ((wMax - p.ema) / (wMax - wMin)) * (chartH - padY * 2)
    return { x, yActual, yEma, ...p }
  })
  const emaPath = wCoords
    .map((pt, i) => `${i === 0 ? 'M' : 'L'}${pt.x.toFixed(1)},${pt.yEma.toFixed(1)}`)
    .join(' ')

  return (
    <section id="nutrition" className={styles.section} aria-labelledby="nutrition-title">
      <div className={styles.inner}>
        <div ref={headerReveal} className={styles.sectionHeader}>
          <div className={styles.headerCopy}>
            <span className={styles.eyebrow}>
              <span className={styles.eyebrowDot} aria-hidden="true" />
              {t(($) => $.nutrition.eyebrow)}
            </span>
            <h2 id="nutrition-title" className={styles.heading}>
              {t(($) => $.nutrition.title)}
            </h2>
            <p className={styles.description}>{t(($) => $.nutrition.description)}</p>
          </div>
          <span className={styles.caption}>{t(($) => $.previewLabel)}</span>
        </div>

        <div className={styles.stageGrid}>
          {/* Left: Nutrition + Training-Day Bonus + Oil Tier Lab */}
          <article className={styles.nutritionPanel} aria-labelledby="nutrition-console-title">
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
                  <circle cx={tipX} cy={tipY} r="4" fill="var(--surface)" />
                </svg>
                <div className={styles.ringCenter}>
                  <span className={styles.ringLabel}>{t(($) => $.nutrition.consumedLabel)}</span>
                  <span className={`${styles.figure} ${styles.ringValue}`}>
                    <AnimatedNumber value={consumedKcal} duration={360} fromZero={false} />
                  </span>
                  <span className={styles.ringLabel}>
                    / {targetKcal} <span className={styles.unit}>kcal</span>
                  </span>
                </div>
              </div>

              <div className={styles.macroList}>
                <div className={styles.macroRow}>
                  <div className={styles.macroText}>
                    <span>{t(($) => $.nutrition.protein)}</span>
                    <span>
                      {consumedProtein} / {targetProtein} g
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
                      {consumedCarbs} / {targetCarbs} g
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
                      {consumedFat} / {targetFat} g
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
                <span className={styles.privacyTag}>{t(($) => $.nutrition.noImageTag)}</span>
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
                        <AnimatedNumber
                          value={mealFat}
                          decimals={1}
                          duration={300}
                          fromZero={false}
                        />
                      </span>
                      <span className={styles.unit}>g</span>
                    </span>
                  </div>
                  <div className={styles.mealStat}>
                    <span className={styles.mealStatLabel}>{t(($) => $.nutrition.calories)}</span>
                    <span>
                      <span className={`${styles.figure} ${styles.mealStatVal}`}>
                        <AnimatedNumber value={mealKcal} duration={300} fromZero={false} />
                      </span>
                      <span className={styles.unit}>kcal</span>
                    </span>
                  </div>
                </div>
              </div>
              <p className={styles.oilNote}>{t(($) => $.nutrition.oilNote)}</p>
            </div>
          </article>

          {/* Right: Progress Hub (e1RM + Weight EMA & Adaptive TDEE) */}
          <article className={styles.progressPanel} aria-labelledby="progress-console-title">
            <div className={styles.panelTop}>
              <h3 id="progress-console-title" className={styles.panelTitle}>
                {t(($) => $.nutrition.progressTitle)}
              </h3>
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

            {progressTab === 'e1rm' ? (
              <>
                <div className={styles.chartHeader}>
                  <div className={styles.chartReadout}>
                    <div className={styles.readoutBlock}>
                      <span className={styles.readoutLabel}>
                        {t(($) => $.nutrition.squatTitle)} · {activePoint.date}
                      </span>
                      <span>
                        <span className={`${styles.figure} ${styles.readoutMain}`}>
                          <AnimatedNumber
                            value={activePoint.e1rm}
                            decimals={1}
                            duration={280}
                            fromZero={false}
                          />
                        </span>
                        <span className={styles.unit}>kg e1rm</span>
                      </span>
                    </div>
                    <div className={styles.readoutBlock}>
                      <span className={styles.readoutLabel}>
                        {t(($) => $.nutrition.actualSetLabel)}
                      </span>
                      <span>
                        <span className={`${styles.figure} ${styles.readoutMain}`}>
                          {activePoint.weight} × {activePoint.reps}
                        </span>
                      </span>
                    </div>
                  </div>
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
                        onClick={() => {
                          setWindowRange(range)
                          setSelectedPointIndex(5)
                        }}
                      >
                        {t(($) => $.nutrition.windows[range])}
                      </button>
                    ))}
                  </div>
                </div>

                <div className={styles.chartBox}>
                  <svg
                    className={styles.chartSvg}
                    viewBox={`0 0 ${chartW} ${chartH}`}
                    aria-label={t(($) => $.nutrition.e1rmChartAria)}
                  >
                    {[0.25, 0.5, 0.75].map((ratio) => (
                      <line
                        key={ratio}
                        className={styles.gridLine}
                        x1={padX}
                        y1={padY + ratio * (chartH - padY * 2)}
                        x2={chartW - padX}
                        y2={padY + ratio * (chartH - padY * 2)}
                      />
                    ))}
                    <path className={styles.trendArea} d={areaPath} />
                    <path className={styles.trendLine} d={linePath} />
                    <line
                      className={styles.crosshair}
                      x1={activeCoord.x}
                      y1={padY}
                      x2={activeCoord.x}
                      y2={chartH - padY}
                    />
                    {e1rmCoords.map((pt, idx) => (
                      <g key={pt.date}>
                        <circle
                          className={styles.pointDot}
                          cx={pt.x}
                          cy={pt.y}
                          r={idx === clampedIndex ? 6 : 4}
                          data-selected={idx === clampedIndex}
                        />
                        <circle
                          className={styles.pointHit}
                          cx={pt.x}
                          cy={pt.y}
                          r={18}
                          onPointerEnter={() => setSelectedPointIndex(idx)}
                          onClick={() => setSelectedPointIndex(idx)}
                        />
                      </g>
                    ))}
                  </svg>
                  <div className={styles.pointSelectorRow}>
                    {activeSeries.map((pt, idx) => (
                      <button
                        key={pt.date}
                        type="button"
                        className={styles.pointDateBtn}
                        aria-pressed={idx === clampedIndex}
                        onClick={() => setSelectedPointIndex(idx)}
                      >
                        {pt.date}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            ) : (
              <>
                <div className={styles.chartBox}>
                  <svg
                    className={styles.chartSvg}
                    viewBox={`0 0 ${chartW} ${chartH}`}
                    aria-label={t(($) => $.nutrition.emaChartAria)}
                  >
                    {[0.25, 0.5, 0.75].map((ratio) => (
                      <line
                        key={ratio}
                        className={styles.gridLine}
                        x1={padX}
                        y1={padY + ratio * (chartH - padY * 2)}
                        x2={chartW - padX}
                        y2={padY + ratio * (chartH - padY * 2)}
                      />
                    ))}
                    <path className={styles.trendLine} d={emaPath} />
                    {wCoords.map((pt) => (
                      <g key={pt.date}>
                        <circle className={styles.scatterDot} cx={pt.x} cy={pt.yActual} r="3.5" />
                        <circle className={styles.pointDot} cx={pt.x} cy={pt.yEma} r="4.5" />
                      </g>
                    ))}
                  </svg>
                  <p className={styles.oilNote}>{t(($) => $.nutrition.emaNote)}</p>
                </div>

                <div className={styles.tdeeBox}>
                  <div className={styles.tdeeTop}>
                    <div>
                      <span className={styles.readoutLabel}>{t(($) => $.nutrition.tdeeLabel)}</span>
                      <div>
                        <span className={`${styles.figure} ${styles.readoutMain}`}>2540</span>
                        <span className={styles.unit}>kcal</span>
                      </div>
                    </div>
                    <span className={styles.confidenceTag}>
                      {t(($) => $.nutrition.tdeeConfidence)}
                    </span>
                  </div>

                  <svg className={styles.vernierSvg} viewBox="0 0 420 58" aria-hidden="true">
                    <line className={styles.vernierTrack} x1="20" y1="28" x2="400" y2="28" />
                    {[20, 96, 172, 248, 324, 400].map((x) => (
                      <line key={x} className={styles.vernierTick} x1={x} y1="22" x2={x} y2="34" />
                    ))}
                    <circle className={styles.vernierPrior} cx="185" cy="28" r="5" />
                    <text className={styles.vernierText} x="185" y="14" textAnchor="middle">
                      {t(($) => $.nutrition.tdeePrior)}
                    </text>
                    <circle className={styles.vernierAdaptive} cx="285" cy="28" r="6" />
                    <text className={styles.vernierAccentText} x="285" y="50" textAnchor="middle">
                      {t(($) => $.nutrition.tdeeActual)}
                    </text>
                  </svg>

                  <div className={styles.tdeeSpecs}>
                    <div className={styles.tdeeSpecItem}>
                      <span className={styles.readoutLabel}>
                        {t(($) => $.nutrition.tdeeDaysLabel)}
                      </span>
                      <strong>{t(($) => $.nutrition.tdeeDaysVal)}</strong>
                    </div>
                    <div className={styles.tdeeSpecItem}>
                      <span className={styles.readoutLabel}>
                        {t(($) => $.nutrition.tdeeDiffLabel)}
                      </span>
                      <strong>+160 kcal</strong>
                    </div>
                    <div className={styles.tdeeSpecItem}>
                      <span className={styles.readoutLabel}>
                        {t(($) => $.nutrition.weeklyReportLabel)}
                      </span>
                      <strong>{t(($) => $.nutrition.weeklyReportVal)}</strong>
                    </div>
                  </div>
                </div>
              </>
            )}
          </article>
        </div>
      </div>
    </section>
  )
}
