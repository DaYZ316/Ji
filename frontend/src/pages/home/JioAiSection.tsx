import { type KeyboardEvent, useLayoutEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { JioIcon } from '@/shared/jio/JioIcon'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import styles from './JioAiSection.module.css'

type ScenarioKey = 'cycle' | 'meal' | 'workout' | 'recap'
type CyclePhase = 'base' | 'peak' | 'deload'
type OilTier = 'light' | 'normal' | 'heavy'
type WorkoutMode = 'nudge' | 'swap'
type SwapId = 'incline' | 'smith' | 'machine'
type MemoryId = 'gear' | 'joint' | 'pace'

const scenarioOrder: readonly ScenarioKey[] = ['cycle', 'meal', 'workout', 'recap']

const cycleDayLevels: Record<
  CyclePhase,
  readonly {
    key: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
    level: 0 | 1 | 2 | 3 | 4 | 5
  }[]
> = {
  base: [
    { key: 'mon', level: 4 },
    { key: 'tue', level: 4 },
    { key: 'wed', level: 0 },
    { key: 'thu', level: 4 },
    { key: 'fri', level: 3 },
    { key: 'sat', level: 0 },
    { key: 'sun', level: 0 },
  ],
  peak: [
    { key: 'mon', level: 5 },
    { key: 'tue', level: 5 },
    { key: 'wed', level: 0 },
    { key: 'thu', level: 5 },
    { key: 'fri', level: 4 },
    { key: 'sat', level: 0 },
    { key: 'sun', level: 0 },
  ],
  deload: [
    { key: 'mon', level: 2 },
    { key: 'tue', level: 2 },
    { key: 'wed', level: 0 },
    { key: 'thu', level: 2 },
    { key: 'fri', level: 1 },
    { key: 'sat', level: 0 },
    { key: 'sun', level: 0 },
  ],
}

export function JioAiSection() {
  const { t, i18n } = useTranslation('home')
  const headerReveal = useReveal<HTMLDivElement>()
  const [scenario, setScenario] = useState<ScenarioKey>('cycle')
  const [hovering, setHovering] = useState(false)
  const tabListRef = useRef<HTMLDivElement>(null)
  const indicatorRef = useRef<HTMLSpanElement>(null)
  const tabRefs = useRef<Record<ScenarioKey, HTMLButtonElement | null>>({
    cycle: null,
    meal: null,
    workout: null,
    recap: null,
  })
  const hasMountedRef = useRef(false)

  useLayoutEffect(() => {
    const tabList = tabListRef.current
    const indicator = indicatorRef.current
    if (!tabList || !indicator) return

    let rafId = 0
    const measure = () => {
      const activeButton = tabRefs.current[scenario]
      if (!activeButton) return
      indicator.style.setProperty('--tab-indicator-x', `${activeButton.offsetLeft}px`)
      indicator.style.setProperty('--tab-indicator-width', `${activeButton.offsetWidth}px`)
      indicator.dataset.ready = 'true'
    }

    measure()

    if (!hasMountedRef.current) {
      hasMountedRef.current = true
      rafId = window.requestAnimationFrame(() => {
        if (indicatorRef.current) {
          indicatorRef.current.dataset.animated = 'true'
        }
      })
    }

    const observer = new ResizeObserver(measure)
    observer.observe(tabList)
    for (const key of scenarioOrder) {
      const btn = tabRefs.current[key]
      if (btn) observer.observe(btn)
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId)
      observer.disconnect()
    }
  }, [scenario, i18n.language])

  const selectScenario = (next: ScenarioKey, options?: { focus?: boolean }) => {
    setScenario(next)
    const target = tabRefs.current[next]
    if (!target) return
    if (options?.focus) {
      target.focus()
    }
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
      behavior: reducedMotion ? 'auto' : 'smooth',
    })
  }

  const handleTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % scenarioOrder.length
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + scenarioOrder.length) % scenarioOrder.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = scenarioOrder.length - 1
    }

    if (nextIndex === null) return
    event.preventDefault()
    selectScenario(scenarioOrder[nextIndex], { focus: true })
  }

  const scenarioIndex = scenarioOrder.indexOf(scenario) + 1
  const counterText = String(scenarioIndex).padStart(2, '0')
  const totalText = String(scenarioOrder.length).padStart(2, '0')

  return (
    <section id="jio" className={styles.section} aria-labelledby="jio-title">
      <div className={styles.inner}>
        <div ref={headerReveal} className={styles.headerBlock}>
          <div className={styles.brandRow}>
            <JioIcon state={hovering ? 'streaming' : 'idle'} className={styles.jioAvatar} />
            <span className={styles.eyebrow}>{t(($) => $.jio.eyebrow)}</span>
          </div>
          <h2 id="jio-title" className={styles.heading}>
            {t(($) => $.jio.title)}
          </h2>
          <p className={styles.description}>{t(($) => $.jio.description)}</p>
        </div>

        <div
          className={styles.switcherWrap}
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => setHovering(false)}
        >
          <div className={styles.tabScroll}>
            <div
              ref={tabListRef}
              className={styles.tabList}
              role="tablist"
              aria-label={t(($) => $.jio.scenariosLabel)}
            >
              {scenarioOrder.map((key, index) => {
                const isActive = scenario === key
                return (
                  <button
                    key={key}
                    ref={(node) => {
                      tabRefs.current[key] = node
                    }}
                    id={`jio-tab-${key}`}
                    type="button"
                    role="tab"
                    className={styles.tabButton}
                    aria-selected={isActive}
                    aria-controls={`jio-panel-${key}`}
                    tabIndex={isActive ? 0 : -1}
                    onClick={() => selectScenario(key)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                  >
                    {t(($) => $.jio.scenarios[key].shortTab)}
                  </button>
                )
              })}
              <span ref={indicatorRef} className={styles.tabIndicator} aria-hidden="true" />
            </div>
          </div>
        </div>

        <div
          id={`jio-panel-${scenario}`}
          role="tabpanel"
          aria-labelledby={`jio-tab-${scenario}`}
          className={styles.monolith}
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => setHovering(false)}
        >
          <div key={scenario} className={styles.stageMain}>
            <div className={styles.narrativeCol}>
              <div className={styles.scenarioMeta}>
                <span className={styles.scenarioIndex}>{counterText}</span>
                <span className={styles.scenarioTotal}>/ {totalText}</span>
                <span className={styles.scenarioTabName}>
                  · {t(($) => $.jio.scenarios[scenario].tab)}
                </span>
              </div>
              <h3 className={styles.scenarioTitle}>{t(($) => $.jio.scenarios[scenario].title)}</h3>
              <p className={styles.scenarioLead}>{t(($) => $.jio.scenarios[scenario].lead)}</p>
              <p className={styles.footnote}>{t(($) => $.jio.scenarios[scenario].note)}</p>
            </div>

            <div className={styles.visualCanvas}>
              <div className={styles.canvasHead}>
                <span className={styles.canvasTitle}>
                  {t(($) => $.jio.visual[scenario].stageTitle)}
                </span>
                <span className={styles.previewTag}>{t(($) => $.previewLabel)}</span>
              </div>

              {scenario === 'cycle' && <CycleVisual />}
              {scenario === 'meal' && <MealVisual />}
              {scenario === 'workout' && <WorkoutVisual />}
              {scenario === 'recap' && <RecapVisual />}
            </div>
          </div>

          <div key={`specs-${scenario}`} className={styles.specRunway}>
            <div className={styles.specCell}>
              <span className={styles.specLabel}>
                {t(($) => $.jio.scenarios[scenario].row1Label)}
              </span>
              <p className={styles.specValue}>{t(($) => $.jio.scenarios[scenario].row1Value)}</p>
            </div>
            <div className={styles.specCell}>
              <span className={styles.specLabel}>
                {t(($) => $.jio.scenarios[scenario].row2Label)}
              </span>
              <p className={styles.specValue}>{t(($) => $.jio.scenarios[scenario].row2Value)}</p>
            </div>
            <div className={styles.specCell}>
              <span className={styles.specLabel}>
                {t(($) => $.jio.scenarios[scenario].row3Label)}
              </span>
              <p className={styles.specValue}>{t(($) => $.jio.scenarios[scenario].row3Value)}</p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function CycleVisual() {
  const { t } = useTranslation('home')
  const [phase, setPhase] = useState<CyclePhase>('base')
  const phases: readonly CyclePhase[] = ['base', 'peak', 'deload']
  const days = cycleDayLevels[phase]

  return (
    <div className={styles.visualBody}>
      <div
        className={styles.pillBar}
        role="group"
        aria-label={t(($) => $.jio.visual.cycle.phaseLabel)}
      >
        {phases.map((item) => (
          <button
            key={item}
            type="button"
            className={styles.pillBtn}
            aria-pressed={phase === item}
            onClick={() => setPhase(item)}
          >
            {t(($) => $.jio.visual.cycle.phases[item].label)}
          </button>
        ))}
      </div>

      <div className={styles.weekColumns}>
        {days.map(({ key, level }) => {
          const isRest = level === 0
          return (
            <div key={key} className={styles.dayColumn} data-rest={isRest}>
              <div className={styles.barTrack} aria-hidden="true">
                <span className={styles.barFill} data-level={level} />
              </div>
              <span className={styles.dayLabel}>{t(($) => $.jio.visual.cycle.days[key].day)}</span>
              <span className={styles.dayFocus}>
                {t(($) => $.jio.visual.cycle.days[key].focus)}
              </span>
              <span className={styles.dayRir}>
                {isRest ? '—' : t(($) => $.jio.visual.cycle.phases[phase].rir)}
              </span>
            </div>
          )
        })}
      </div>

      <div className={styles.volumeStrip}>
        <div className={styles.volumeMetrics}>
          <div className={styles.volumeItem}>
            <span className={styles.volumeLabel}>{t(($) => $.jio.visual.cycle.muscles.chest)}</span>
            <span className={styles.volumeReadout}>
              <span className={styles.sportFigure}>
                {t(($) => $.jio.visual.cycle.phases[phase].chest)}
              </span>
              <span className={styles.sportUnit}>{t(($) => $.jio.visual.cycle.muscles.unit)}</span>
            </span>
          </div>
          <div className={styles.volumeItem}>
            <span className={styles.volumeLabel}>{t(($) => $.jio.visual.cycle.muscles.back)}</span>
            <span className={styles.volumeReadout}>
              <span className={styles.sportFigure}>
                {t(($) => $.jio.visual.cycle.phases[phase].back)}
              </span>
              <span className={styles.sportUnit}>{t(($) => $.jio.visual.cycle.muscles.unit)}</span>
            </span>
          </div>
          <div className={styles.volumeItem}>
            <span className={styles.volumeLabel}>{t(($) => $.jio.visual.cycle.muscles.legs)}</span>
            <span className={styles.volumeReadout}>
              <span className={styles.sportFigure}>
                {t(($) => $.jio.visual.cycle.phases[phase].legs)}
              </span>
              <span className={styles.sportUnit}>{t(($) => $.jio.visual.cycle.muscles.unit)}</span>
            </span>
          </div>
        </div>
        <span className={styles.statusChip}>
          {t(($) => $.jio.visual.cycle.phases[phase].status)}
        </span>
      </div>
    </div>
  )
}

