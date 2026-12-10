import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { JioIcon } from '@/shared/jio/JioIcon'
import { Button } from '@/shared/ui/Button'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { Switch } from '@/shared/ui/Switch'
import { RollingNumber } from './HomeMotion'
import { HomeSectionHeader } from './HomeSectionHeader'
import styles from './JioAiSection.module.css'
import { useHomeReveal } from './useHomeReveal'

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
  const { t } = useTranslation('home')
  const { ref: headerRevealRef, revealed: headerRevealed } = useHomeReveal<HTMLDivElement>()
  const { ref: switcherRevealRef, revealed: switcherRevealed } = useHomeReveal<HTMLDivElement>()
  const { ref: stageRevealRef, revealed: stageRevealed } = useHomeReveal<HTMLDivElement>()
  const [scenario, setScenario] = useState<ScenarioKey>('cycle')
  const [hovering, setHovering] = useState(false)

  const scenarioIndex = scenarioOrder.indexOf(scenario) + 1
  const counterText = String(scenarioIndex).padStart(2, '0')
  const totalText = String(scenarioOrder.length).padStart(2, '0')

  const scenarioOptions = scenarioOrder.map((key) => ({
    value: key,
    label: t(($) => $.jio.scenarios[key].shortTab),
    icon: <ScenarioIcon kind={key} />,
  }))

  return (
    <section id="jio" className={styles.section} aria-labelledby="jio-title">
      <div className={styles.inner}>
        <HomeSectionHeader
          step={4}
          align="center"
          size="display"
          headerRef={headerRevealRef}
          revealed={headerRevealed}
          icon={<JioIcon state={hovering ? 'streaming' : 'idle'} className={styles.jioAvatar} />}
          label={t(($) => $.jio.eyebrow)}
          headingId="jio-title"
          headingStepMs={26}
          headingMaxSpanMs={460}
          headingSegments={[{ text: t(($) => $.jio.title) }]}
          description={t(($) => $.jio.description)}
          className={styles.sectionHeader}
        />

        <div
          ref={switcherRevealRef}
          className={styles.switcherWrap}
          data-revealed={switcherRevealed ? 'true' : undefined}
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => setHovering(false)}
        >
          <SegmentedControl
            label={t(($) => $.jio.scenariosLabel)}
            variant="option"
            value={scenario}
            onChange={(value) => setScenario(value as ScenarioKey)}
            options={scenarioOptions}
          />
        </div>

        <div
          ref={stageRevealRef}
          className={styles.monolith}
          data-revealed={stageRevealed ? 'true' : undefined}
          onPointerEnter={() => setHovering(true)}
          onPointerLeave={() => setHovering(false)}
        >
          <div key={scenario} className={styles.stageMain}>
            <div className={styles.narrativeCol}>
              <div className={styles.scenarioMeta}>
                <span className={styles.scenarioIndex}>
                  <RollingNumber
                    value={counterText}
                    active={stageRevealed}
                    delay={100}
                    duration={680}
                    spin={false}
                  />
                </span>
                <span className={styles.scenarioTotal}>/ {totalText}</span>
                <span className={styles.scenarioTabName}>
                  · {t(($) => $.jio.scenarios[scenario].tab)}
                </span>
              </div>
              <h3 className={styles.scenarioTitle}>{t(($) => $.jio.scenarios[scenario].title)}</h3>
              <p className={styles.scenarioLead}>
                <GlossaryText text={t(($) => $.jio.scenarios[scenario].lead)} />
              </p>
              <p className={styles.footnote}>
                <GlossaryText text={t(($) => $.jio.scenarios[scenario].note)} />
              </p>
            </div>

            <div className={styles.visualCanvas}>
              <div className={styles.canvasHead}>
                <span className={styles.canvasTitle}>
                  {t(($) => $.jio.visual[scenario].stageTitle)}
                </span>
                <span className={styles.previewTag}>{t(($) => $.previewLabel)}</span>
              </div>

              {scenario === 'cycle' && <CycleVisual revealed={stageRevealed} />}
              {scenario === 'meal' && <MealVisual revealed={stageRevealed} />}
              {scenario === 'workout' && <WorkoutVisual />}
              {scenario === 'recap' && <RecapVisual revealed={stageRevealed} />}
            </div>
          </div>

          <div key={`specs-${scenario}`} className={styles.specRunway}>
            <div className={styles.specCell}>
              <span className={styles.specLabel}>
                {t(($) => $.jio.scenarios[scenario].row1Label)}
              </span>
              <p className={styles.specValue}>
                <GlossaryText text={t(($) => $.jio.scenarios[scenario].row1Value)} />
              </p>
            </div>
            <div className={styles.specCell}>
              <span className={styles.specLabel}>
                {t(($) => $.jio.scenarios[scenario].row2Label)}
              </span>
              <p className={styles.specValue}>
                <GlossaryText text={t(($) => $.jio.scenarios[scenario].row2Value)} />
              </p>
            </div>
            <div className={styles.specCell}>
              <span className={styles.specLabel}>
                {t(($) => $.jio.scenarios[scenario].row3Label)}
              </span>
              <p className={styles.specValue}>
                <GlossaryText text={t(($) => $.jio.scenarios[scenario].row3Value)} />
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}

