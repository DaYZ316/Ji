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
  code: string
}

const PRIMARY_METRICS: readonly MetricDescriptor[] = [
  { key: 'bodyFatPct', unitKey: 'pctUnit', code: 'BF' },
  { key: 'waistCm', unitKey: 'cmUnit', code: 'WA' },
]

const SECONDARY_METRICS: readonly MetricDescriptor[] = [
  { key: 'chestCm', unitKey: 'cmUnit', code: 'CH' },
  { key: 'hipCm', unitKey: 'cmUnit', code: 'HP' },
  { key: 'armCm', unitKey: 'cmUnit', code: 'AR' },
  { key: 'thighCm', unitKey: 'cmUnit', code: 'TH' },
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

function MetricCell({
  descriptor,
  metric,
  unitLabel,
  label,
  revealed,
  delay,
  noRecordLabel,
  featured,
}: {
  descriptor: MetricDescriptor
  metric: MeasurementMetricSummary | null | undefined
  unitLabel: string
  label: string
  revealed: boolean
  delay: number
  noRecordLabel: string
  featured?: boolean
}) {
  return (
    <div
      className={featured ? styles.heroCell : styles.ledgerCell}
      data-empty={!metric ? 'true' : undefined}
    >
      <div className={styles.cellTop}>
        <span className={styles.cellLabelGroup}>
          <span className={styles.cellCode} aria-hidden="true">
            {descriptor.code}
          </span>
          <span className={styles.cellLabel}>{label}</span>
        </span>
        {metric && metric.change !== null && metric.change !== 0 && (
          <span className={styles.deltaBadge} data-direction={metric.change > 0 ? 'up' : 'down'}>
            {signedDelta(metric.change)} {unitLabel}
          </span>
        )}
      </div>

      <div className={styles.cellValueRow}>
        <strong className={featured ? styles.heroValue : styles.ledgerValue}>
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
        {metric && (
          <span className={featured ? styles.heroUnit : styles.ledgerUnit}>{unitLabel}</span>
        )}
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
  const allMetrics = [...PRIMARY_METRICS, ...SECONDARY_METRICS]
  const hasAny = allMetrics.some((item) => Boolean(summary?.[item.key]))

  return (
    <section
      className={styles.panel}
      data-revealed={revealed ? 'true' : undefined}
      aria-labelledby="progress-measurements-title"
    >
      <header className={styles.head}>
        <div className={styles.titleGroup}>
          <h3 id="progress-measurements-title">{t(($) => $.weight.measurements.title)}</h3>
          <p className={styles.note}>{t(($) => $.weight.measurements.subtitle)}</p>
        </div>
        <Button type="button" variant="secondary" size="sm" motion="rise" onClick={onRecord}>
          {t(($) => $.weight.measurements.record)}
        </Button>
      </header>

      {loading ? (
        <div className={styles.skeletonWrap} aria-hidden="true">
          <div className={styles.heroTrack}>
            {[0, 1].map((slot) => (
              <div key={slot} className={styles.skeletonHero}>
                <span className={styles.skeletonLabel}>
                  <Skeleton />
                </span>
                <span className={styles.skeletonHeroValue}>
                  <Skeleton />
                </span>
              </div>
            ))}
          </div>
          <div className={styles.ledgerTrack}>
            {[0, 1, 2, 3].map((slot) => (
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
        </div>
      ) : (
        <div className={styles.body} data-empty={!hasAny ? 'true' : undefined}>
          <div className={styles.heroTrack}>
            {PRIMARY_METRICS.map((descriptor, index) => (
              <MetricCell
                key={descriptor.key}
                descriptor={descriptor}
                metric={summary?.[descriptor.key]}
                unitLabel={t(($) => $.weight.measurements[descriptor.unitKey])}
                label={t(($) => $.weight.measurements[descriptor.key])}
                revealed={revealed}
                delay={index * 60}
                noRecordLabel={t(($) => $.weight.measurements.unrecorded)}
                featured
              />
            ))}
          </div>

          <div className={styles.ledgerTrack}>
            {SECONDARY_METRICS.map((descriptor, index) => (
              <MetricCell
                key={descriptor.key}
                descriptor={descriptor}
                metric={summary?.[descriptor.key]}
                unitLabel={t(($) => $.weight.measurements[descriptor.unitKey])}
                label={t(($) => $.weight.measurements[descriptor.key])}
                revealed={revealed}
                delay={(index + 2) * 55}
                noRecordLabel={t(($) => $.weight.measurements.unrecorded)}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
