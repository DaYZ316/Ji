import { useId, useState, type KeyboardEvent } from 'react'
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
  unitLabel: string
  emptyLabel: string
  latestLabel?: string
  peakLabel?: string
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
  unitLabel,
  emptyLabel,
  latestLabel = '最新',
  peakLabel = '峰值',
  ariaLabel,
  className,
}: E1rmTrendChartProps) {
  const baseId = useId().replace(/[^\w-]/g, '')
  const headingId = `e1rm-heading-${baseId}`
  const svgTitleId = `e1rm-svg-title-${baseId}`
  const svgDescId = `e1rm-svg-desc-${baseId}`
  const [activeIndex, setActiveIndex] = useState<number | null>(null)

  const layout = buildE1rmTrendLayout(points)
  const inspectedIndex =
    activeIndex !== null && activeIndex >= 0 && activeIndex < layout.points.length
      ? activeIndex
      : null
  const activePoint = inspectedIndex !== null ? layout.points[inspectedIndex] : layout.latest

  const rootClass = className ? `${styles.chart} ${className}` : styles.chart

  const handlePointKeyDown = (event: KeyboardEvent<SVGGElement>, index: number) => {
    if (event.key === 'Escape') {
      setActiveIndex(null)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      setActiveIndex((current) => (current === index ? null : index))
    }
  }

  return (
    <section className={rootClass} aria-labelledby={headingId}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h3 id={headingId} className={styles.title}>
            {title}
          </h3>
          {activePoint && (
            <p className={styles.inspectLine} aria-live="polite">
              {pointDetailText(activePoint, unitLabel)}
            </p>
          )}
        </div>
        {layout.latest && layout.peak && (
          <dl className={styles.summary}>
            <div className={styles.stat}>
              <dt className={styles.statLabel}>{latestLabel}</dt>
              <dd className={styles.statValue}>
                <span className={styles.figure}>{formatMetricValue(layout.latest.e1rm)}</span>
                <span className={styles.unit}>{unitLabel}</span>
              </dd>
            </div>
            <div className={styles.stat} data-peak="true">
              <dt className={styles.statLabel}>{peakLabel}</dt>
              <dd className={styles.statValue}>
                <span className={styles.figure}>{formatMetricValue(layout.peak.e1rm)}</span>
                <span className={styles.unit}>{unitLabel}</span>
              </dd>
            </div>
          </dl>
        )}
      </header>

      {layout.points.length === 0 ? (
        <p className={styles.empty}>{emptyLabel}</p>
      ) : (
        <div className={styles.canvasWrap}>
          <svg
            className={styles.svg}
            viewBox={`0 0 ${layout.width} ${layout.height}`}
            role="group"
            aria-labelledby={svgTitleId}
            aria-describedby={svgDescId}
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

            {layout.areaPath && <path className={styles.area} d={layout.areaPath} />}
            {layout.points.length > 1 && <path className={styles.line} d={layout.linePath} />}

            {layout.points.map((point) => {
              const isPeak = layout.peak?.index === point.index
              const isActive = inspectedIndex === point.index
              return (
                <g
                  key={`${point.date}-${point.index}`}
                  className={styles.pointGroup}
                  tabIndex={0}
                  role="button"
                  aria-label={pointDetailText(point, unitLabel)}
                  aria-pressed={isActive}
                  data-peak={isPeak || undefined}
                  data-active={isActive || undefined}
                  onMouseEnter={() => setActiveIndex(point.index)}
                  onMouseLeave={() =>
                    setActiveIndex((current) => (current === point.index ? null : current))
                  }
                  onFocus={() => setActiveIndex(point.index)}
                  onBlur={() =>
                    setActiveIndex((current) => (current === point.index ? null : current))
                  }
                  onClick={() =>
                    setActiveIndex((current) => (current === point.index ? null : point.index))
                  }
                  onKeyDown={(event) => handlePointKeyDown(event, point.index)}
                >
                  <circle className={styles.pointHit} cx={point.x} cy={point.y} r={14} />
                  <circle className={styles.pointRing} cx={point.x} cy={point.y} r={8} />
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
