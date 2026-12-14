import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { CircleEditButton } from '@/shared/ui/CircleEditButton'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { useRevealState } from '@/shared/ui/reveal/useReveal'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import {
  buildWeightTrendLayout,
  formatWeightValue,
  weightDeltaText,
  type WeightChartPoint,
  type WeightTrendInputPoint,
} from './weightTrend'
import styles from './WeightTrendChart.module.css'

export type WeightTrendChartProps = {
  points: readonly WeightTrendInputPoint[]
  title: string
  unitLabel: string
  emptyLabel: string
  trendLabel: string
  rawLabel: string
  deltaLabel: string
  currentLabel: string
  selectedLabel: string
  selectedHint: string
  editLabel?: string
  onEditDate?: (date: string) => void
  loading?: boolean
  ariaLabel?: string
  className?: string
}

function pointDetailText(
  point: WeightChartPoint,
  unitLabel: string,
  trendLabel: string,
  rawLabel: string,
  deltaLabel: string,
): string {
  const base = `${point.dateLabel} · ${trendLabel} ${formatWeightValue(point.trendWeightKg)} ${unitLabel} · ${rawLabel} ${formatWeightValue(point.weightKg)} ${unitLabel} · ${deltaLabel} ${weightDeltaText(point.weightKg, point.trendWeightKg)} ${unitLabel}`
  return point.notes ? `${base} · ${point.notes}` : base
}

