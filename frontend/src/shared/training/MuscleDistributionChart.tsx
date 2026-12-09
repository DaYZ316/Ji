import { type KeyboardEvent, useId, useState } from 'react'
import {
  buildMuscleDistributionLayout,
  formatMetricValue,
  type MuscleDistributionItem,
  type MuscleDistributionRow,
} from './e1rm'
import {
  ANATOMY_OUTLINE,
  ANATOMY_PARTS,
  ANATOMY_VIEWBOX,
  type AnatomyPart,
  type AnatomyView,
} from './muscleAnatomyData'
import styles from './MuscleDistributionChart.module.css'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { useReveal, useRevealState } from '@/shared/ui/reveal/useReveal'

export type MuscleDistributionChartProps = {
  items: readonly MuscleDistributionItem[]
  title: string
  unitLabel: string
  emptyLabel: string
  totalOverride?: number
  primaryLegendLabel?: string
  secondaryLegendLabel?: string
  frontLabel?: string
  backLabel?: string
  loading?: boolean
  compact?: boolean
  ariaLabel?: string
  className?: string
}

type IntensityLevel = 'none' | 'secondary' | 'low' | 'medium' | 'high'

const ANATOMY_VIEWS: readonly AnatomyView[] = ['front', 'back']

function getIntensityLevel(
  row: MuscleDistributionRow | undefined,
  maxPrimarySets: number,
): IntensityLevel {
  if (!row || row.totalSets <= 0) return 'none'
  if (row.primarySets <= 0) return 'secondary'
  const ratio = maxPrimarySets > 0 ? row.primarySets / maxPrimarySets : 1
  if (ratio >= 0.67) return 'high'
  if (ratio >= 0.34) return 'medium'
  return 'low'
}

function resolvePartRow(
  part: AnatomyPart,
  rowByKey: ReadonlyMap<string, MuscleDistributionRow>,
): MuscleDistributionRow | undefined {
  if (!part.muscle) return undefined
  const direct = rowByKey.get(part.muscle)
  if (part.slug === 'gluteal') {
    const abductors = rowByKey.get('ABDUCTORS')
    if (abductors && (!direct || abductors.primarySets > direct.primarySets)) {
      return abductors
    }
  }
  if (direct) return direct
  return rowByKey.get('FULL_BODY')
}

function matchesActiveMuscle(part: AnatomyPart, activeKey: string | null): boolean {
  if (!activeKey || !part.muscle) return false
  if (activeKey === 'FULL_BODY') return true
  if (part.muscle === activeKey) return true
  if (activeKey === 'ABDUCTORS' && part.slug === 'gluteal') return true
  return false
}

function buildRowSummary(
  row: MuscleDistributionRow,
  unitLabel: string,
  primaryLegendLabel: string,
  secondaryLegendLabel: string,
): string {
  return row.secondarySets > 0
    ? `${row.label}: ${formatMetricValue(row.primarySets)} ${unitLabel} (${primaryLegendLabel}), +${formatMetricValue(row.secondarySets)} ${unitLabel} (${secondaryLegendLabel})`
    : `${row.label}: ${formatMetricValue(row.primarySets)} ${unitLabel}`
}