function MealVisual() {
  const { t } = useTranslation('home')
  const [oil, setOil] = useState<OilTier>('normal')
  const oils: readonly OilTier[] = ['light', 'normal', 'heavy']

  const eggKcal =
    oil === 'light'
      ? t(($) => $.jio.visual.meal.items.egg.kcalLight)
      : oil === 'heavy'
        ? t(($) => $.jio.visual.meal.items.egg.kcalHeavy)
        : t(($) => $.jio.visual.meal.items.egg.kcalNormal)

  return (
    <div className={styles.visualBody}>
      <div className={styles.promptBubble}>
        <p className={styles.promptText}>{t(($) => $.jio.visual.meal.promptText)}</p>
        <span className={styles.privacyChip}>
          <ShieldIcon />
          <span>{t(($) => $.jio.visual.meal.privacyTag)}</span>
        </span>
      </div>

      <div className={styles.mealCard}>
        <div className={styles.mealCardTop}>
          <div
            className={styles.pillBar}
            role="group"
            aria-label={t(($) => $.jio.visual.meal.oilLabel)}
          >
            {oils.map((tier) => (
              <button
                key={tier}
                type="button"
                className={styles.pillBtn}
                aria-pressed={oil === tier}
                onClick={() => setOil(tier)}
              >
                {t(($) => $.jio.visual.meal.oils[tier])}
              </button>
            ))}
          </div>
          <span className={styles.confirmLabel}>{t(($) => $.jio.visual.meal.confirmHint)}</span>
        </div>

        <div className={styles.ingredientList}>
          <div className={styles.ingredientRow}>
            <div>
              <span className={styles.ingredientName}>
                {t(($) => $.jio.visual.meal.items.rice.name)}
              </span>
              <span className={styles.ingredientPortion}>
                {t(($) => $.jio.visual.meal.items.rice.portion)}
              </span>
            </div>
            <span className={styles.ingredientKcal}>
              <span className={styles.sportFigureSmall}>
                {t(($) => $.jio.visual.meal.items.rice.kcal)}
              </span>{' '}
              <span className={styles.unitSmall}>{t(($) => $.jio.visual.meal.kcalUnit)}</span>
            </span>
          </div>

          <div className={styles.ingredientRow}>
            <div>
              <span className={styles.ingredientName}>
                {t(($) => $.jio.visual.meal.items.egg.name)}
              </span>
              <span className={styles.ingredientPortion}>
                {t(($) => $.jio.visual.meal.items.egg.portion)}
              </span>
            </div>
            <span className={styles.ingredientKcal}>
              <span className={styles.sportFigureSmall}>{eggKcal}</span>{' '}
              <span className={styles.unitSmall}>{t(($) => $.jio.visual.meal.kcalUnit)}</span>
            </span>
          </div>

          <div className={styles.ingredientRow}>
            <div>
              <span className={styles.ingredientName}>
                {t(($) => $.jio.visual.meal.items.chicken.name)}
              </span>
              <span className={styles.ingredientPortion}>
                {t(($) => $.jio.visual.meal.items.chicken.portion)}
              </span>
            </div>
            <span className={styles.ingredientKcal}>
              <span className={styles.sportFigureSmall}>
                {t(($) => $.jio.visual.meal.items.chicken.kcal)}
              </span>{' '}
              <span className={styles.unitSmall}>{t(($) => $.jio.visual.meal.kcalUnit)}</span>
            </span>
          </div>
        </div>

        <div className={styles.mealTotalBar}>
          <span className={styles.mealTotalFigure}>
            <span className={styles.sportFigure}>{t(($) => $.jio.visual.meal.totals[oil])}</span>
            <span className={styles.sportUnit}>{t(($) => $.jio.visual.meal.kcalUnit)}</span>
          </span>
          <span className={styles.mealMacros}>{t(($) => $.jio.visual.meal.macros[oil])}</span>
        </div>
      </div>
    </div>
  )
}

