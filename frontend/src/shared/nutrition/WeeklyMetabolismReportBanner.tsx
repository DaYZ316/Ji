import { useTranslation } from 'react-i18next'
import type { WeeklyMetabolismReport } from '@/shared/nutrition/api'
import { formatMetricValue } from '@/shared/training/e1rm'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { TextButton } from '@/shared/ui/TextButton'
import styles from './WeeklyMetabolismReportBanner.module.css'

type WeeklyMetabolismReportBannerProps = {
  report: WeeklyMetabolismReport | null | undefined
  applying: boolean
  dismissing: boolean
  onApply: (report: WeeklyMetabolismReport) => void
  onDismiss: (report: WeeklyMetabolismReport) => void
  compact?: boolean
}

function signedInteger(value: number): string {
  const rounded = Math.round(value)
  return rounded > 0 ? `+${rounded}` : String(rounded)
}

export function WeeklyMetabolismReportBanner({
  report,
  applying,
  dismissing,
  onApply,
  onDismiss,
  compact = false,
}: WeeklyMetabolismReportBannerProps) {
  const { t } = useTranslation('progress')

  if (!report || report.dismissedAt) return null
  if (compact && (report.status !== 'READY' || report.appliedAt)) return null

  const ready =
    report.status === 'READY' && report.currentTdeeKcal != null && report.recommendedTargets != null
  const previousTdee = report.previousTdeeKcal ?? report.formulaTdeeKcal
  const currentTdee = report.currentTdeeKcal ?? report.formulaTdeeKcal
  const tdeeDiff = currentTdee - previousTdee

  return (
    <aside
      className={styles.banner}
      data-compact={compact ? 'true' : undefined}
      data-status={report.status}
      aria-label={t(($) => $.weight.weeklyReport.title)}
    >
      <div className={styles.content}>
        <div className={styles.headerRow}>
          <span className={styles.badge}>
            {report.appliedAt
              ? t(($) => $.weight.weeklyReport.appliedBadge)
              : t(($) => $.weight.weeklyReport.badge)}
          </span>
          <span className={styles.weekText}>{report.weekStartDate}</span>
        </div>

        {ready && report.recommendedTargets ? (
          <>
            <p className={styles.headline}>
              {t(($) => $.weight.weeklyReport.headline, {
                previous: previousTdee,
                current: currentTdee,
                diff: signedInteger(tdeeDiff),
              })}
            </p>
            <p className={styles.subline}>
              {t(($) => $.weight.weeklyReport.recommendation, {
                calories: report.recommendedTargets.caloriesKcal,
                protein: Math.round(report.recommendedTargets.proteinG),
                carbs: Math.round(report.recommendedTargets.carbsG),
                fat: Math.round(report.recommendedTargets.fatG),
                delta: report.targetDeltaKcal != null ? signedInteger(report.targetDeltaKcal) : '0',
              })}
              {report.weeklyRateKg != null && !compact
                ? ` · ${t(($) => $.weight.weeklyReport.weeklyRate, {
                    rate:
                      report.weeklyRateKg > 0
                        ? `+${formatMetricValue(report.weeklyRateKg)}`
                        : formatMetricValue(report.weeklyRateKg),
                  })}`
                : ''}
            </p>
          </>
        ) : (
          <>
            <p className={styles.headline}>{t(($) => $.weight.weeklyReport.insufficientTitle)}</p>
            <p className={styles.subline}>{t(($) => $.weight.weeklyReport.insufficientBody)}</p>
          </>
        )}
      </div>

      {ready && !report.appliedAt && (
        <div className={styles.actions}>
          <LoadingButton
            type="button"
            size="sm"
            width="auto"
            busy={applying}
            busyLabel={t(($) => $.weight.weeklyReport.applying)}
            disabled={applying || dismissing}
            onClick={() => onApply(report)}
          >
            {t(($) => $.weight.weeklyReport.apply)}
          </LoadingButton>
          <TextButton
            type="button"
            tone="muted"
            size="sm"
            disabled={applying || dismissing}
            onClick={() => onDismiss(report)}
          >
            {dismissing
              ? t(($) => $.weight.weeklyReport.dismissing)
              : t(($) => $.weight.weeklyReport.dismiss)}
          </TextButton>
        </div>
      )}
    </aside>
  )
}