export function MuscleDistributionChart({
  items,
  title,
  unitLabel,
  emptyLabel,
  totalOverride,
  primaryLegendLabel = '主肌群',
  secondaryLegendLabel = '协同肌群',
  frontLabel = '正面',
  backLabel = '背面',
  loading = false,
  compact = false,
  ariaLabel,
  className,
}: MuscleDistributionChartProps) {
  const baseId = useId().replace(/[^\w-]/g, '')
  const headingId = `muscle-dist-heading-${baseId}`
  const listId = `muscle-dist-list-${baseId}`
  const layout = buildMuscleDistributionLayout(items)
  const hasRows = layout.rows.length > 0
  const hasSecondary = layout.totalSecondarySets > 0
  const displayTotal =
    totalOverride !== undefined && Number.isFinite(totalOverride) && totalOverride >= 0
      ? totalOverride
      : layout.totalPrimarySets

  const [hoveredKey, setHoveredKey] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)
  const [detailsExpanded, setDetailsExpanded] = useState(false)
  const { ref: chartRef, revealed } = useRevealState<HTMLElement>()
  const chipReveal = useReveal<HTMLLIElement>(true)

  const rowByKey = new Map(layout.rows.map((row) => [row.key, row] as const))
  const maxPrimarySets = layout.rows.reduce((max, row) => Math.max(max, row.primarySets), 0)

  const effectiveSelectedKey = selectedKey && rowByKey.has(selectedKey) ? selectedKey : null
  const effectiveHoveredKey = hoveredKey && rowByKey.has(hoveredKey) ? hoveredKey : null
  const activeKey = effectiveHoveredKey ?? effectiveSelectedKey
  const activeRow = activeKey ? rowByKey.get(activeKey) : undefined
  const spotlightRow = activeRow ?? layout.rows[0]
  const spotlightLevel = getIntensityLevel(spotlightRow, maxPrimarySets)

  const rootClass = className ? `${styles.chart} ${className}` : styles.chart

  function toggleSelect(key: string) {
    setSelectedKey((current) => (current === key ? null : key))
  }

  function handlePartKeyDown(event: KeyboardEvent<SVGGElement>, key: string) {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      toggleSelect(key)
    } else if (event.key === 'Escape') {
      setSelectedKey(null)
      setHoveredKey(null)
    }
  }

  return (
    <section
      ref={chartRef}
      className={rootClass}
      data-revealed={revealed || undefined}
      data-loading={loading || undefined}
      data-compact={compact || undefined}
      aria-labelledby={headingId}
    >
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h3 id={headingId} className={styles.title}>
            <GlossaryText text={title} />
          </h3>
          {hasRows && (
            <ul className={styles.legend} aria-hidden="true">
              <li className={styles.legendItem}>
                <span className={styles.legendScale}>
                  <span className={styles.legendMark} data-level="low" />
                  <span className={styles.legendMark} data-level="medium" />
                  <span className={styles.legendMark} data-level="high" />
                </span>
                <span>{primaryLegendLabel}</span>
              </li>
              {hasSecondary && (
                <li className={styles.legendItem}>
                  <span className={styles.legendMark} data-level="secondary" />
                  <span>{secondaryLegendLabel}</span>
                </li>
              )}
            </ul>
          )}
        </div>
        {hasRows && (
          <div className={styles.total}>
            <span className={styles.totalFigure}>
              <AnimatedNumber
                value={displayTotal}
                decimals={1}
                active={revealed}
                duration={600}
                format={formatMetricValue}
              />
            </span>
            <span className={styles.unit}>{unitLabel}</span>
          </div>
        )}
      </header>

      <div className={styles.content} data-empty={!hasRows || undefined}>
        <div
          className={styles.bodyStage}
          role="img"
          aria-label={ariaLabel ?? title}
          data-has-active={activeKey !== null || undefined}
        >
          {ANATOMY_VIEWS.map((view) => {
            const viewLabel = view === 'front' ? frontLabel : backLabel
            return (
              <figure key={view} className={styles.figure}>
                <svg
                  className={styles.bodySvg}
                  viewBox={ANATOMY_VIEWBOX[view]}
                  aria-label={`${title} - ${viewLabel}`}
                >
                  <path
                    className={styles.outline}
                    d={ANATOMY_OUTLINE[view]}
                    vectorEffect="non-scaling-stroke"
                  />
                  {ANATOMY_PARTS[view].map((part) => {
                    if (!part.muscle) {
                      return (
                        <g key={part.slug} className={styles.structural} aria-hidden="true">
                          {part.paths.map((d, index) => (
                            <path key={index} d={d} />
                          ))}
                        </g>
                      )
                    }

                    const row = resolvePartRow(part, rowByKey)
                    const level = getIntensityLevel(row, maxPrimarySets)
                    const isTrained = Boolean(row)
                    const isActive = matchesActiveMuscle(part, activeKey)
                    const isDimmed = activeKey !== null && isTrained && !isActive

                    if (!row) {
                      return (
                        <g
                          key={part.slug}
                          className={styles.muscleGroup}
                          data-level="none"
                          aria-hidden="true"
                        >
                          {part.paths.map((d, index) => (
                            <path key={index} d={d} />
                          ))}
                        </g>
                      )
                    }

                    const summary = buildRowSummary(
                      row,
                      unitLabel,
                      primaryLegendLabel,
                      secondaryLegendLabel,
                    )

                    return (
                      <g
                        key={part.slug}
                        className={styles.muscleGroup}
                        role="button"
                        tabIndex={0}
                        aria-label={summary}
                        aria-pressed={effectiveSelectedKey === row.key}
                        data-level={level}
                        data-interactive="true"
                        data-active={isActive || undefined}
                        data-dimmed={isDimmed || undefined}
                        onMouseEnter={() => setHoveredKey(row.key)}
                        onMouseLeave={() =>
                          setHoveredKey((current) => (current === row.key ? null : current))
                        }
                        onFocus={() => setHoveredKey(row.key)}
                        onBlur={() =>
                          setHoveredKey((current) => (current === row.key ? null : current))
                        }
                        onClick={() => toggleSelect(row.key)}
                        onKeyDown={(event) => handlePartKeyDown(event, row.key)}
                      >
                        <title>{summary}</title>
                        {part.paths.map((d, index) => (
                          <path key={index} d={d} />
                        ))}
                      </g>
                    )
                  })}
                </svg>
                <figcaption className={styles.viewLabel}>{viewLabel}</figcaption>
              </figure>
            )
          })}
        </div>

        {!hasRows ? (
          <p className={styles.empty}>{emptyLabel}</p>
        ) : (
          <div className={styles.details}>
            {spotlightRow && (
              <div className={styles.focusReadout} aria-live="polite">
                <span className={styles.focusName}>
                  <span className={styles.swatch} data-level={spotlightLevel} aria-hidden="true" />
                  {spotlightRow.label}
                </span>
                <span className={styles.focusMetrics}>
                  <strong className={styles.primaryCount}>
                    <AnimatedNumber
                      value={spotlightRow.primarySets}
                      decimals={1}
                      active={revealed}
                      delay={70}
                      duration={520}
                      format={formatMetricValue}
                    />
                  </strong>
                  {spotlightRow.secondarySets > 0 && (
                    <span className={styles.secondaryCount}>
                      +
                      <AnimatedNumber
                        value={spotlightRow.secondarySets}
                        decimals={1}
                        active={revealed}
                        delay={110}
                        duration={520}
                        format={formatMetricValue}
                      />
                    </span>
                  )}
                  <span className={styles.countUnit}>{unitLabel}</span>
                  <span className={styles.shareBadge}>
                    <AnimatedNumber
                      value={spotlightRow.sharePercent}
                      active={revealed}
                      delay={140}
                      duration={520}
                    />
                    %
                  </span>
                </span>
                <button
                  type="button"
                  className={styles.detailsToggle}
                  aria-label={title}
                  aria-expanded={detailsExpanded}
                  aria-controls={listId}
                  onClick={() => setDetailsExpanded((current) => !current)}
                >
                  <svg
                    className={styles.detailsChevron}
                    data-expanded={detailsExpanded || undefined}
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m4 6 4 4 4-4" />
                  </svg>
                </button>
              </div>
            )}

            <div className={styles.detailsCollapsible} data-expanded={detailsExpanded || undefined}>
              <div className={styles.detailsClip}>
                <ul id={listId} className={styles.list} aria-label={ariaLabel ?? title}>
                  {layout.rows.map((row, index) => {
                    const level = getIntensityLevel(row, maxPrimarySets)
                    const isSelected = effectiveSelectedKey === row.key
                    const isActive = activeKey === row.key
                    const summary = buildRowSummary(
                      row,
                      unitLabel,
                      primaryLegendLabel,
                      secondaryLegendLabel,
                    )

                    return (
                      <li ref={chipReveal} key={row.key} className={styles.item}>
                        <button
                          type="button"
                          className={styles.chip}
                          aria-label={summary}
                          aria-pressed={isSelected}
                          data-active={isActive || undefined}
                          data-selected={isSelected || undefined}
                          onMouseEnter={() => setHoveredKey(row.key)}
                          onMouseLeave={() =>
                            setHoveredKey((current) => (current === row.key ? null : current))
                          }
                          onFocus={() => setHoveredKey(row.key)}
                          onBlur={() =>
                            setHoveredKey((current) => (current === row.key ? null : current))
                          }
                          onClick={() => toggleSelect(row.key)}
                        >
                          <span className={styles.chipTop}>
                            <span className={styles.chipMain}>
                              <span
                                className={styles.swatch}
                                data-level={level}
                                aria-hidden="true"
                              />
                              <span className={styles.label}>{row.label}</span>
                            </span>
                            <span className={styles.counts}>
                              <span className={styles.primaryCount}>
                                <AnimatedNumber
                                  value={row.primarySets}
                                  decimals={1}
                                  active={revealed}
                                  delay={Math.min(index, 6) * 55}
                                  duration={520}
                                  format={formatMetricValue}
                                />
                              </span>
                              {row.secondarySets > 0 && (
                                <span className={styles.secondaryCount}>
                                  +
                                  <AnimatedNumber
                                    value={row.secondarySets}
                                    decimals={1}
                                    active={revealed}
                                    delay={Math.min(index, 6) * 55 + 40}
                                    duration={520}
                                    format={formatMetricValue}
                                  />
                                </span>
                              )}
                              <span className={styles.countUnit}>{unitLabel}</span>
                            </span>
                          </span>
                          <span className={styles.chipBarFrame}>
                            <span className={styles.chipBarTrack} aria-hidden="true" />
                            <svg
                              className={styles.chipBar}
                              viewBox="0 0 100 3"
                              preserveAspectRatio="none"
                              aria-hidden="true"
                            >
                              {row.barPrimaryWidth > 0 && (
                                <rect
                                  className={styles.chipBarPrimary}
                                  x={0}
                                  y={0}
                                  width={row.barPrimaryWidth}
                                  height={3}
                                  rx={1.5}
                                />
                              )}
                              {row.barSecondaryWidth > 0 && (
                                <rect
                                  className={styles.chipBarSecondary}
                                  x={row.barPrimaryWidth}
                                  y={0}
                                  width={row.barSecondaryWidth}
                                  height={3}
                                  rx={1.5}
                                />
                              )}
                            </svg>
                          </span>
                        </button>
                      </li>
                    )
                  })}
                </ul>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  )
}
