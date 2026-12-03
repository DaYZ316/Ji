import { type KeyboardEvent, type PointerEvent, useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { MealCalendar } from '@/shared/nutrition/api'
import type { WorkoutCalendar } from '@/shared/training/progress'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button } from '@/shared/ui/Button'
import { Skeleton } from '@/shared/ui/Skeleton'
import { TextButtonLink } from '@/shared/ui/TextButton'
import { usePresence } from '@/shared/ui/reveal/usePresence'
import { useRevealState } from '@/shared/ui/reveal/useReveal'
import { useAnimatedNumber } from '@/shared/ui/useAnimatedNumber'
import { buildMonthlyCadence, formatMonthLabel, formatShortMonthDay, shiftMonth } from './cadence'
import styles from './ProgressPage.module.css'

const DESKTOP_SVG_WIDTH = 640
const COMPACT_BREAKPOINT = 560
const MIN_COMPACT_WIDTH = 280

type CadenceChartLayout = {
  svgWidth: number
  svgHeight: number
  padLeft: number
  padRight: number
  axisY: number
  axisGap: number
  maxBar: number
  minBarHeight: number
  barWidthRatio: number
  refLineExtend: number
  refLabelOffset: number
  refLabelBaselineOffset: number
  inlineUpOffset: number
  inlineDownOffset: number
  labelY: number
  weekDividerY1: number
  weekDividerY2: number
  highlightY: number
  highlightHeight: number
  hitY: number
  hitHeight: number
  nodeRadius: number
  todayNodeRadius: number
}

function getCadenceChartLayout(isCompact: boolean, canvasWidth: number): CadenceChartLayout {
  if (isCompact) {
    return {
      svgWidth: Math.max(MIN_COMPACT_WIDTH, canvasWidth),
      svgHeight: 158,
      padLeft: 4,
      padRight: 54,
      axisY: 74,
      axisGap: 5,
      maxBar: 48,
      minBarHeight: 4,
      barWidthRatio: 0.62,
      refLineExtend: 2,
      refLabelOffset: 6,
      refLabelBaselineOffset: 3.5,
      inlineUpOffset: 6,
      inlineDownOffset: 12,
      labelY: 153,
      weekDividerY1: 14,
      weekDividerY2: 134,
      highlightY: 12,
      highlightHeight: 124,
      hitY: 4,
      hitHeight: 150,
      nodeRadius: 2.6,
      todayNodeRadius: 3.4,
    }
  }

  return {
    svgWidth: DESKTOP_SVG_WIDTH,
    svgHeight: 142,
    padLeft: 12,
    padRight: 48,
    axisY: 70,
    axisGap: 4,
    maxBar: 38,
    minBarHeight: 3,
    barWidthRatio: 0.52,
    refLineExtend: 4,
    refLabelOffset: 8,
    refLabelBaselineOffset: 3,
    inlineUpOffset: 5,
    inlineDownOffset: 10,
    labelY: 138,
    weekDividerY1: 16,
    weekDividerY2: 122,
    highlightY: 14,
    highlightHeight: 110,
    hitY: 8,
    hitHeight: 128,
    nodeRadius: 2.1,
    todayNodeRadius: 2.8,
  }
}

