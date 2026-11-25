import { useState } from 'react'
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

const RULER_TICKS = [6, 27, 48, 69, 90, 111, 132, 153, 174]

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
  const [armed, setArmed] = useState(false)

  if (!report || report.dismissedAt) return null
  if (compact && (report.status !== 'READY' || report.appliedAt)) return null

  const ready =
    report.status === 'READY' && report.currentTdeeKcal != null && report.recommendedTargets != null
  const previousTdee = report.previousTdeeKcal ?? report.formulaTdeeKcal
  const currentTdee = report.currentTdeeKcal ?? report.formulaTdeeKcal
  const tdeeDiff = currentTdee - previousTdee

  const rawShift = Math.max(-64, Math.min(64, (tdeeDiff / 160) * 56))
  const visualShift = tdeeDiff === 0 ? 0 : Math.sign(tdeeDiff) * Math.max(20, Math.abs(rawShift))
  const prevX = Math.round((90 - visualShift * 0.45) * 10) / 10
  const currX = Math.round((90 + visualShift * 0.55) * 10) / 10

  const proteinG = report.recommendedTargets ? Math.round(report.recommendedTargets.proteinG) : 0
  const carbsG = report.recommendedTargets ? Math.round(report.recommendedTargets.carbsG) : 0
  const fatG = report.recommendedTargets ? Math.round(report.recommendedTargets.fatG) : 0
  const totalMacroKcal = Math.max(1, proteinG * 4 + carbsG * 4 + fatG * 9)
  const gap = 3
  const usableW = 240 - gap * 2
  const proteinW = Math.max(6, ((proteinG * 4) / totalMacroKcal) * usableW)
  const carbsW = Math.max(6, ((carbsG * 4) / totalMacroKcal) * usableW)
  const fatW = Math.max(6, usableW - proteinW - carbsW)

  const srSummary =
    ready && report.recommendedTargets
      ? `${t(($) => $.weight.weeklyReport.headline, {
          previous: Math.round(previousTdee),
          current: Math.round(currentTdee),
          diff: signedInteger(tdeeDiff),
        })} ${t(($) => $.weight.weeklyReport.recommendation, {
          calories: report.recommendedTargets.caloriesKcal,
          protein: proteinG,
          carbs: carbsG,
          fat: fatG,
          delta: report.targetDeltaKcal != null ? signedInteger(report.targetDeltaKcal) : '0',
        })}`
      : undefined

  return (
    <aside
      className={styles.strip}
      data-compact={compact ? 'true' : undefined}
      data-status={report.status}
      data-applied={report.appliedAt ? 'true' : undefined}
      data-armed={armed ? 'true' : undefined}
      aria-label={t(($) => $.weight.weeklyReport.title)}
    >
      <span className={styles.topGauge} aria-hidden="true" />

      <div className={styles.headerRow}>
        <span className={styles.statusGroup}>
          <span className={styles.statusDot} aria-hidden="true" />
          <span className={styles.title}>
            {report.appliedAt
              ? t(($) => $.weight.weeklyReport.appliedBadge)
              : t(($) => $.weight.weeklyReport.badge)}
          </span>
        </span>
        <span className={styles.divider} aria-hidden="true" />
        <time className={styles.weekText} dateTime={report.weekStartDate}>
          {report.weekStartDate}
        </time>
        {ready && report.weeklyRateKg != null && (
          <>
            <span className={styles.divider} aria-hidden="true" />
            <span className={styles.rateTag}>
              {t(($) => $.weight.weeklyReport.weeklyRate, {
                rate:
                  report.weeklyRateKg > 0
                    ? `+${formatMetricValue(report.weeklyRateKg)}`
                    : formatMetricValue(report.weeklyRateKg),
              })}
            </span>
          </>
        )}
      </div>

      {ready && report.recommendedTargets ? (
        <div className={styles.stripMain}>
          {srSummary && <p className={styles.srOnly}>{srSummary}</p>}

          <div className={styles.tdeeColumn}>
            <div className={styles.tdeeFlow}>
              <span className={styles.previousFigure}>{Math.round(previousTdee)}</span>
              <ArrowIcon direction="right" className={styles.flowArrow} />
              <strong className={styles.currentFigure}>{Math.round(currentTdee)}</strong>
              <span className={styles.unit}>KCAL</span>
              <span
                className={styles.deltaText}
                data-direction={tdeeDiff > 0 ? 'up' : tdeeDiff < 0 ? 'down' : 'flat'}
              >
                {signedInteger(tdeeDiff)}
              </span>
            </div>

            <svg
              className={styles.shiftRuler}
              viewBox="0 0 180 14"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <line className={styles.rulerAxis} x1={6} y1={7} x2={174} y2={7} />
              {RULER_TICKS.map((x, index) => (
                <line
                  key={x}
                  className={index === 4 ? styles.rulerTickMajor : styles.rulerTick}
                  x1={x}
                  y1={index === 4 ? 3 : 5}
                  x2={x}
                  y2={index === 4 ? 11 : 9}
                />
              ))}
              {tdeeDiff !== 0 && (
                <line className={styles.rulerBridge} x1={prevX} y1={7} x2={currX} y2={7} />
              )}
              <circle className={styles.rulerPrevDot} cx={prevX} cy={7} r={2.8} />
              <circle className={styles.rulerCurrDot} cx={currX} cy={7} r={3.4} />
            </svg>
          </div>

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
              viewBox="0 0 240 4"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <rect
                className={styles.macroProtein}
                x={0}
                y={0}
                width={proteinW}
                height={4}
                rx={2}
              />
              <rect
                className={styles.macroCarbs}
                x={proteinW + gap}
                y={0}
                width={carbsW}
                height={4}
                rx={2}
              />
              <rect
                className={styles.macroFat}
                x={proteinW + gap + carbsW + gap}
                y={0}
                width={fatW}
                height={4}
                rx={2}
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

          {!report.appliedAt && (
            <div
              className={styles.actions}
              onPointerEnter={() => setArmed(true)}
              onPointerLeave={() => setArmed(false)}
              onFocus={() => setArmed(true)}
              onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setArmed(false)
              }}
            >
              <LoadingButton
                type="button"
                size="sm"
                width="auto"
                busy={applying}
                busyLabel={t(($) => $.weight.weeklyReport.applying)}
                disabled={applying || dismissing}
                onClick={() => onApply(report)}
              >
                <ArrowButtonContent
                  direction="right"
                  label={t(($) => $.weight.weeklyReport.apply)}
                />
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
        </div>
      ) : (
        <div className={styles.insufficient}>
          <p className={styles.insufficientTitle}>
            {t(($) => $.weight.weeklyReport.insufficientTitle)}
          </p>
          <p className={styles.summaryText}>{t(($) => $.weight.weeklyReport.insufficientBody)}</p>
        </div>
      )}
    </aside>
  )
}
