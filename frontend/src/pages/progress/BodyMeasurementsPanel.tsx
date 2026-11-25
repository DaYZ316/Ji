import { useTranslation } from 'react-i18next'
import type { BodyMeasurementsSummary, MeasurementMetricSummary } from '@/shared/nutrition/api'
import { formatMetricValue, formatShortDate } from '@/shared/training/e1rm'
import { AnimatedNumber } from '@/shared/ui/AnimatedNumber'
import { Button } from '@/shared/ui/Button'
import { Skeleton } from '@/shared/ui/Skeleton'
import styles from './BodyMeasurementsPanel.module.css'

type MeasurementKey = keyof BodyMeasurementsSummary

type MetricDescriptor = {
  key: MeasurementKey
  unitKey: 'pctUnit' | 'cmUnit'
}

const METRICS: readonly MetricDescriptor[] = [
  { key: 'bodyFatPct', unitKey: 'pctUnit' },
  { key: 'waistCm', unitKey: 'cmUnit' },
  { key: 'chestCm', unitKey: 'cmUnit' },
  { key: 'hipCm', unitKey: 'cmUnit' },
  { key: 'armCm', unitKey: 'cmUnit' },
  { key: 'thighCm', unitKey: 'cmUnit' },
]

type BodyMeasurementsPanelProps = {
  summary: BodyMeasurementsSummary | null | undefined
  loading: boolean
  revealed: boolean
  onRecord: () => void
}

function signedDelta(value: number): string {
  const formatted = formatMetricValue(value)
  return value > 0 ? `+${formatted}` : formatted
}

function renderCell(
  descriptor: MetricDescriptor,
  metric: MeasurementMetricSummary | null | undefined,
  unitLabel: string,
  label: string,
  revealed: boolean,
  delay: number,
  noRecordLabel: string,
) {
  return (
    <div key={descriptor.key} className={styles.cell}>
      <div className={styles.cellTop}>
        <span className={styles.cellLabel}>{label}</span>
        {metric && metric.change !== null && metric.change !== 0 && (
          <span className={styles.deltaBadge} data-direction={metric.change > 0 ? 'up' : 'down'}>
            {signedDelta(metric.change)} {unitLabel}
          </span>
        )}
      </div>
      <div className={styles.cellValueRow}>
        <strong className={styles.cellValue}>
          {metric ? (
            <AnimatedNumber
              value={metric.latest}
              decimals={1}
              active={revealed}
              delay={delay}
              duration={520}
              format={formatMetricValue}
            />
          ) : (
            '—'
          )}
        </strong>
        {metric && <span className={styles.cellUnit}>{unitLabel}</span>}
      </div>
      <span className={styles.cellDate}>
        {metric ? formatShortDate(metric.latestDate) : noRecordLabel}
      </span>
    </div>
  )
}

export function BodyMeasurementsPanel({
  summary,
  loading,
  revealed,
  onRecord,
}: BodyMeasurementsPanelProps) {
  const { t } = useTranslation('progress')
  const hasAny = METRICS.some((item) => Boolean(summary?.[item.key]))

  return (
    <section
      className={styles.panel}
      data-revealed={revealed ? 'true' : undefined}
      aria-labelledby="progress-measurements-title"
    >
      <div className={styles.head}>
        <div className={styles.titleGroup}>
          <h3 id="progress-measurements-title">{t(($) => $.weight.measurements.title)}</h3>
          <p className={styles.note}>{t(($) => $.weight.measurements.subtitle)}</p>
        </div>
        <Button type="button" variant="secondary" size="sm" motion="rise" onClick={onRecord}>
          {t(($) => $.weight.measurements.record)}
        </Button>
      </div>

      {loading ? (
        <div className={styles.grid} aria-hidden="true">
          {[0, 1, 2, 3, 4, 5].map((slot) => (
            <div key={slot} className={styles.skeletonCell}>
              <span className={styles.skeletonLabel}>
                <Skeleton />
              </span>
              <span className={styles.skeletonValue}>
                <Skeleton />
              </span>
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.grid} data-empty={!hasAny ? 'true' : undefined}>
          {METRICS.map((descriptor, index) =>
            renderCell(
              descriptor,
              summary?.[descriptor.key],
              t(($) => $.weight.measurements[descriptor.unitKey]),
              t(($) => $.weight.measurements[descriptor.key]),
              revealed,
              index * 45,
              t(($) => $.weight.measurements.unrecorded),
            ),
          )}
        </div>
      )}
    </section>
  )
}