function WorkoutVisual() {
  const { t } = useTranslation('home')
  const [mode, setMode] = useState<WorkoutMode>('nudge')
  const [applied, setApplied] = useState(false)
  const [selectedSwap, setSelectedSwap] = useState<SwapId>('incline')

  const swapIds: readonly SwapId[] = ['incline', 'smith', 'machine']

  return (
    <div className={styles.visualBody}>
      <div
        className={styles.pillBar}
        role="group"
        aria-label={t(($) => $.jio.visual.workout.modeLabel)}
      >
        <button
          type="button"
          className={styles.pillBtn}
          aria-pressed={mode === 'nudge'}
          onClick={() => setMode('nudge')}
        >
          {t(($) => $.jio.visual.workout.modes.nudge)}
        </button>
        <button
          type="button"
          className={styles.pillBtn}
          aria-pressed={mode === 'swap'}
          onClick={() => setMode('swap')}
        >
          {t(($) => $.jio.visual.workout.modes.swap)}
        </button>
      </div>

      {mode === 'nudge' ? (
        <div className={styles.workoutStack}>
          <div className={styles.setPreviewRow}>
            <span className={styles.setPreviewMeta}>
              {t(($) => $.jio.visual.workout.set3Label)}
            </span>
            <span className={styles.setPreviewValue}>
              {t(($) => $.jio.visual.workout.set3Value)}
            </span>
            <span className={styles.rpeBadge}>{t(($) => $.jio.visual.workout.set3Rpe)}</span>
          </div>

          <div className={styles.setPreviewRow} data-upcoming="true">
            <span className={styles.setPreviewMeta}>
              {t(($) => $.jio.visual.workout.set4Label)}
            </span>
            <span className={styles.setPreviewValue} data-applied={applied}>
              {applied
                ? t(($) => $.jio.visual.workout.set4Applied)
                : t(($) => $.jio.visual.workout.set4Default)}
            </span>
          </div>

          <div className={styles.nudgeBanner}>
            <div className={styles.nudgeCopy}>
              <span className={styles.nudgeTag}>{t(($) => $.jio.visual.workout.nudgeLabel)}</span>
              <p className={styles.nudgeText}>{t(($) => $.jio.visual.workout.nudgeText)}</p>
            </div>
            <button
              type="button"
              className={styles.applyAction}
              aria-pressed={applied}
              onClick={() => setApplied((prev) => !prev)}
            >
              {applied
                ? t(($) => $.jio.visual.workout.appliedBtn)
                : t(($) => $.jio.visual.workout.applyBtn)}
            </button>
          </div>
        </div>
      ) : (
        <div className={styles.workoutStack}>
          <span className={styles.swapHeading}>{t(($) => $.jio.visual.workout.swapPrompt)}</span>
          <div className={styles.swapList}>
            {swapIds.map((id) => (
              <button
                key={id}
                type="button"
                className={styles.swapOptionBtn}
                aria-pressed={selectedSwap === id}
                onClick={() => setSelectedSwap(id)}
              >
                <span className={styles.swapName}>
                  {t(($) => $.jio.visual.workout.swapOptions[id].name)}
                </span>
                <span className={styles.swapMeta}>
                  {t(($) => $.jio.visual.workout.swapOptions[id].muscle)} ·{' '}
                  {t(($) => $.jio.visual.workout.swapOptions[id].load)}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <p className={styles.protectNote}>{t(($) => $.jio.visual.workout.protectNote)}</p>
    </div>
  )
}

function RecapVisual() {
  const { t } = useTranslation('home')
  const [enabledMemories, setEnabledMemories] = useState<Record<MemoryId, boolean>>({
    gear: true,
    joint: true,
    pace: true,
  })

  const memoryIds: readonly MemoryId[] = ['gear', 'joint', 'pace']

  const toggleMemory = (id: MemoryId) => {
    setEnabledMemories((prev) => ({ ...prev, [id]: !prev[id] }))
  }

  return (
    <div className={styles.visualBody}>
      <div className={styles.recapCard}>
        <div className={styles.recapTop}>
          <JioIcon state="idle" active={false} className={styles.recapJioIcon} />
          <span className={styles.recapTag}>{t(($) => $.jio.visual.recap.recapTag)}</span>
        </div>
        <p className={styles.recapQuote}>{t(($) => $.jio.visual.recap.recapQuote)}</p>
        <div className={styles.recapMetrics}>
          <div className={styles.recapMetric}>
            <span className={styles.sportFigure}>
              {t(($) => $.jio.visual.recap.metricSetsValue)}
            </span>
            <span className={styles.recapMetricLabel}>
              {t(($) => $.jio.visual.recap.metricSetsLabel)}
            </span>
          </div>
          <div className={styles.recapMetric}>
            <span className={styles.sportFigure}>
              {t(($) => $.jio.visual.recap.metricTimeValue)}
            </span>
            <span className={styles.recapMetricLabel}>
              {t(($) => $.jio.visual.recap.metricTimeLabel)}
            </span>
          </div>
          <div className={styles.recapMetric}>
            <span className={styles.sportFigure}>{t(($) => $.jio.visual.recap.metricPrValue)}</span>
            <span className={styles.recapMetricLabel}>
              {t(($) => $.jio.visual.recap.metricPrLabel)}
            </span>
          </div>
        </div>
      </div>

      <div className={styles.memoryGroup}>
        <span className={styles.memoryHeading}>{t(($) => $.jio.visual.recap.memoryHeading)}</span>
        <div className={styles.memoryList}>
          {memoryIds.map((id) => {
            const enabled = enabledMemories[id]
            return (
              <button
                key={id}
                type="button"
                className={styles.memoryRowBtn}
                aria-pressed={enabled}
                onClick={() => toggleMemory(id)}
              >
                <span className={styles.memoryText}>
                  <span className={styles.memoryKey}>
                    {t(($) => $.jio.visual.recap.memories[id].key)}
                  </span>
                  <span className={styles.memoryValue}>
                    {t(($) => $.jio.visual.recap.memories[id].value)}
                  </span>
                </span>
                <span className={styles.memoryState}>
                  {enabled
                    ? t(($) => $.jio.visual.recap.memoryEnabled)
                    : t(($) => $.jio.visual.recap.memoryPaused)}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function ShieldIcon() {
  return (
    <svg
      className={styles.shieldIcon}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M8 1.8 3 3.8v3.7c0 3.2 2.1 5.6 5 6.7 2.9-1.1 5-3.5 5-6.7V3.8L8 1.8Z" />
      <path d="m6 8.1 1.4 1.4 2.8-2.9" />
    </svg>
  )
}