export function WeightTrendChart({
  points,
  title,
  unitLabel,
  emptyLabel,
  trendLabel,
  rawLabel,
  deltaLabel,
  currentLabel,
  selectedLabel,
  selectedHint,
  editLabel,
  onEditDate,
  loading = false,
  ariaLabel,
  className,
}: WeightTrendChartProps) {
  const baseId = useId().replace(/[^\w-]/g, '')
  const headingId = `weight-heading-${baseId}`
  const svgTitleId = `weight-svg-title-${baseId}`
  const svgDescId = `weight-svg-desc-${baseId}`
  const areaGradientId = `weight-area-grad-${baseId}`
  const { ref: chartRef, revealed } = useRevealState<HTMLElement>()
  const svgRef = useRef<SVGSVGElement>(null)
  const crosshairRef = useRef<SVGGElement>(null)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [pinnedIndex, setPinnedIndex] = useState<number | null>(null)

  const layout = buildWeightTrendLayout(points)
  const isDense = layout.points.length > 14
  const validIndex = (value: number | null) =>
    value !== null && value >= 0 && value < layout.points.length ? value : null

  const hoveredIndexValid = validIndex(hoveredIndex)
  const pinnedIndexValid = validIndex(pinnedIndex)
  const hoveredPoint = hoveredIndexValid !== null ? layout.points[hoveredIndexValid] : null
  const pinnedPoint = pinnedIndexValid !== null ? layout.points[pinnedIndexValid] : null
  const activePoint = hoveredPoint ?? pinnedPoint ?? layout.latest
  const editPoint = pinnedPoint ?? layout.latest
  const isInspecting = hoveredPoint !== null || pinnedPoint !== null

  const seriesKey = layout.points
    .map((point) => `${point.date}:${point.weightKg}:${point.trendWeightKg}`)
    .join('|')

  useLayoutEffect(() => {
    const node = crosshairRef.current
    if (!node || !activePoint) return
    node.style.setProperty('--crosshair-x', `${activePoint.x}px`)
  }, [activePoint])

  const rootClass = className ? `${styles.chart} ${className}` : styles.chart

  function scrubToPointer(event: PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current
    if (!svg || layout.points.length === 0) return
    const rect = svg.getBoundingClientRect()
    if (rect.width <= 0) return
    const svgX = ((event.clientX - rect.left) / rect.width) * layout.width
    if (svgX < layout.padding.left - 18 || svgX > layout.width - layout.padding.right + 18) {
      setHoveredIndex(null)
      return
    }
    let closest = layout.points[0]
    let minDist = Math.abs(closest.x - svgX)
    for (let i = 1; i < layout.points.length; i++) {
      const dist = Math.abs(layout.points[i].x - svgX)
      if (dist < minDist) {
        closest = layout.points[i]
        minDist = dist
      }
    }
    setHoveredIndex(closest.index)
  }

  function focusPoint(index: number) {
    const target = svgRef.current?.querySelector<SVGGElement>(`[data-point-index='${index}']`)
    target?.focus()
  }

  const handlePointKeyDown = (event: KeyboardEvent<SVGGElement>, index: number) => {
    if (event.key === 'Escape') {
      setPinnedIndex(null)
      setHoveredIndex(null)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setPinnedIndex((current) => (current === index ? null : index))
      return
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      focusPoint(event.key === 'Home' ? 0 : layout.points.length - 1)
      return
    }
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const next =
        event.key === 'ArrowLeft'
          ? Math.max(0, index - 1)
          : Math.min(layout.points.length - 1, index + 1)
      if (next !== index) {
        event.preventDefault()
        focusPoint(next)
      }
    }
  }

  return (
    <section
      ref={chartRef}
      className={rootClass}
      data-revealed={revealed || undefined}
      data-loading={loading || undefined}
      aria-labelledby={headingId}
    >
      <header className={styles.header}>
        <h3 id={headingId} className={styles.title}>
          <GlossaryText text={title} />
        </h3>
        {onEditDate && editPoint && editLabel && (
          <Tooltip content={editLabel}>
            <CircleEditButton
              size="sm"
              className={styles.editAction}
              aria-label={editLabel}
              onClick={() => onEditDate(editPoint.date)}
            />
          </Tooltip>
        )}
        {layout.latest && (
          <>
            <p
              className={`${styles.inspectLine} ${styles.currentLine}`}
              data-inspecting={hoveredPoint ? true : undefined}
              aria-live="polite"
            >
              <span className={styles.inspectDot} aria-hidden="true" />
              <span className={styles.inspectState}>{currentLabel}</span>
              <span className={styles.inspectDivider} aria-hidden="true">
                ·
              </span>
              <span>
                {pointDetailText(
                  hoveredPoint ?? layout.latest,
                  unitLabel,
                  trendLabel,
                  rawLabel,
                  deltaLabel,
                )}
              </span>
            </p>
            <p
              className={`${styles.inspectLine} ${styles.selectedLine}`}
              data-inspecting={pinnedPoint ? true : undefined}
            >
              <span className={styles.inspectDot} aria-hidden="true" />
              <span className={styles.inspectState} data-selected={pinnedPoint ? true : undefined}>
                {selectedLabel}
              </span>
              <span className={styles.inspectDivider} aria-hidden="true">
                ·
              </span>
              <span>
                {pinnedPoint
                  ? pointDetailText(pinnedPoint, unitLabel, trendLabel, rawLabel, deltaLabel)
                  : selectedHint}
              </span>
            </p>
          </>
        )}
      </header>

      {layout.points.length === 0 ? (
        <p className={styles.empty}>{emptyLabel}</p>
      ) : (
        <div className={styles.canvasWrap}>
          <svg
            ref={svgRef}
            className={styles.svg}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            role="group"
            aria-labelledby={svgTitleId}
            aria-describedby={svgDescId}
            onPointerMove={scrubToPointer}
            onPointerDown={scrubToPointer}
            onPointerLeave={() => setHoveredIndex(null)}
          >
            <title id={svgTitleId}>{ariaLabel ?? title}</title>
            <desc id={svgDescId}>
              {layout.latest
                ? `${trendLabel} ${formatWeightValue(layout.latest.trendWeightKg)} ${unitLabel} · ${rawLabel} ${formatWeightValue(layout.latest.weightKg)} ${unitLabel}`
                : title}
            </desc>

            <defs>
              <linearGradient id={areaGradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" className={styles.areaStopTop} />
                <stop offset="70%" className={styles.areaStopMid} />
                <stop offset="100%" className={styles.areaStopBottom} />
              </linearGradient>
            </defs>

            {layout.yTicks.map((tick, index) => (
              <g key={tick.value}>
                <line
                  className={index === 0 ? styles.baseline : styles.gridLine}
                  x1={layout.padding.left}
                  y1={tick.y}
                  x2={layout.width - layout.padding.right}
                  y2={tick.y}
                />
                <text
                  className={styles.axisLabel}
                  x={layout.padding.left - 8}
                  y={tick.y + 4}
                  textAnchor="end"
                >
                  {tick.label}
                </text>
              </g>
            ))}

            {layout.xLabels.map((label) => (
              <text
                key={`${label.index}-${label.label}`}
                className={styles.axisLabel}
                x={label.x}
                y={layout.height - 8}
                textAnchor={
                  label.index === 0 && layout.points.length > 1
                    ? 'start'
                    : label.index === layout.points.length - 1 && layout.points.length > 1
                      ? 'end'
                      : 'middle'
                }
              >
                {label.label}
              </text>
            ))}

            {layout.areaPath && (
              <path
                key={`area-${seriesKey}`}
                className={styles.area}
                fill={`url(#${areaGradientId})`}
                d={layout.areaPath}
              />
            )}

            {layout.latest && layout.points.length > 1 && (
              <line
                className={styles.latestRefLine}
                x1={layout.padding.left}
                y1={layout.latest.trendY}
                x2={layout.width - layout.padding.right}
                y2={layout.latest.trendY}
                aria-hidden="true"
              />
            )}

            {layout.points.map((point) => {
              const isActive = point.index === hoveredIndexValid || point.index === pinnedIndexValid
              return (
                <circle
                  key={`raw-${point.date}-${point.index}`}
                  className={styles.rawDot}
                  data-active={isActive || undefined}
                  cx={point.x}
                  cy={point.rawY}
                  r={isActive ? 3.2 : isDense ? 1.5 : 2.25}
                  aria-hidden="true"
                />
              )
            })}

            {layout.points.length > 1 && (
              <path
                key={`trend-${seriesKey}`}
                className={styles.trendLine}
                pathLength={1}
                d={layout.trendPath}
              />
            )}

            <g
              ref={crosshairRef}
              className={styles.crosshair}
              data-visible={isInspecting || undefined}
              aria-hidden="true"
            >
              <line
                x1={0}
                y1={layout.padding.top}
                x2={0}
                y2={layout.height - layout.padding.bottom}
              />
            </g>

            {layout.points.map((point) => {
              const isActive = point.index === hoveredIndexValid || point.index === pinnedIndexValid
              const isPinned = point.index === pinnedIndexValid
              const isLatest = point.index === layout.points.length - 1
              const showNode = isActive || (!isInspecting && isLatest) || layout.points.length === 1
              return (
                <g
                  key={`pt-${point.date}-${point.index}`}
                  className={styles.pointGroup}
                  data-point-index={point.index}
                  data-visible={showNode || undefined}
                  tabIndex={0}
                  role="button"
                  aria-label={pointDetailText(point, unitLabel, trendLabel, rawLabel, deltaLabel)}
                  aria-pressed={isPinned}
                  data-active={isActive || undefined}
                  data-pinned={isPinned || undefined}
                  onMouseEnter={() => setHoveredIndex(point.index)}
                  onFocus={() => setHoveredIndex(point.index)}
                  onBlur={() =>
                    setHoveredIndex((current) => (current === point.index ? null : current))
                  }
                  onClick={() =>
                    setPinnedIndex((current) => (current === point.index ? null : point.index))
                  }
                  onKeyDown={(event) => handlePointKeyDown(event, point.index)}
                >
                  <circle className={styles.pointHit} cx={point.x} cy={point.trendY} r={14} />
                  <circle className={styles.pointHalo} cx={point.x} cy={point.trendY} r={8.5} />
                  <circle
                    className={styles.pointDot}
                    cx={point.x}
                    cy={point.trendY}
                    r={isActive ? 4.25 : 3.75}
                  />
                </g>
              )
            })}
          </svg>
        </div>
      )}
    </section>
  )
}
