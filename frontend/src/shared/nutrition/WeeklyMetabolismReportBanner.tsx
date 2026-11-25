import { useTranslation } from 'react-i18next'
import type { WeeklyMetabolismReport } from '@/shared/nutrition/api'
import { formatMetricValue } from '@/shared/training/e1rm'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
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
  const { t: nutrition } = useTranslation('nutrition')

  if (!report || report.dismissedAt) return null
  if (compact && (report.status !== 'READY' || report.appliedAt)) return null

  const ready =
    report.status === 'READY' && report.currentTdeeKcal != null && report.recommendedTargets != null
  const previousTdee = report.previousTdeeKcal ?? report.formulaTdeeKcal
  const currentTdee = report.currentTdeeKcal ?? report.formulaTdeeKcal
  const tdeeDiff = currentTdee - previousTdee

  const proteinG = report.recommendedTargets ? Math.round(report.recommendedTargets.proteinG) : 0
  const carbsG = report.recommendedTargets ? Math.round(report.recommendedTargets.carbsG) : 0
  const fatG = report.recommendedTargets ? Math.round(report.recommendedTargets.fatG) : 0
  const totalMacroKcal = Math.max(1, proteinG * 4 + carbsG * 4 + fatG * 9)
  const gap = 3
  const usableW = 240 - gap * 2
  const proteinW = Math.max(6, ((proteinG * 4) / totalMacroKcal) * usableW)
  const carbsW = Math.max(6, ((carbsG * 4) / totalMacroKcal) * usableW)
  const fatW = Math.max(6, usableW - proteinW - carbsW)

  return (
    <aside
      className={styles.banner}
      data-compact={compact ? 'true' : undefined}
      data-status={report.status}
      aria-label={t(($) => $.weight.weeklyReport.title)}
    >
      <span className={styles.accentRail} aria-hidden="true" />

      <div className={styles.body}>
        <div className={styles.headerRow}>
          <span className={styles.badge} data-applied={report.appliedAt ? 'true' : undefined}>
            {report.appliedAt
              ? t(($) => $.weight.weeklyReport.appliedBadge)
              : t(($) => $.weight.weeklyReport.badge)}
          </span>
          <time className={styles.weekText} dateTime={report.weekStartDate}>
            {report.weekStartDate}
          </time>
          {ready && report.weeklyRateKg != null && !compact && (
            <span className={styles.rateTag}>
              {t(($) => $.weight.weeklyReport.weeklyRate, {
                rate:
                  report.weeklyRateKg > 0
                    ? `+${formatMetricValue(report.weeklyRateKg)}`
                    : formatMetricValue(report.weeklyRateKg),
              })}
            </span>
          )}
        </div>

        {ready && report.recommendedTargets ? (
          <div className={styles.telemetryGrid}>
            <div className={styles.tdeeColumn}>
              <div className={styles.tdeeFlow}>
                <span className={styles.previousFigure}>{Math.round(previousTdee)}</span>
                <ArrowIcon direction="right" className={styles.flowArrow} />
                <strong className={styles.currentFigure}>{Math.round(currentTdee)}</strong>
                <span className={styles.unit}>KCAL</span>
                <span
                  className={styles.deltaTag}
                  data-direction={tdeeDiff > 0 ? 'up' : tdeeDiff < 0 ? 'down' : 'flat'}
                >
                  {signedInteger(tdeeDiff)}
                </span>
              </div>
              <p className={styles.summaryText}>
                {t(($) => $.weight.weeklyReport.headline, {
                  previous: Math.round(previousTdee),
                  current: Math.round(currentTdee),
                  diff: signedInteger(tdeeDiff),
                })}
              </p>
            </div>

            {!compact && (
              <div className={styles.macroColumn}>
                <div className={styles.macroHead}>
                  <span className={styles.macroCalories}>
                    <strong className={styles.macroFigure}>
                      {report.recommendedTargets.caloriesKcal}
                    </strong>
                    <span className={styles.unitSmall}>KCAL</span>
                  </span>
                  {report.targetDeltaKcal != null && report.targetDeltaKcal !== 0 && (
                    <span className={styles.targetDelta}>
                      {signedInteger(report.targetDeltaKcal)} KCAL
                    </span>
                  )}
                </div>
                <svg
                  className={styles.macroBar}
                  viewBox="0 0 240 5"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <rect
                    className={styles.macroProtein}
                    x={0}
                    y={0}
                    width={proteinW}
                    height={5}
                    rx={2.5}
                  />
                  <rect
                    className={styles.macroCarbs}
                    x={proteinW + gap}
                    y={0}
                    width={carbsW}
                    height={5}
                    rx={2.5}
                  />
                  <rect
                    className={styles.macroFat}
                    x={proteinW + gap + carbsW + gap}
                    y={0}
                    width={fatW}
                    height={5}
                    rx={2.5}
                  />
                </svg>
                <div className={styles.macroLegend}>
                  <span>
                    {nutrition(($) => $.summary.protein)} <strong>{proteinG}g</strong>
                  </span>
                  <span>
                    {nutrition(($) => $.summary.carbs)} <strong>{carbsG}g</strong>
                  </span>
                  <span>
                    {nutrition(($) => $.summary.fat)} <strong>{fatG}g</strong>
                  </span>
                </div>
              </div>
            )}

            {compact && (
              <p className={styles.compactSubline}>
                {t(($) => $.weight.weeklyReport.recommendation, {
                  calories: report.recommendedTargets.caloriesKcal,
                  protein: proteinG,
                  carbs: carbsG,
                  fat: fatG,
                  delta:
                    report.targetDeltaKcal != null ? signedInteger(report.targetDeltaKcal) : '0',
                })}
              </p>
            )}
          </div>
        ) : (
          <div className={styles.insufficient}>
            <p className={styles.insufficientTitle}>
              {t(($) => $.weight.weeklyReport.insufficientTitle)}
            </p>
            <p className={styles.summaryText}>{t(($) => $.weight.weeklyReport.insufficientBody)}</p>
          </div>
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
            <ArrowButtonContent direction="right" label={t(($) => $.weight.weeklyReport.apply)} />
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
