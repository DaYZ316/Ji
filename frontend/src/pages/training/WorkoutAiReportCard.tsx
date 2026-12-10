import type { RefObject } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { JioIcon } from '@/shared/jio/JioIcon'
import type { WorkoutAiReport, WorkoutAiReportStatus } from '@/shared/training/workoutAiReport'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { ButtonLink } from '@/shared/ui/Button'
import type { ContextExercise } from '@/shared/ui/glossary/exerciseMatcher'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Skeleton } from '@/shared/ui/Skeleton'
import styles from './WorkoutAiReportCard.module.css'

export type WorkoutAiReportCardProps = {
  id?: string
  cardRef?: RefObject<HTMLDivElement | null>
  status: WorkoutAiReportStatus
  report: WorkoutAiReport | null
  loaded: boolean
  starting: boolean
  fastAiEnabled: boolean
  contextExercises?: readonly ContextExercise[]
  onGenerate: () => void
}

export function WorkoutAiReportCard({
  id,
  cardRef,
  status,
  report,
  loaded,
  starting,
  fastAiEnabled,
  contextExercises,
  onGenerate,
}: WorkoutAiReportCardProps) {
  const { t } = useTranslation('training')
  const locale = getLocale()
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 })

  return (
    <div id={id} ref={cardRef} className={styles.aiReportCard}>
      <div className={styles.aiReportHeader}>
        <span className={styles.aiReportLabel}>
          <JioIcon active={false} className={styles.aiReportJio} />
          <span>{t(($) => $.report.aiReportTitle)}</span>
        </span>
        {status === 'READY' && report && (
          <time className={styles.aiReportTime} dateTime={report.generatedAt}>
            {t(($) => $.report.aiReportGeneratedAt, {
              time: formatDate(report.generatedAt, locale, {
                month: 'numeric',
                day: 'numeric',
                hour: 'numeric',
                minute: 'numeric',
              }),
            })}
          </time>
        )}
      </div>

      {!loaded ? (
        <div className={styles.aiReportSkeleton} aria-hidden="true">
          <Skeleton />
          <Skeleton />
        </div>
      ) : status === 'GENERATING' ? (
        <div className={styles.aiReportGenerating}>
          <p className={styles.aiReportHint}>{t(($) => $.report.aiReportGenerating)}</p>
          <div className={styles.aiReportSkeleton} aria-hidden="true">
            <Skeleton />
            <Skeleton />
            <Skeleton />
          </div>
        </div>
      ) : status === 'READY' && report ? (
        <div className={styles.aiReportBody}>
          <div className={styles.aiReportSummary}>
            <h3 className={styles.aiReportHeadline}>
              <GlossaryText text={report.headline} exercises contextExercises={contextExercises} />
            </h3>
            <p className={styles.aiReportReview}>
              <GlossaryText
                text={report.overallReview}
                exercises
                contextExercises={contextExercises}
              />
            </p>
          </div>

          <div className={styles.aiReportColumns}>
            <div className={styles.aiReportPanel}>
              <h4 className={styles.aiReportSubheading}>
                {t(($) => $.report.aiReportHighlightsTitle)}
              </h4>
              <ul className={styles.aiReportBulletList}>
                {report.highlights.map((item, idx) => (
                  <li key={idx}>
                    <GlossaryText text={item} exercises contextExercises={contextExercises} />
                  </li>
                ))}
              </ul>
            </div>
            <div className={styles.aiReportPanel}>
              <h4 className={styles.aiReportSubheading}>
                {t(($) => $.report.aiReportImprovementsTitle)}
              </h4>
              <ul className={styles.aiReportBulletList}>
                {report.improvements.map((item, idx) => (
                  <li key={idx}>
                    <GlossaryText text={item} exercises contextExercises={contextExercises} />
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className={styles.aiReportPanel}>
            <div className={styles.aiReportNutritionHead}>
              <div className={styles.aiReportTitleRow}>
                <h4 className={styles.aiReportSubheading}>
                  {t(($) => $.report.aiReportNutritionTitle)}
                </h4>
                <span className={styles.aiReportReference}>
                  {t(($) => $.report.postWorkoutReference)}
                </span>
              </div>
              <div className={styles.aiReportEnergyRow}>
                <div className={styles.aiReportEnergy}>
                  <strong className={styles.energyFigure}>
                    {number.format(report.nutrition.caloriesKcal)}
                  </strong>
                  <span className={styles.energyUnit}>
                    {t(($) => $.report.postWorkoutKcalUnit)}
                  </span>
                </div>
                <span className={styles.aiReportMacros}>
                  {t(($) => $.report.postWorkoutMacros, {
                    protein: report.nutrition.proteinG,
                    carbs: report.nutrition.carbsG,
                    fat: report.nutrition.fatG,
                  })}
                </span>
              </div>
              <p className={styles.aiReportTimingTip}>
                <GlossaryText text={report.nutrition.timingTip} />
              </p>
            </div>

            {report.nutrition.options.length > 0 && (
              <ul
                className={styles.aiReportOptions}
                aria-label={t(($) => $.report.aiReportNutritionTitle)}
              >
                {report.nutrition.options.map((opt, idx) => (
                  <li key={idx} className={styles.aiReportOption}>
                    <div className={styles.aiReportOptionHead}>
                      <span className={styles.aiReportOptionTitle}>
                        <GlossaryText text={opt.title} />
                      </span>
                      <span className={styles.aiReportOptionKcal}>
                        {t(($) => $.report.postWorkoutKcal, {
                          value: opt.caloriesKcal,
                        })}
                      </span>
                    </div>
                    <span className={styles.aiReportOptionMacros}>
                      {t(($) => $.report.postWorkoutMacros, {
                        protein: opt.proteinG,
                        carbs: opt.carbsG,
                        fat: opt.fatG,
                      })}
                    </span>
                    <p className={styles.aiReportOptionNote}>
                      <GlossaryText text={opt.note} />
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className={styles.aiReportPanel}>
            <h4 className={styles.aiReportSubheading}>
              {t(($) => $.report.aiReportRecoveryTitle)}
            </h4>
            <p className={styles.aiReportRestWindow}>
              <GlossaryText
                text={report.recovery.restWindow}
                exercises
                contextExercises={contextExercises}
              />
            </p>
            <ul className={styles.aiReportBulletList}>
              {report.recovery.tips.map((tip, idx) => (
                <li key={idx}>
                  <GlossaryText text={tip} exercises contextExercises={contextExercises} />
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : fastAiEnabled ? (
        <div className={styles.aiReportEmpty}>
          <div className={styles.aiReportEmptyCopy}>
            <strong className={styles.aiReportEmptyTitle}>
              {t(($) => $.report.aiReportEmptyTitle)}
            </strong>
            <p className={styles.aiReportHint}>
              <GlossaryText text={t(($) => $.report.aiReportEmptyDesc)} />
            </p>
          </div>
          <LoadingButton
            type="button"
            variant="primary"
            size="sm"
            width="auto"
            busy={starting}
            busyLabel={t(($) => $.report.aiReportGenerate)}
            disabled={starting}
            onClick={onGenerate}
          >
            <ArrowButtonContent direction="right" label={t(($) => $.report.aiReportGenerate)} />
          </LoadingButton>
        </div>
      ) : (
        <div className={styles.aiReportEmpty}>
          <p className={styles.aiReportHint}>{t(($) => $.report.aiReportUnavailable)}</p>
          <ButtonLink variant="secondary" size="sm" width="auto" to="/account/ai">
            {t(($) => $.report.aiReportSettingsLink)}
            <ArrowIcon direction="up-right" />
          </ButtonLink>
        </div>
      )}
    </div>
  )
}