export function MonthlyCadencePanel({
  month,
  currentMonth,
  today,
  locale,
  loaded,
  refreshing,
  monthDirection,
  workoutCalendar,
  mealCalendar,
  onMonthChange,
}: {
  month: string
  currentMonth: string
  today: string
  locale: string
  loaded: boolean
  refreshing: boolean
  monthDirection: 'prev' | 'next' | null
  workoutCalendar?: WorkoutCalendar
  mealCalendar?: MealCalendar
  onMonthChange: (nextMonth: string) => void
}) {
  const { t } = useTranslation('progress')
  const titleId = useId()
  const svgRef = useRef<SVGSVGElement>(null)
  const spotlightRef = useRef<HTMLDivElement>(null)
  const suppressedHoverDayRef = useRef<string | null>(null)
  const [hoveredDay, setHoveredDay] = useState<string | null>(null)
  const [pinnedDay, setPinnedDay] = useState<string | null>(null)
  const [canvasWrapEl, setCanvasWrapEl] = useState<HTMLDivElement | null>(null)
  const [canvasWidth, setCanvasWidth] = useState(() =>
    typeof window !== 'undefined' && window.innerWidth < 640
      ? Math.max(MIN_COMPACT_WIDTH, window.innerWidth - 32)
      : DESKTOP_SVG_WIDTH,
  )

  useEffect(() => {
    if (!canvasWrapEl || typeof ResizeObserver === 'undefined') return

    const observer = new ResizeObserver((entries) => {
      const nextWidth = Math.round(entries[0]?.contentRect.width ?? canvasWrapEl.clientWidth)
      if (nextWidth > 0) {
        setCanvasWidth((current) => (current === nextWidth ? current : nextWidth))
      }
    })
    observer.observe(canvasWrapEl)
    return () => {
      observer.disconnect()
    }
  }, [canvasWrapEl])

  useEffect(() => {
    if (pinnedDay === null) return

    function handleDocumentPointerDown(event: globalThis.PointerEvent) {
      const target = event.target
      if (target instanceof Element) {
        if (svgRef.current?.contains(target) && target.closest('[data-day-index]')) {
          return
        }
        if (spotlightRef.current?.contains(target)) {
          return
        }
      }
      suppressedHoverDayRef.current = null
      setPinnedDay(null)
      setHoveredDay(null)
    }

    document.addEventListener('pointerdown', handleDocumentPointerDown)
    return () => {
      document.removeEventListener('pointerdown', handleDocumentPointerDown)
    }
  }, [pinnedDay])

  const { ref: panelRef, revealed } = useRevealState<HTMLElement>()
  const backCurrentPresence = usePresence(month !== currentMonth, 220)
  const cadence = buildMonthlyCadence(month, today, workoutCalendar, mealCalendar)
  const statsActive = revealed && loaded

  const animatedRecords = useAnimatedNumber(cadence.totalRecords, 600, 0, {
    active: statsActive,
    delay: 0,
  })
  const animatedSets = useAnimatedNumber(cadence.totalSets, 600, 0, {
    active: statsActive,
    delay: 70,
  })
  const animatedMeals = useAnimatedNumber(cadence.totalMeals, 600, 0, {
    active: statsActive,
    delay: 140,
  })
  const animatedCalories = useAnimatedNumber(Math.round(cadence.totalCalories), 640, 0, {
    active: statsActive,
    delay: 210,
  })
  const animatedTrainingDays = useAnimatedNumber(cadence.trainingDays, 520, 0, {
    active: statsActive,
    delay: 70,
  })
  const animatedAvgSets = useAnimatedNumber(cadence.avgSetsPerWorkout, 520, 0, {
    active: statsActive,
    delay: 140,
  })
  const animatedMealDays = useAnimatedNumber(cadence.mealDays, 520, 0, {
    active: statsActive,
    delay: 210,
  })
  const animatedAvgCalories = useAnimatedNumber(cadence.avgMealCalories, 580, 0, {
    active: statsActive,
    delay: 280,
  })

  const numberFormatter = new Intl.NumberFormat(locale)
  const formatCount = (value: number) => numberFormatter.format(value)

  const pinnedDayItem = pinnedDay
    ? (cadence.days.find((day) => day.date === pinnedDay) ?? null)
    : null
  const hoveredDayItem = hoveredDay
    ? (cadence.days.find((day) => day.date === hoveredDay) ?? null)
    : null
  const activeDay = hoveredDayItem ?? pinnedDayItem
  const hasHighlightedDay = pinnedDayItem !== null || hoveredDayItem !== null

  const isCompact = canvasWidth < COMPACT_BREAKPOINT
  const {
    svgWidth,
    svgHeight,
    padLeft,
    padRight,
    axisY,
    axisGap,
    maxBar,
    minBarHeight,
    barWidthRatio,
    refLineExtend,
    refLabelOffset,
    refLabelBaselineOffset,
    inlineUpOffset,
    inlineDownOffset,
    labelY,
    weekDividerY1,
    weekDividerY2,
    highlightY,
    highlightHeight,
    hitY,
    hitHeight,
    nodeRadius,
    todayNodeRadius,
  } = getCadenceChartLayout(isCompact, canvasWidth)

  const plotWidth = svgWidth - padLeft - padRight
  const step = plotWidth / Math.max(1, cadence.days.length)
  const barWidth = Math.min(10, Math.max(4, Math.round(step * barWidthRatio * 10) / 10))
  const barRadius = Math.min(4, barWidth / 2)

  const todayIndex = cadence.days.findIndex((day) => day.isToday)
  const labeledIndices = new Set<number>()
  if (todayIndex >= 0) {
    labeledIndices.add(todayIndex)
  }
  for (let i = 0; i < cadence.days.length; i++) {
    if (!cadence.days[i].isMonday) continue
    if (!isCompact || todayIndex < 0 || Math.abs(i - todayIndex) >= 2) {
      labeledIndices.add(i)
    }
  }
  const edgeGap = isCompact ? 2 : 1
  if (cadence.days.length > 0 && !Array.from(labeledIndices).some((index) => index <= edgeGap)) {
    labeledIndices.add(0)
  }
  const lastIndex = cadence.days.length - 1
  if (
    lastIndex > edgeGap &&
    !Array.from(labeledIndices).some((index) => index >= lastIndex - edgeGap)
  ) {
    labeledIndices.add(lastIndex)
  }

  const refUpY =
    cadence.avgTrainingRatio > 0 && cadence.trainingDays >= 2
      ? Math.round((axisY - axisGap - cadence.avgTrainingRatio * maxBar) * 10) / 10
      : null
  const refDownY =
    cadence.avgNutritionRatio > 0 && cadence.mealDays >= 2
      ? Math.round((axisY + axisGap + cadence.avgNutritionRatio * maxBar) * 10) / 10
      : null

  function formatDaySummary(day: (typeof cadence.days)[number]) {
    const base = t(($) => $.month.daySummary, {
      date: formatShortMonthDay(day.date),
      workouts: day.workoutRecords,
      sets: day.completedSets,
      meals: day.mealCount,
      calories: formatCount(Math.round(day.caloriesKcal)),
    })
    if (day.workoutStatus === 'partial') {
      return `${base} · ${t(($) => $.month.statusPartial)}`
    }
    if (day.workoutStatus === 'abandoned') {
      return `${base} · ${t(($) => $.month.statusAbandoned)}`
    }
    return base
  }

  function updateHoveredDay(date: string | null) {
    if (date === null) {
      suppressedHoverDayRef.current = null
      setHoveredDay(null)
      return
    }
    if (suppressedHoverDayRef.current === date) return
    suppressedHoverDayRef.current = null
    setHoveredDay(date)
  }

  function togglePinnedDay(date: string) {
    if (pinnedDay === date) {
      suppressedHoverDayRef.current = date
      setPinnedDay(null)
      setHoveredDay(null)
      return
    }
    suppressedHoverDayRef.current = null
    setPinnedDay(date)
  }

  function scrubPointer(event: PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current
    if (!svg || cadence.days.length === 0) return
    const rect = svg.getBoundingClientRect()
    if (rect.width <= 0) return
    const svgX = ((event.clientX - rect.left) / rect.width) * svgWidth
    const rawIndex = Math.floor((svgX - padLeft) / step)
    if (rawIndex < 0 || rawIndex >= cadence.days.length) {
      updateHoveredDay(null)
      return
    }
    updateHoveredDay(cadence.days[rawIndex].date)
  }

  function handleDayKeyDown(event: KeyboardEvent<SVGGElement>, index: number, date: string) {
    if (event.key === 'Escape') {
      suppressedHoverDayRef.current = null
      setPinnedDay(null)
      setHoveredDay(null)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      togglePinnedDay(date)
      return
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const nextIndex =
        event.key === 'ArrowLeft'
          ? Math.max(0, index - 1)
          : Math.min(cadence.days.length - 1, index + 1)
      if (nextIndex !== index) {
        event.preventDefault()
        const node = svgRef.current?.querySelector<SVGGElement>(`[data-day-index='${nextIndex}']`)
        node?.focus()
      }
    }
  }

  return (
    <section
      ref={panelRef}
      className={styles.monthPanel}
      data-revealed={statsActive ? 'true' : undefined}
      data-refreshing={refreshing || undefined}
      aria-labelledby={titleId}
      aria-busy={!loaded || refreshing}
    >
      <div className={styles.monthHeader}>
        <div className={styles.headingWithAccent}>
          <h2 id={titleId}>{t(($) => $.month.title)}</h2>
          <p className={styles.sectionNote}>{t(($) => $.month.subtitle)}</p>
        </div>

        <div className={styles.monthStepper}>
          <Button
            type="button"
            variant="secondary"
            shape="circle"
            aria-label={t(($) => $.month.prevMonth)}
            onClick={() => onMonthChange(shiftMonth(month, -1))}
          >
            <ArrowIcon direction="left" />
          </Button>
          <span className={styles.monthBadge}>{formatMonthLabel(month, locale)}</span>
          <Button
            type="button"
            variant="secondary"
            shape="circle"
            disabled={month >= currentMonth}
            aria-label={t(($) => $.month.nextMonth)}
            onClick={() => onMonthChange(shiftMonth(month, 1))}
          >
            <ArrowIcon direction="right" />
          </Button>
          {backCurrentPresence.mounted && (
            <div
              className={styles.backCurrentSlot}
              data-closing={backCurrentPresence.closing || undefined}
            >
              <Button
                type="button"
                variant="secondary"
                size="sm"
                motion="rise"
                className={styles.raisedAction}
                disabled={backCurrentPresence.closing}
                onClick={() => onMonthChange(currentMonth)}
              >
                {t(($) => $.month.backToCurrent)}
              </Button>
            </div>
          )}
        </div>
      </div>

      {!loaded ? (
        <div
          className={styles.monthContent}
          aria-hidden="true"
          aria-label={t(($) => $.month.loading)}
        >
          <dl className={styles.monthStats} data-skeleton="true">
            {[0, 1, 2, 3].map((slot) => (
              <div key={slot} className={styles.runwaySkeletonItem}>
                <dt>
                  <span className={styles.monthSkeletonLabel}>
                    <Skeleton />
                  </span>
                </dt>
                <dd>
                  <span className={styles.monthSkeletonFigure}>
                    <Skeleton />
                  </span>
                </dd>
                <dd className={styles.statSubMeta}>
                  <span className={styles.monthSkeletonMeta}>
                    <Skeleton />
                  </span>
                </dd>
              </div>
            ))}
          </dl>

          <div className={styles.cadenceMatrix}>
            <div className={styles.cadenceBar}>
              <div className={styles.cadenceLegendSkeleton}>
                {[0, 1, 2].map((slot) => (
                  <span key={slot} className={styles.skeletonLegendItem}>
                    <Skeleton />
                  </span>
                ))}
              </div>
              <div className={styles.cadenceSpotlight}>
                <span className={styles.cadenceHintSkeleton}>
                  <Skeleton />
                </span>
              </div>
            </div>

            <div className={styles.cadenceChartSkeleton}>
              <div className={styles.cadenceSkeletonUp}>
                {Array.from({ length: 18 }, (_, index) => (
                  <span key={index} className={styles.cadenceSkeletonBar}>
                    <Skeleton shape="rectangle" />
                  </span>
                ))}
              </div>
              <span className={styles.cadenceSkeletonAxis} />
              <div className={styles.cadenceSkeletonDown}>
                {Array.from({ length: 18 }, (_, index) => (
                  <span key={index} className={styles.cadenceSkeletonBar}>
                    <Skeleton shape="rectangle" />
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className={styles.monthContent} data-dir={monthDirection ?? undefined}>
          <dl className={styles.monthStats}>
            <div>
              <dt>{t(($) => $.month.trainingRecords)}</dt>
              <dd>
                <strong className={styles.sportFigure}>{animatedRecords}</strong>
                <span className={styles.unit}>{t(($) => $.month.units.records)}</span>
              </dd>
              {cadence.trainingDays > 0 && (
                <dd className={styles.statSubMeta}>
                  {t(($) => $.month.activeDays, { count: animatedTrainingDays })}
                </dd>
              )}
            </div>
            <div>
              <dt>{t(($) => $.month.completedSets)}</dt>
              <dd>
                <strong className={styles.sportFigure}>{formatCount(animatedSets)}</strong>
                <span className={styles.unit}>{t(($) => $.month.units.sets)}</span>
              </dd>
              {cadence.avgSetsPerWorkout > 0 && (
                <dd className={styles.statSubMeta}>
                  {t(($) => $.month.avgSetsPerWorkout, { value: animatedAvgSets })}
                </dd>
              )}
            </div>
            <div>
              <dt>{t(($) => $.month.meals)}</dt>
              <dd>
                <strong className={styles.sportFigure}>{formatCount(animatedMeals)}</strong>
                <span className={styles.unit}>{t(($) => $.month.units.meals)}</span>
              </dd>
              {cadence.mealDays > 0 && (
                <dd className={styles.statSubMeta}>
                  {t(($) => $.month.activeDays, { count: animatedMealDays })}
                </dd>
              )}
            </div>
            <div>
              <dt>{t(($) => $.month.calories)}</dt>
              <dd>
                <strong className={styles.sportFigure}>{formatCount(animatedCalories)}</strong>
                <span className={styles.unit}>{t(($) => $.month.units.calories)}</span>
              </dd>
              {cadence.avgMealCalories > 0 && (
                <dd className={styles.statSubMeta}>
                  {t(($) => $.month.avgDaily, { value: formatCount(animatedAvgCalories) })}
                </dd>
              )}
            </div>
          </dl>

          <div className={styles.cadenceMatrix}>
            <div className={styles.cadenceBar}>
              <ul className={styles.cadenceLegend} aria-hidden="true">
                <li>
                  <span className={styles.legendDot} data-track="training" />
                  <span>{t(($) => $.month.trackTraining)}</span>
                </li>
                <li>
                  <span className={styles.legendDot} data-track="nutrition" />
                  <span>{t(($) => $.month.trackNutrition)}</span>
                </li>
                <li>
                  <span className={styles.legendDot} data-track="dual" />
                  <span>{t(($) => $.month.trackDual)}</span>
                </li>
              </ul>

              <div
                ref={spotlightRef}
                className={styles.cadenceSpotlight}
                data-active={activeDay !== null || undefined}
                aria-live="polite"
              >
                {activeDay ? (
                  <>
                    <span className={styles.cadenceReadout}>{formatDaySummary(activeDay)}</span>
                    {!activeDay.isFuture && (
                      <TextButtonLink
                        size="sm"
                        to={
                          activeDay.date === today
                            ? '/nutrition'
                            : `/nutrition?date=${activeDay.date}`
                        }
                      >
                        {t(($) => $.month.openNutritionDay)}
                        <ArrowIcon direction="up-right" />
                      </TextButtonLink>
                    )}
                  </>
                ) : cadence.totalRecords === 0 && cadence.totalMeals === 0 ? (
                  <span className={styles.cadenceHint}>{t(($) => $.month.empty)}</span>
                ) : (
                  <span className={styles.cadenceHint}>
                    {t(($) => $.month.inspectHint, { count: cadence.dualDays })}
                  </span>
                )}
              </div>
            </div>

            <div ref={setCanvasWrapEl} className={styles.cadenceCanvasWrap}>
              <svg
                ref={svgRef}
                key={cadence.month}
                className={styles.cadenceSvg}
                data-compact={isCompact || undefined}
                data-has-active={hasHighlightedDay || undefined}
                viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                role="group"
                aria-label={t(($) => $.month.cadenceLabel)}
                onPointerMove={scrubPointer}
                onPointerDown={scrubPointer}
                onPointerLeave={() => updateHoveredDay(null)}
              >
                <g aria-hidden="true">
                  {cadence.days.map((day, index) => {
                    if (!day.isMonday || index === 0) return null
                    const dividerX = Math.round((padLeft + index * step) * 100) / 100
                    return (
                      <line
                        key={`wk-${day.date}`}
                        className={styles.cadenceWeekDivider}
                        x1={dividerX}
                        y1={weekDividerY1}
                        x2={dividerX}
                        y2={weekDividerY2}
                      />
                    )
                  })}

                  {refUpY !== null && (
                    <>
                      <line
                        className={`${styles.cadenceRefLine} ${styles.cadenceRefLineUp}`}
                        x1={padLeft}
                        y1={refUpY}
                        x2={svgWidth - padRight + refLineExtend}
                        y2={refUpY}
                      />
                      <text
                        className={`${styles.cadenceRefLabel} ${styles.cadenceRefLabelUp}`}
                        x={svgWidth - padRight + refLabelOffset}
                        y={refUpY + refLabelBaselineOffset}
                        textAnchor="start"
                      >
                        {t(($) => $.month.avgShort, { value: cadence.avgTrainingSetsPerDay })}
                      </text>
                    </>
                  )}

                  {refDownY !== null && (
                    <>
                      <line
                        className={`${styles.cadenceRefLine} ${styles.cadenceRefLineDown}`}
                        x1={padLeft}
                        y1={refDownY}
                        x2={svgWidth - padRight + refLineExtend}
                        y2={refDownY}
                      />
                      <text
                        className={styles.cadenceRefLabel}
                        x={svgWidth - padRight + refLabelOffset}
                        y={refDownY + refLabelBaselineOffset}
                        textAnchor="start"
                      >
                        {t(($) => $.month.avgShort, {
                          value: formatCount(cadence.avgMealCalories),
                        })}
                      </text>
                    </>
                  )}
                </g>

                <line
                  className={styles.cadenceAxis}
                  x1={padLeft}
                  y1={axisY}
                  x2={svgWidth - padRight + refLineExtend}
                  y2={axisY}
                />

                <g>
                  {cadence.days.map((day, index) => {
                    const cx = Math.round((padLeft + (index + 0.5) * step) * 100) / 100
                    const barX = Math.round((cx - barWidth / 2) * 100) / 100
                    const isPinned = pinnedDayItem?.date === day.date
                    const isHovered = hoveredDayItem?.date === day.date
                    const isHighlighted = isPinned || isHovered
                    const upHeight =
                      day.trainingRatio > 0
                        ? Math.round(day.trainingRatio * maxBar * 10) / 10
                        : minBarHeight
                    const downHeight =
                      day.nutritionRatio > 0
                        ? Math.round(day.nutritionRatio * maxBar * 10) / 10
                        : minBarHeight
                    const showLabel = labeledIndices.has(index)
                    const alignInlineStart = isCompact && cx < 20
                    const daySummary = formatDaySummary(day)

                    return (
                      <g
                        key={day.date}
                        className={styles.cadenceDay}
                        data-day-index={index}
                        data-active={isHighlighted || undefined}
                        data-future={day.isFuture || undefined}
                        tabIndex={0}
                        role="button"
                        aria-label={daySummary}
                        aria-pressed={isPinned}
                        onMouseEnter={() => updateHoveredDay(day.date)}
                        onFocus={() => updateHoveredDay(day.date)}
                        onBlur={() =>
                          setHoveredDay((current) => (current === day.date ? null : current))
                        }
                        onClick={() => togglePinnedDay(day.date)}
                        onKeyDown={(event) => handleDayKeyDown(event, index, day.date)}
                      >
                        <rect
                          className={styles.cadenceHighlight}
                          x={cx - step / 2 + 1}
                          y={highlightY}
                          width={Math.max(4, step - 2)}
                          height={highlightHeight}
                          rx={4}
                        />
                        <rect
                          className={styles.cadenceBarUp}
                          data-status={day.workoutStatus}
                          x={barX}
                          y={axisY - axisGap - upHeight}
                          width={barWidth}
                          height={upHeight}
                          rx={day.trainingRatio > 0 ? barRadius : 1.5}
                        />
                        <rect
                          className={styles.cadenceBarDown}
                          data-active-bar={day.nutritionRatio > 0 || undefined}
                          x={barX}
                          y={axisY + axisGap}
                          width={barWidth}
                          height={downHeight}
                          rx={day.nutritionRatio > 0 ? barRadius : 1.5}
                        />
                        {(day.bothActive || day.isToday) && (
                          <circle
                            className={styles.cadenceNode}
                            data-today={day.isToday || undefined}
                            data-dual={day.bothActive || undefined}
                            cx={cx}
                            cy={axisY}
                            r={day.isToday ? todayNodeRadius : nodeRadius}
                          />
                        )}
                        {isHighlighted && day.workoutRecords > 0 && (
                          <text
                            className={`${styles.cadenceInlineValue} ${styles.cadenceInlineValueUp}`}
                            x={alignInlineStart ? padLeft : cx}
                            y={axisY - axisGap - upHeight - inlineUpOffset}
                            textAnchor={alignInlineStart ? 'start' : 'middle'}
                            aria-hidden="true"
                          >
                            {t(($) => $.month.inlineSets, { count: day.completedSets })}
                          </text>
                        )}
                        {isHighlighted && day.mealCount > 0 && (
                          <text
                            className={styles.cadenceInlineValue}
                            x={alignInlineStart ? padLeft : cx}
                            y={axisY + axisGap + downHeight + inlineDownOffset}
                            textAnchor={alignInlineStart ? 'start' : 'middle'}
                            aria-hidden="true"
                          >
                            {formatCount(Math.round(day.caloriesKcal))}
                          </text>
                        )}
                        {showLabel && (
                          <text
                            className={styles.cadenceAxisLabel}
                            data-today={day.isToday || undefined}
                            x={cx}
                            y={labelY}
                            textAnchor="middle"
                          >
                            {day.dayNum}
                          </text>
                        )}
                        <rect
                          className={styles.cadenceHit}
                          x={cx - step / 2}
                          y={hitY}
                          width={step}
                          height={hitHeight}
                        />
                      </g>
                    )
                  })}
                </g>
              </svg>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
