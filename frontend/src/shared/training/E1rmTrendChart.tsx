import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { ExerciseTerm } from '@/shared/ui/glossary/ExerciseTerm'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useRevealState } from '@/shared/ui/reveal/useReveal'
import {
  buildE1rmTrendLayout,
  formatMetricValue,
  type E1rmTrendPoint,
  type TrendChartPoint,
} from './e1rm'
import styles from './E1rmTrendChart.module.css'

export type E1rmTrendChartProps = {
  points: readonly E1rmTrendPoint[]
  title: string
  exerciseId?: string
  unitLabel: string
  emptyLabel: string
  latestLabel?: string
  peakLabel?: string
  deltaLabel?: string
  loading?: boolean
  ariaLabel?: string
  className?: string
}

function pointDetailText(point: TrendChartPoint, unitLabel: string): string {
  const base = `${point.dateLabel} · ${formatMetricValue(point.e1rm)} ${unitLabel}`
  if (
    point.weight !== undefined &&
    point.reps !== undefined &&
    Number.isFinite(point.weight) &&
    Number.isFinite(point.reps)
  ) {
    return `${base} (${formatMetricValue(point.weight)} ${unitLabel} × ${point.reps})`
  }
  return base
}

export function E1rmTrendChart({
  points,
  title,
  exerciseId,
  unitLabel,
  emptyLabel,
  latestLabel = '最新',
  peakLabel = '峰值',
  deltaLabel = '变化',
  loading = false,
  ariaLabel,
  className,
}: E1rmTrendChartProps) {
  const baseId = useId().replace(/[^\w-]/g, '')
  const headingId = `e1rm-heading-${baseId}`
  const svgTitleId = `e1rm-svg-title-${baseId}`
  const svgDescId = `e1rm-svg-desc-${baseId}`
  const { ref: chartRef, revealed } = useRevealState<HTMLElement>()
  const svgRef = useRef<SVGSVGElement>(null)
  const crosshairRef = useRef<SVGGElement>(null)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [pinnedIndex, setPinnedIndex] = useState<number | null>(null)
  const [titleEl, setTitleEl] = useState<HTMLHeadingElement | null>(null)
  const [titleTruncated, setTitleTruncated] = useState(false)

  useLayoutEffect(() => {
    if (!titleEl) return
    const checkTruncation = () => {
      setTitleTruncated(titleEl.scrollWidth > titleEl.clientWidth + 1)
    }
    checkTruncation()
    const observer = new ResizeObserver(checkTruncation)
    observer.observe(titleEl)
    return () => observer.disconnect()
  }, [titleEl, title])

  const layout = buildE1rmTrendLayout(points)
  const validIndex = (value: number | null) =>
    value !== null && value >= 0 && value < layout.points.length ? value : null

  const inspectedIndex = validIndex(hoveredIndex) ?? validIndex(pinnedIndex)
  const activePoint = inspectedIndex !== null ? layout.points[inspectedIndex] : layout.latest
  const isInspecting = inspectedIndex !== null

  const firstPoint = layout.points[0] ?? null
  const deltaValue =
    layout.points.length >= 2 && firstPoint && layout.latest
      ? Math.round((layout.latest.e1rm - firstPoint.e1rm) * 10) / 10
      : null
  const deltaPercent =
    deltaValue !== null && firstPoint && firstPoint.e1rm > 0
      ? Math.round((deltaValue / firstPoint.e1rm) * 1000) / 10
      : null
  const deltaTone =
    deltaValue === null ? null : deltaValue > 0 ? 'up' : deltaValue < 0 ? 'down' : 'flat'

  const seriesKey = layout.points.map((point) => `${point.date}:${point.e1rm}`).join('|')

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
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      const next =
        event.key === 'ArrowLeft'
          ? Math.max(0, index - 1)
          : Math.min(layout.points.length - 1, index + 1)
      if (next !== index) {
        event.preventDefault()
        const target = svgRef.current?.querySelector<SVGGElement>(`[data-point-index='${next}']`)
        target?.focus()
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
        <div className={styles.titleBlock}>
          <Tooltip content={titleTruncated ? title : ''}>
            <h3
              ref={setTitleEl}
              id={headingId}
              className={styles.title}
              tabIndex={titleTruncated ? 0 : undefined}
            >
              {exerciseId ? (
                <ExerciseTerm exerciseId={exerciseId}>{title}</ExerciseTerm>
              ) : (
                <GlossaryText text={title} />
              )}
            </h3>
          </Tooltip>
          {activePoint && (
            <p
              className={styles.inspectLine}
              data-inspecting={isInspecting || undefined}
              aria-live="polite"
            >
              <span className={styles.inspectDot} aria-hidden="true" />
              <span>{pointDetailText(activePoint, unitLabel)}</span>
            </p>
          )}
        </div>
        {layout.latest && layout.peak && (
          <dl className={styles.summary}>
            <div className={styles.stat}>
              <dt className={styles.statLabel}>{latestLabel}</dt>
              <dd className={styles.statValue}>
                <span className={styles.figure}>
                  <AnimatedNumber
                    value={layout.latest.e1rm}
                    decimals={1}
                    active={revealed}
                    duration={600}
                    format={formatMetricValue}
                  />
                </span>
                <span className={styles.unit}>{unitLabel}</span>
              </dd>
            </div>
            <div className={styles.stat} data-peak="true">
              <dt className={styles.statLabel}>{peakLabel}</dt>
              <dd className={styles.statValue}>
                <span className={styles.figure}>
                  <AnimatedNumber
                    value={layout.peak.e1rm}
                    decimals={1}
                    active={revealed}
                    delay={70}
                    duration={600}
                    format={formatMetricValue}
                  />
                </span>
                <span className={styles.unit}>{unitLabel}</span>
              </dd>
            </div>
            {deltaValue !== null && deltaTone && (
              <div className={styles.stat} data-delta={deltaTone}>
                <dt className={styles.statLabel}>{deltaLabel}</dt>
                <dd className={styles.statValue}>
                  <span className={styles.deltaPill} data-tone={deltaTone}>
                    <AnimatedNumber
                      value={deltaValue}
                      decimals={1}
                      active={revealed}
                      delay={140}
                      duration={560}
                      format={(value) =>
                        value > 0 ? `+${formatMetricValue(value)}` : formatMetricValue(value)
                      }
                    />{' '}
                    {unitLabel}
                    {deltaPercent !== null && deltaPercent !== 0 && (
                      <>
                        {' ('}
                        <AnimatedNumber
                          value={deltaPercent}
                          decimals={1}
                          active={revealed}
                          delay={140}
                          duration={560}
                          format={(value) => `${value > 0 ? '+' : ''}${formatMetricValue(value)}`}
                        />
                        {'%)'}
                      </>
                    )}
                  </span>
                </dd>
              </div>
            )}
          </dl>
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
              {layout.latest && layout.peak
                ? `${latestLabel} ${formatMetricValue(layout.latest.e1rm)} ${unitLabel}, ${peakLabel} ${formatMetricValue(layout.peak.e1rm)} ${unitLabel}`
                : title}
            </desc>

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

            {layout.points.length > 1 && layout.peak && (
              <line
                className={styles.peakGuide}
                x1={layout.padding.left}
                y1={layout.peak.y}
                x2={layout.width - layout.padding.right}
                y2={layout.peak.y}
                aria-hidden="true"
              />
            )}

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
              <path key={`area-${seriesKey}`} className={styles.area} d={layout.areaPath} />
            )}
            {layout.points.length > 1 && (
              <path
                key={`line-${seriesKey}`}
                className={styles.line}
                pathLength={1}
                d={layout.linePath}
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
              const isPeak = layout.peak?.index === point.index
              const isActive = inspectedIndex === point.index
              const isPinned = validIndex(pinnedIndex) === point.index
              return (
                <g
                  key={`${point.date}-${point.index}`}
                  className={styles.pointGroup}
                  data-point-index={point.index}
                  tabIndex={0}
                  role="button"
                  aria-label={pointDetailText(point, unitLabel)}
                  aria-pressed={isPinned}
                  data-peak={isPeak || undefined}
                  data-active={isActive || undefined}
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
                  <circle className={styles.pointHit} cx={point.x} cy={point.y} r={14} />
                  <circle className={styles.pointRing} cx={point.x} cy={point.y} r={8.5} />
                  <circle
                    className={styles.pointDot}
                    cx={point.x}
                    cy={point.y}
                    r={isActive ? 5.5 : isPeak ? 4.5 : 3.75}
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