function CycleVisual({ revealed }: { revealed: boolean }) {
  const { t } = useTranslation('home')
  const [phase, setPhase] = useState<CyclePhase>('base')
  const phases: readonly CyclePhase[] = ['base', 'peak', 'deload']
  const days = cycleDayLevels[phase]

  const chestSets = t(($) => $.jio.visual.cycle.phases[phase].chest)
  const backSets = t(($) => $.jio.visual.cycle.phases[phase].back)
  const legsSets = t(($) => $.jio.visual.cycle.phases[phase].legs)

  return (
    <div className={styles.visualBody}>
      <div className={styles.controlRow}>
        <div className={styles.segmentControl}>
          <SegmentedControl
            label={t(($) => $.jio.visual.cycle.phaseLabel)}
            variant="option"
            value={phase}
            onChange={(value) => setPhase(value as CyclePhase)}
            options={phases.map((item) => ({
              value: item,
              label: t(($) => $.jio.visual.cycle.phases[item].label),
            }))}
          />
        </div>
        <span className={styles.statusText} data-deload={phase === 'deload' || undefined}>
          <GlossaryText text={t(($) => $.jio.visual.cycle.phases[phase].status)} />
        </span>
      </div>

      <div className={styles.weekColumns}>
        {days.map(({ key, level }) => {
          const isRest = level === 0
          return (
            <div key={key} className={styles.dayColumn} data-rest={isRest}>
              <div className={styles.cadenceBarTrack} aria-hidden="true">
                <span className={styles.cadenceBarFill} data-level={level} />
              </div>
              <span className={styles.dayLabel}>{t(($) => $.jio.visual.cycle.days[key].day)}</span>
              <span className={styles.dayFocus}>
                {t(($) => $.jio.visual.cycle.days[key].focus)}
              </span>
              <span className={styles.dayRir}>
                {isRest ? (
                  '—'
                ) : (
                  <GlossaryText text={t(($) => $.jio.visual.cycle.phases[phase].rir)} />
                )}
              </span>
            </div>
          )
        })}
      </div>

      <div className={styles.volumeStrip}>
        <MuscleGaugeItem
          label={t(($) => $.jio.visual.cycle.muscles.chest)}
          sets={chestSets}
          unit={t(($) => $.jio.visual.cycle.muscles.unit)}
          active={revealed}
          delay={200}
        />
        <MuscleGaugeItem
          label={t(($) => $.jio.visual.cycle.muscles.back)}
          sets={backSets}
          unit={t(($) => $.jio.visual.cycle.muscles.unit)}
          active={revealed}
          delay={280}
        />
        <MuscleGaugeItem
          label={t(($) => $.jio.visual.cycle.muscles.legs)}
          sets={legsSets}
          unit={t(($) => $.jio.visual.cycle.muscles.unit)}
          active={revealed}
          delay={360}
        />
      </div>
    </div>
  )
}

