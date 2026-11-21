import { useId } from 'react'
import {
  buildMuscleDistributionLayout,
  formatMetricValue,
  type MuscleDistributionItem,
} from './e1rm'
import styles from './MuscleDistributionChart.module.css'

export type MuscleDistributionChartProps = {
  items: readonly MuscleDistributionItem[]
  title: string
  unitLabel: string
  emptyLabel: string
  totalOverride?: number
  primaryLegendLabel?: string
  secondaryLegendLabel?: string
  ariaLabel?: string
  className?: string
}

export function MuscleDistributionChart({
  items,
  title,
  unitLabel,
  emptyLabel,
  totalOverride,
  primaryLegendLabel = '主肌群',
  secondaryLegendLabel = '协同肌群',
  ariaLabel,
  className,
}: MuscleDistributionChartProps) {
  const baseId = useId().replace(/[^\w-]/g, '')
  const headingId = `muscle-dist-heading-${baseId}`
  const layout = buildMuscleDistributionLayout(items)
  const hasSecondary = layout.totalSecondarySets > 0
  const displayTotal =
    totalOverride !== undefined && Number.isFinite(totalOverride) && totalOverride >= 0
      ? totalOverride
      : layout.totalPrimarySets
  const rootClass = className ? `${styles.chart} ${className}` : styles.chart

  return (
    <section className={rootClass} aria-labelledby={headingId}>
      <header className={styles.header}>
        <div className={styles.titleBlock}>
          <h3 id={headingId} className={styles.title}>
            {title}
          </h3>
          {hasSecondary && (
            <ul className={styles.legend} aria-hidden="true">
              <li className={styles.legendItem}>
                <span className={styles.legendMark} data-kind="primary" />
                <span>{primaryLegendLabel}</span>
              </li>
              <li className={styles.legendItem}>
                <span className={styles.legendMark} data-kind="secondary" />
                <span>{secondaryLegendLabel}</span>
              </li>
            </ul>
          )}
        </div>
        {layout.rows.length > 0 && (
          <div className={styles.total}>
            <span className={styles.totalFigure}>{formatMetricValue(displayTotal)}</span>
            <span className={styles.unit}>{unitLabel}</span>
          </div>
        )}
      </header>

      {layout.rows.length === 0 ? (
        <p className={styles.empty}>{emptyLabel}</p>
      ) : (
        <ul className={styles.list} aria-label={ariaLabel ?? title}>
          {layout.rows.map((row) => {
            const totalBarWidth = Math.min(100, row.barPrimaryWidth + row.barSecondaryWidth)
            const rowSummary =
              row.secondarySets > 0
                ? `${row.label}: ${formatMetricValue(row.primarySets)} ${unitLabel} (${primaryLegendLabel}), +${formatMetricValue(row.secondarySets)} ${unitLabel} (${secondaryLegendLabel})`
                : `${row.label}: ${formatMetricValue(row.primarySets)} ${unitLabel}`

            return (
              <li key={row.key} className={styles.row}>
                <div className={styles.rowHeader}>
                  <span className={styles.label}>{row.label}</span>
                  <span className={styles.counts}>
                    <span className={styles.primaryCount}>
                      {formatMetricValue(row.primarySets)}
                    </span>
                    {row.secondarySets > 0 && (
                      <span className={styles.secondaryCount}>
                        +{formatMetricValue(row.secondarySets)}
                      </span>
                    )}
                    <span className={styles.countUnit}>{unitLabel}</span>
                  </span>
                </div>
                <svg
                  className={styles.track}
                  viewBox="0 0 100 8"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label={rowSummary}
                >
                  <title>{rowSummary}</title>
                  <rect className={styles.trackBg} x={0} y={0} width={100} height={8} rx={4} />
                  {row.barSecondaryWidth > 0 && (
                    <rect
                      className={styles.barSecondary}
                      x={0}
                      y={0}
                      width={totalBarWidth}
                      height={8}
                      rx={4}
                    />
                  )}
                  {row.barPrimaryWidth > 0 && (
                    <rect
                      className={styles.barPrimary}
                      x={0}
                      y={0}
                      width={row.barPrimaryWidth}
                      height={8}
                      rx={4}
                    />
                  )}
                </svg>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
