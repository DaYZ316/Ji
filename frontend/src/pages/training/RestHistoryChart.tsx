import {
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
  type PointerEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import type { Rest } from './api'
import styles from './RestHistoryChart.module.css'

const VIEWBOX_WIDTH = 640
const VIEWBOX_HEIGHT = 236
const PAD = { top: 28, right: 16, bottom: 30, left: 48 } as const
const PLOT_WIDTH = VIEWBOX_WIDTH - PAD.left - PAD.right
const PLOT_HEIGHT = VIEWBOX_HEIGHT - PAD.top - PAD.bottom

function computeNiceScale(rawMax: number): { max: number; ticks: number[] } {
  const safeMax = Math.max(60, rawMax)
  const stepCandidates = [15, 30, 45, 60, 90, 120, 180, 300]
  let step = 30
  for (const candidate of stepCandidates) {
    if (safeMax / candidate <= 4) {
      step = candidate
      break
    }
    step = candidate
  }
  const max = Math.ceil(safeMax / step) * step
  const ticks: number[] = []
  for (let v = 0; v <= max; v += step) {
    ticks.push(v)
  }
  return { max, ticks }
}

function roundedTopBarPath(x: number, y: number, width: number, height: number, r: number): string {
  if (height <= 0) return ''
  const radius = Math.min(r, width / 2, height)
  const right = x + width
  const bottom = y + height
  return [
    `M ${x} ${bottom}`,
    `L ${x} ${y + radius}`,
    `Q ${x} ${y} ${x + radius} ${y}`,
    `L ${right - radius} ${y}`,
    `Q ${right} ${y} ${right} ${y + radius}`,
    `L ${right} ${bottom}`,
    'Z',
  ].join(' ')
}

function buildSteppedTargetPath(
  bars: readonly { slotLeft: number; slotWidth: number; targetY: number }[],
): string {
  if (bars.length === 0) return ''
  const first = bars[0]
  const segments: string[] = [`M ${first.slotLeft} ${first.targetY} H ${first.slotLeft + first.slotWidth}`]
  for (let i = 1; i < bars.length; i += 1) {
    const prev = bars[i - 1]
    const curr = bars[i]
    if (curr.targetY !== prev.targetY) {
      segments.push(`V ${curr.targetY}`)
    }
    segments.push(`H ${curr.slotLeft + curr.slotWidth}`)
  }
  return segments.join(' ')
}

function formatSeconds(value: number): number {
  return Math.round(value)
}

export function RestHistoryChart({ rests }: { rests: readonly Rest[] }) {
  const { t } = useTranslation('training')
  const locale = getLocale()
  const baseId = useId().replace(/[^\w-]/g, '')
  const svgTitleId = `rest-chart-title-${baseId}`
  const svgDescId = `rest-chart-desc-${baseId}`
  const svgRef = useRef<SVGSVGElement>(null)
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)
  const [pinnedIndex, setPinnedIndex] = useState<number | null>(null)

  const layout = useMemo(() => {
    const completed = rests.filter((r) => r.actualSeconds !== null)
    const maxVal = rests.reduce(
      (acc, r) => Math.max(acc, r.targetSeconds, r.actualSeconds ?? 0),
      0,
    )
    const scale = computeNiceScale(maxVal * 1.12)
    const count = rests.length
    const slotWidth = count > 0 ? PLOT_WIDTH / count : PLOT_WIDTH
    const barWidth = Math.max(6, Math.min(26, slotWidth * 0.44))

    const avgActual =
      completed.length > 0
        ? Math.round(
            completed.reduce((sum, r) => sum + (r.actualSeconds ?? 0), 0) / completed.length,
          )
        : null
    const avgTarget =
      rests.length > 0
        ? Math.round(rests.reduce((sum, r) => sum + r.targetSeconds, 0) / rests.length)
        : null
    const maxActual =
      completed.length > 0
        ? Math.round(
            completed.reduce((max, r) => Math.max(max, r.actualSeconds ?? 0), 0),
          )
        : null

    const yFor = (seconds: number) =>
      PAD.top + PLOT_HEIGHT - (Math.min(seconds, scale.max) / scale.max) * PLOT_HEIGHT

    const bars = rests.map((rest, index) => {
      const cx = PAD.left + slotWidth * (index + 0.5)
      const x = cx - barWidth / 2
      const ongoing = rest.actualSeconds === null
      const actual = ongoing ? rest.targetSeconds : rest.actualSeconds!
      const barY = yFor(actual)
      const barHeight = Math.max(4, PAD.top + PLOT_HEIGHT - barY)
      const targetY = yFor(rest.targetSeconds)
      const diff = ongoing ? null : Math.round(actual - rest.targetSeconds)
      const timeLabel = new Date(rest.startedAt).toLocaleTimeString(locale, {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })
      return {
        rest,
        index,
        cx,
        x,
        barWidth,
        barY,
        barHeight,
        targetY,
        slotLeft: PAD.left + slotWidth * index,
        slotWidth,
        ongoing,
        actualRounded: ongoing ? null : formatSeconds(actual),
        diff,
        overtime: diff !== null && diff > 10,
        timeLabel,
      }
    })

    const targetPath = buildSteppedTargetPath(bars)
    const labelStep = count <= 12 ? 1 : Math.ceil(count / 8)

    return {
      scale,
      bars,
      targetPath,
      avgActual,
      avgTarget,
      maxActual,
      yFor,
      labelStep,
    }
  }, [rests, locale])

  if (rests.length === 0) {
    return <p className={styles.empty}>{t(($) => $.noRest)}</p>
  }

  const validIndex = (value: number | null) =>
    value !== null && value >= 0 && value < layout.bars.length ? value : null

  const inspectedIndex = validIndex(hoveredIndex) ?? validIndex(pinnedIndex)
  const activeBar =
    inspectedIndex !== null ? layout.bars[inspectedIndex] : layout.bars[layout.bars.length - 1]
  const isInspecting = inspectedIndex !== null

  function scrubToPointer(event: PointerEvent<SVGSVGElement>) {
    const svg = svgRef.current
    if (!svg || layout.bars.length === 0) return
    const rect = svg.getBoundingClientRect()
    if (rect.width <= 0) return
    const svgX = ((event.clientX - rect.left) / rect.width) * VIEWBOX_WIDTH
    if (svgX < PAD.left - 8 || svgX > VIEWBOX_WIDTH - PAD.right + 8) {
      setHoveredIndex(null)
      return
    }
    const rawIndex = Math.floor((svgX - PAD.left) / (PLOT_WIDTH / layout.bars.length))
    const clamped = Math.max(0, Math.min(layout.bars.length - 1, rawIndex))
    setHoveredIndex(clamped)
  }

  function handleBarKeyDown(event: KeyboardEvent<SVGGElement>, index: number) {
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
          : Math.min(layout.bars.length - 1, index + 1)
      if (next !== index) {
        event.preventDefault()
        const target = svgRef.current?.querySelector<SVGGElement>(`[data-rest-index='${next}']`)
        target?.focus()
      }
    }
  }

  const unit = t(($) => $.seconds)

  const deltaLabel = (() => {
    if (!activeBar || activeBar.diff === null) return null
    if (activeBar.diff > 0) return `+${activeBar.diff}${unit}`
    if (activeBar.diff < 0) return `${activeBar.diff}${unit}`
    return t(($) => $.restChart.onTarget)
  })()

  const deltaTone =
    activeBar?.diff === null || activeBar?.diff === undefined
      ? undefined
      : activeBar.diff > 10
        ? 'over'
        : activeBar.diff <= 0
          ? 'under'
          : 'ok'

  return (
    <div className={styles.chart}>
      <div className={styles.header}>
        <dl className={styles.summary}>
          {layout.avgActual !== null && (
            <div className={styles.stat} data-primary="true">
              <dt className={styles.statLabel}>{t(($) => $.restChart.avgActual)}</dt>
              <dd className={styles.statValue}>
                <span className={styles.figure}>{layout.avgActual}</span>
                <span className={styles.unit}>{unit}</span>
              </dd>
            </div>
          )}
          {layout.avgTarget !== null && (
            <div className={styles.stat}>
              <dt className={styles.statLabel}>{t(($) => $.restChart.avgTarget)}</dt>
              <dd className={styles.statValue}>
                <span className={styles.figure}>{layout.avgTarget}</span>
                <span className={styles.unit}>{unit}</span>
              </dd>
            </div>
          )}
          {layout.maxActual !== null && (
            <div className={styles.stat}>
              <dt className={styles.statLabel}>{t(($) => $.restChart.longest)}</dt>
              <dd className={styles.statValue}>
                <span className={styles.figure}>{layout.maxActual}</span>
                <span className={styles.unit}>{unit}</span>
              </dd>
            </div>
          )}
        </dl>

        <ul className={styles.legend} aria-hidden="true">
          <li className={styles.legendItem}>
            <span className={styles.legendBar} />
            <span>{t(($) => $.restChart.withinTarget)}</span>
          </li>
          <li className={styles.legendItem}>
            <span className={styles.legendBarOver} />
            <span>{t(($) => $.restChart.overtime)}</span>
          </li>
          <li className={styles.legendItem}>
            <span className={styles.legendTarget} />
            <span>{t(($) => $.plannedRest)}</span>
          </li>
        </ul>
      </div>

      {activeBar && (
        <div
          className={styles.inspectBar}
          data-inspecting={isInspecting || undefined}
          aria-live="polite"
        >
          <div className={styles.inspectMeta}>
            <span className={styles.inspectIndex}>#{activeBar.index + 1}</span>
            <time className={styles.inspectTime} dateTime={activeBar.rest.startedAt}>
              {activeBar.timeLabel}
            </time>
          </div>
          <div className={styles.inspectMetrics}>
            {activeBar.ongoing ? (
              <span className={styles.inspectOngoing}>{t(($) => $.ongoing)}</span>
            ) : (
              <span className={styles.inspectMetric}>
                <span className={styles.inspectMetricLabel}>
                  {t(($) => $.restChart.actualShort)}
                </span>
                <strong className={styles.inspectMetricValue}>
                  {activeBar.actualRounded}
                  {unit}
                </strong>
              </span>
            )}
            <span className={styles.inspectMetric}>
              <span className={styles.inspectMetricLabel}>
                {t(($) => $.restChart.targetShort)}
              </span>
              <span className={styles.inspectMetricTarget}>
                {activeBar.rest.targetSeconds}
                {unit}
              </span>
            </span>
            {deltaLabel && (
              <span className={styles.deltaPill} data-tone={deltaTone}>
                {deltaLabel}
              </span>
            )}
          </div>
        </div>
      )}

      <div className={styles.canvasWrap}>
        <svg
          ref={svgRef}
          className={styles.svg}
          viewBox={`0 0 ${VIEWBOX_WIDTH} ${VIEWBOX_HEIGHT}`}
          role="img"
          aria-labelledby={`${svgTitleId} ${svgDescId}`}
          onPointerMove={scrubToPointer}
          onPointerLeave={() => setHoveredIndex(null)}
        >
          <title id={svgTitleId}>{t(($) => $.restLog)}</title>
          <desc id={svgDescId}>
            {t(($) => $.restChart.ariaSummary, {
              count: rests.length,
              avg: layout.avgActual ?? 0,
            })}
          </desc>

          {/* Y-axis horizontal grid lines & labels */}
          {layout.scale.ticks.map((tick) => {
            const y = layout.yFor(tick)
            const isBase = tick === 0
            const tickText = tick === layout.scale.max ? `${tick}${unit}` : tick
            return (
              <g key={tick}>
                <line
                  className={isBase ? styles.baseline : styles.gridLine}
                  x1={PAD.left}
                  y1={y}
                  x2={VIEWBOX_WIDTH - PAD.right}
                  y2={y}
                />
                <text
                  className={styles.axisLabel}
                  x={PAD.left - 8}
                  y={y + 4}
                  textAnchor="end"
                >
                  {tickText}
                </text>
              </g>
            )
          })}

          {/* Bars */}
          {layout.bars.map((bar) => {
            const isActive = isInspecting && inspectedIndex === bar.index
            const isDimmed = isInspecting && inspectedIndex !== bar.index
            const showXLabel =
              isActive ||
              bar.index === 0 ||
              bar.index === layout.bars.length - 1 ||
              bar.index % layout.labelStep === 0
            const barPath = roundedTopBarPath(
              bar.x,
              bar.barY,
              bar.barWidth,
              bar.barHeight,
              Math.min(6, bar.barWidth / 2),
            )

            return (
              <g
                key={bar.rest.id}
                className={styles.barGroup}
                data-rest-index={bar.index}
                data-active={isActive || undefined}
                data-dimmed={isDimmed || undefined}
                data-ongoing={bar.ongoing || undefined}
                data-overtime={bar.overtime || undefined}
                tabIndex={0}
                role="button"
                aria-label={`#${bar.index + 1} ${bar.timeLabel}: ${
                  bar.ongoing
                    ? t(($) => $.ongoing)
                    : `${t(($) => $.actualRest)} ${bar.actualRounded}${unit}`
                }, ${t(($) => $.plannedRest)} ${bar.rest.targetSeconds}${unit}`}
                aria-pressed={pinnedIndex === bar.index}
                onFocus={() => setHoveredIndex(bar.index)}
                onBlur={() => setHoveredIndex(null)}
                onClick={() =>
                  setPinnedIndex((current) => (current === bar.index ? null : bar.index))
                }
                onKeyDown={(event) => handleBarKeyDown(event, bar.index)}
              >
                <rect
                  className={styles.slotHit}
                  x={bar.slotLeft}
                  y={PAD.top}
                  width={bar.slotWidth}
                  height={PLOT_HEIGHT}
                />
                {isActive && (
                  <rect
                    className={styles.slotHighlight}
                    x={bar.slotLeft + 2}
                    y={PAD.top}
                    width={Math.max(0, bar.slotWidth - 4)}
                    height={PLOT_HEIGHT}
                    rx={8}
                  />
                )}
                <path className={styles.bar} d={barPath} />
                {isActive && bar.actualRounded !== null && (
                  <text
                    className={styles.barValueLabel}
                    x={bar.cx}
                    y={Math.max(14, Math.min(bar.barY, bar.targetY) - 8)}
                    textAnchor="middle"
                  >
                    {bar.actualRounded}
                    {unit}
                  </text>
                )}
                {showXLabel && (
                  <text
                    className={styles.xLabel}
                    data-active={isActive || undefined}
                    x={bar.cx}
                    y={VIEWBOX_HEIGHT - 8}
                    textAnchor="middle"
                  >
                    {bar.index + 1}
                  </text>
                )}
              </g>
            )
          })}

          {/* Continuous stepped target reference line */}
          {layout.targetPath && (
            <g
              className={styles.targetLayer}
              data-inspecting={isInspecting || undefined}
              aria-hidden="true"
            >
              <path className={styles.targetLineHalo} d={layout.targetPath} />
              <path className={styles.targetLine} d={layout.targetPath} />
              {isInspecting && activeBar && (
                <>
                  <line
                    className={styles.targetActiveSegment}
                    x1={activeBar.slotLeft}
                    y1={activeBar.targetY}
                    x2={activeBar.slotLeft + activeBar.slotWidth}
                    y2={activeBar.targetY}
                  />
                  <circle
                    className={styles.targetAnchor}
                    cx={activeBar.cx}
                    cy={activeBar.targetY}
                    r={3.5}
                  />
                </>
              )}
            </g>
          )}
        </svg>
      </div>
    </div>
  )
}