function MuscleGaugeItem({
  label,
  sets,
  unit,
  active,
  delay,
}: {
  label: string
  sets: string
  unit: string
  active: boolean
  delay: number
}) {
  const fillRef = useRef<HTMLSpanElement>(null)
  const numericSets = Number(sets)
  const pct = Number.isFinite(numericSets) ? Math.min(100, Math.round((numericSets / 24) * 100)) : 0

  useEffect(() => {
    fillRef.current?.style.setProperty('--gauge-pct', active ? `${pct}%` : '0%')
  }, [pct, active])

  return (
    <div className={styles.volumeItem}>
      <span className={styles.volumeLabel}>{label}</span>
      <span className={styles.volumeReadout}>
        <span className={styles.sportFigure}>
          <RollingNumber value={sets} active={active} delay={delay} duration={840} />
        </span>
        <span className={styles.sportUnit}>{unit}</span>
      </span>
      <span className={styles.volumeGaugeTrack} aria-hidden="true">
        <span ref={fillRef} className={styles.volumeGaugeFill} />
      </span>
    </div>
  )
}

function MealVisual({ revealed }: { revealed: boolean }) {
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
      <div className={styles.promptRow}>
        <p className={styles.promptText}>{t(($) => $.jio.visual.meal.promptText)}</p>
        <span className={styles.privacyNote}>
          <ShieldIcon />
          <span>{t(($) => $.jio.visual.meal.privacyTag)}</span>
        </span>
      </div>

      <div className={styles.mealControls}>
        <div className={styles.segmentControl}>
          <SegmentedControl
            label={t(($) => $.jio.visual.meal.oilLabel)}
            variant="option"
            value={oil}
            onChange={(value) => setOil(value as OilTier)}
            options={oils.map((tier) => ({
              value: tier,
              label: t(($) => $.jio.visual.meal.oils[tier]),
            }))}
          />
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
              <RollingNumber
                value={t(($) => $.jio.visual.meal.items.rice.kcal)}
                active={revealed}
                delay={120}
                duration={760}
              />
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
            <span className={styles.sportFigureSmall}>
              <RollingNumber value={eggKcal} active={revealed} delay={190} duration={780} />
            </span>{' '}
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
              <RollingNumber
                value={t(($) => $.jio.visual.meal.items.chicken.kcal)}
                active={revealed}
                delay={260}
                duration={760}
              />
            </span>{' '}
            <span className={styles.unitSmall}>{t(($) => $.jio.visual.meal.kcalUnit)}</span>
          </span>
        </div>
      </div>

      <div className={styles.mealTotalBar}>
        <span className={styles.mealTotalFigure}>
          <span className={styles.sportFigure}>
            <RollingNumber
              value={t(($) => $.jio.visual.meal.totals[oil])}
              active={revealed}
              delay={280}
              duration={860}
            />
          </span>
          <span className={styles.sportUnit}>{t(($) => $.jio.visual.meal.kcalUnit)}</span>
        </span>
        <span className={styles.mealMacros}>{t(($) => $.jio.visual.meal.macros[oil])}</span>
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
      <div className={styles.segmentControl}>
        <SegmentedControl
          label={t(($) => $.jio.visual.workout.modeLabel)}
          variant="option"
          value={mode}
          onChange={(value) => setMode(value as WorkoutMode)}
          options={[
            { value: 'nudge', label: t(($) => $.jio.visual.workout.modes.nudge) },
            { value: 'swap', label: t(($) => $.jio.visual.workout.modes.swap) },
          ]}
        />
      </div>

      {mode === 'nudge' ? (
        <div key="nudge" className={styles.workoutStack}>
          <div className={styles.setRows}>
            <div className={styles.setPreviewRow}>
              <span className={styles.setPreviewMeta}>
                {t(($) => $.jio.visual.workout.set3Label)}
              </span>
              <div className={styles.setPreviewRight}>
                <span className={styles.setPreviewValue}>
                  {t(($) => $.jio.visual.workout.set3Value)}
                </span>
                <span className={styles.rpeText}>
                  <GlossaryText text={t(($) => $.jio.visual.workout.set3Rpe)} />
                </span>
              </div>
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
          </div>

          <div className={styles.nudgeRow}>
            <div className={styles.nudgeCopy}>
              <div className={styles.nudgeHeader}>
                <JioIcon state="idle" active={false} className={styles.nudgeJioIcon} />
                <span className={styles.nudgeTag}>{t(($) => $.jio.visual.workout.nudgeLabel)}</span>
              </div>
              <p className={styles.nudgeText}>
                <GlossaryText text={t(($) => $.jio.visual.workout.nudgeText)} />
              </p>
            </div>
            <Button
              size="sm"
              width="compact"
              variant={applied ? 'accent' : 'primary'}
              aria-pressed={applied}
              onClick={() => setApplied((prev) => !prev)}
            >
              {applied
                ? t(($) => $.jio.visual.workout.appliedBtn)
                : t(($) => $.jio.visual.workout.applyBtn)}
            </Button>
          </div>
        </div>
      ) : (
        <div key="swap" className={styles.workoutStack}>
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

function RecapVisual({ revealed }: { revealed: boolean }) {
  const { t } = useTranslation('home')
  const baseId = useId()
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
      <div className={styles.recapSection}>
        <div className={styles.recapTop}>
          <JioIcon state="idle" active={false} className={styles.recapJioIcon} />
          <span className={styles.recapTag}>{t(($) => $.jio.visual.recap.recapTag)}</span>
        </div>
        <p className={styles.recapQuote}>{t(($) => $.jio.visual.recap.recapQuote)}</p>
        <div className={styles.recapMetrics}>
          <div className={styles.recapMetric}>
            <span className={styles.sportFigure}>
              <RollingNumber
                value={t(($) => $.jio.visual.recap.metricSetsValue)}
                active={revealed}
                delay={140}
                duration={800}
              />
            </span>
            <span className={styles.recapMetricLabel}>
              <GlossaryText text={t(($) => $.jio.visual.recap.metricSetsLabel)} />
            </span>
          </div>
          <div className={styles.recapMetric}>
            <span className={styles.sportFigure}>
              <RollingNumber
                value={t(($) => $.jio.visual.recap.metricTimeValue)}
                active={revealed}
                delay={220}
                duration={840}
              />
            </span>
            <span className={styles.recapMetricLabel}>
              {t(($) => $.jio.visual.recap.metricTimeLabel)}
            </span>
          </div>
          <div className={styles.recapMetric}>
            <span className={styles.sportFigure}>
              <RollingNumber
                value={t(($) => $.jio.visual.recap.metricPrValue)}
                active={revealed}
                delay={300}
                duration={720}
                spin={false}
              />
            </span>
            <span className={styles.recapMetricLabel}>
              <GlossaryText text={t(($) => $.jio.visual.recap.metricPrLabel)} />
            </span>
          </div>
        </div>
      </div>

      <div className={styles.memoryGroup}>
        <span className={styles.memoryHeading}>{t(($) => $.jio.visual.recap.memoryHeading)}</span>
        <div className={styles.memoryList}>
          {memoryIds.map((id) => {
            const enabled = enabledMemories[id]
            const switchId = `${baseId}-${id}`
            const keyLabel = t(($) => $.jio.visual.recap.memories[id].key)
            return (
              <div key={id} className={styles.memoryRow}>
                <label htmlFor={switchId} className={styles.memoryLabel} data-enabled={enabled}>
                  <span className={styles.memoryKey}>{keyLabel}</span>
                  <span className={styles.memoryValue}>
                    {t(($) => $.jio.visual.recap.memories[id].value)}
                  </span>
                </label>
                <Switch
                  id={switchId}
                  checked={enabled}
                  onCheckedChange={() => toggleMemory(id)}
                  aria-label={keyLabel}
                />
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function ScenarioIcon({ kind }: { kind: ScenarioKey }) {
  if (kind === 'cycle') {
    return (
      <svg
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <rect x="2.5" y="3.5" width="13" height="12" rx="2.5" />
        <path d="M6 2v3M12 2v3M2.5 7.5h13" />
      </svg>
    )
  }
  if (kind === 'meal') {
    return (
      <svg
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M2.5 6.5a2 2 0 0 1 2-2h1.7l1-1.5h3.6l1 1.5h1.7a2 2 0 0 1 2 2v6.5a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2V6.5Z" />
        <circle cx="9" cy="9.75" r="2.5" />
      </svg>
    )
  }
  if (kind === 'workout') {
    return (
      <svg
        viewBox="0 0 18 18"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d="M3.5 6.5h11M11.5 3.5l3 3-3 3M14.5 11.5h-11M6.5 8.5l-3 3 3 3" />
      </svg>
    )
  }
  return (
    <svg
      viewBox="0 0 18 18"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M9 2.5 11.2 7l4.3 2-4.3 2L9 15.5 6.8 11 2.5 9l4.3-2L9 2.5Z" />
    </svg>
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
