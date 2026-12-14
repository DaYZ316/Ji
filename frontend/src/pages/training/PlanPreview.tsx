import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n/format'
import { EditActionMenu } from '@/shared/jio/aiEdit/EditActionMenu'
import { getLocale } from '@/shared/i18n/i18n'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { Button, ButtonLink } from '@/shared/ui/Button'
import type { ContextExercise } from '@/shared/ui/glossary/exerciseMatcher'
import { ExerciseTerm } from '@/shared/ui/glossary/ExerciseTerm'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { type Plan, type PlanSummary, planPath } from './api'
import { exerciseName } from './exerciseName'
import { planDetailRoute } from './planRoutes'
import { useTrainingResource } from './useTrainingResource'
import { RecordLabel } from './ValuesFields'
import styles from './PlanPreview.module.css'

export function PlanPreview({
  summary,
  busy,
  onQuickLog,
}: {
  summary: PlanSummary
  busy: boolean
  onQuickLog?: (plan: PlanSummary) => void
}) {
  return summary.exerciseCount > 0 ? (
    <PlanPreviewWithExercises summary={summary} busy={busy} onQuickLog={onQuickLog} />
  ) : (
    <PlanPreviewView summary={summary} busy={busy} onQuickLog={onQuickLog} />
  )
}

function PlanPreviewWithExercises({
  summary,
  busy,
  onQuickLog,
}: {
  summary: PlanSummary
  busy: boolean
  onQuickLog?: (plan: PlanSummary) => void
}) {
  const plan = useTrainingResource<Plan>(planPath(summary.id))
  return <PlanPreviewView summary={summary} busy={busy} plan={plan} onQuickLog={onQuickLog} />
}

function PlanPreviewView({
  summary,
  busy,
  plan,
  onQuickLog,
}: {
  summary: PlanSummary
  busy: boolean
  plan?: { data?: Plan; loaded?: boolean }
  onQuickLog?: (plan: PlanSummary) => void
}) {
  const { t } = useTranslation('training')
  const locale = getLocale()
  const headingReveal = useReveal<HTMLElement>()
  const contextExercises = useMemo<ContextExercise[] | undefined>(
    () =>
      plan?.data?.exercises.map((item) => ({
        id: item.exerciseId,
        name: exerciseName(item, locale),
        snapshot: item.snapshot,
      })),
    [plan?.data?.exercises, locale],
  )
  return (
    <section className={styles.preview} aria-labelledby="plan-preview-title">
      <header ref={headingReveal} className={styles.heading}>
        <div className={styles.headingTop}>
          <div className={styles.headingMain}>
            <h2 id="plan-preview-title" aria-live="polite">
              {summary.name}
            </h2>
            <p className={styles.updated}>
              {t(($) => $.planUpdated)}{' '}
              <time dateTime={summary.updatedAt}>
                {formatDate(summary.updatedAt, locale, {
                  year: 'numeric',
                  month: 'numeric',
                  day: 'numeric',
                })}
              </time>
            </p>
          </div>
          <div className={styles.headingActions}>
            <EditActionMenu
              variant="icon"
              size="sm"
              targetType="TRAINING_PLAN"
              targetId={summary.id}
              targetName={summary.name}
              ariaLabel={t(($) => $.edit)}
              tooltip={t(($) => $.edit)}
              manualTo={'/training/plans/' + encodeURIComponent(summary.id)}
              disabled={busy}
            />
            {onQuickLog && summary.exerciseCount > 0 && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                width="compact"
                motion="rise"
                className={styles.detailButton}
                disabled={busy}
                onClick={() => onQuickLog(summary)}
              >
                {t(($) => $.quickLog.action)}
              </Button>
            )}
            <ButtonLink
              variant="secondary"
              size="sm"
              width="compact"
              motion="rise"
              className={styles.detailButton}
              to={planDetailRoute(summary.id)}
              aria-disabled={busy || undefined}
              onClick={(event) => {
                if (busy) event.preventDefault()
              }}
            >
              {t(($) => $.previewDetail)}
              <ArrowIcon direction="up-right" />
            </ButtonLink>
          </div>
        </div>
        {summary.notes.trim() && (
          <p className={styles.notes}>
            <GlossaryText text={summary.notes} exercises contextExercises={contextExercises} />
          </p>
        )}
      </header>
      {summary.exerciseCount > 0 && plan && (
        <PlanPreviewLineupView
          key={summary.id + ':' + summary.version}
          summary={summary}
          plan={plan}
          showReadings={false}
        />
      )}
    </section>
  )
}

export function PlanPreviewLineup({
  summary,
  grid = false,
  showReadings = true,
}: {
  summary: PlanSummary
  grid?: boolean
  showReadings?: boolean
}) {
  const plan = useTrainingResource<Plan>(planPath(summary.id))
  return (
    <PlanPreviewLineupView summary={summary} plan={plan} grid={grid} showReadings={showReadings} />
  )
}

function PlanPreviewLineupView({
  summary,
  plan,
  grid = false,
  showReadings = true,
}: {
  summary: PlanSummary
  plan: { data?: Plan; loaded?: boolean }
  grid?: boolean
  showReadings?: boolean
}) {
  const { t } = useTranslation('training')
  return (
    <LoadingRegion
      pending={!plan.loaded}
      label={t(($) => $.loadingPlan)}
      fallback={
        <PreviewLineupSkeleton
          rowCount={Math.min(summary.exerciseCount, 3)}
          grid={grid}
          showReadings={showReadings}
        />
      }
    >
      {plan.data && <Lineup plan={plan.data} grid={grid} showReadings={showReadings} />}
    </LoadingRegion>
  )
}

function Lineup({
  plan,
  grid = false,
  showReadings = true,
}: {
  plan: Plan
  grid?: boolean
  showReadings?: boolean
}) {
  const { t } = useTranslation('training')
  const reveal = useReveal<HTMLDivElement>()
  const locale = getLocale()
  const rests = plan.exercises.flatMap((item) =>
    item.sets.map((set) => set.restSeconds ?? item.restSeconds),
  )
  const restSeconds = rests.slice(0, -1).reduce((total, rest) => total + rest, 0)
  const minutes = restSeconds >= 60
  const readings = [
    [t(($) => $.summaryExercises), plan.exercises.length, t(($) => $.itemsUnit)],
    [t(($) => $.summarySets), rests.length, t(($) => $.setsUnit)],
    [
      t(($) => $.summaryRest),
      minutes ? Math.round(restSeconds / 60) : restSeconds,
      minutes ? t(($) => $.minutesUnit) : t(($) => $.seconds),
    ],
  ] as const
  const hasThumbnails = plan.exercises.some((item) => Boolean(item.snapshot.thumbnail))
  return (
    <div ref={reveal}>
      {showReadings && (
        <dl className={grid ? `${styles.readings} ${styles.readingsEmbedded}` : styles.readings}>
          {readings.map(([label, value, unit]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                <strong>{value}</strong> <span>{unit}</span>
              </dd>
            </div>
          ))}
        </dl>
      )}
      <h3 className={styles.lineupTitle}>{t(($) => $.previewExercises)}</h3>
      <ol
        className={grid ? `${styles.lineup} ${styles.lineupGrid}` : styles.lineup}
        data-thumbs={hasThumbnails || undefined}
        role="list"
      >
        {plan.exercises.map((item, index) => (
          <li key={item.id}>
            <span className={styles.index} aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            {hasThumbnails &&
              (item.snapshot.thumbnail ? (
                <img className={styles.thumb} src={item.snapshot.thumbnail} loading="lazy" alt="" />
              ) : (
                <span className={styles.thumbPlaceholder} aria-hidden="true" />
              ))}
            <span className={styles.exercise}>
              <strong>
                <ExerciseTerm exerciseId={item.exerciseId} snapshot={item.snapshot}>
                  {exerciseName(item, locale)}
                </ExerciseTerm>
              </strong>
              <span>
                <RecordLabel type={item.recordType} />
              </span>
            </span>
            <span className={styles.setCount}>
              {t(($) => $.setCount, { count: item.sets.length })}
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}

export function PreviewSkeleton() {
  const headingReveal = useReveal<HTMLDivElement>()
  return (
    <div className={styles.preview} aria-hidden="true">
      <div ref={headingReveal} className={`${styles.heading} ${styles.headingSkeleton}`}>
        <div className={styles.headingTop}>
          <div className={styles.headingMain}>
            <Skeleton />
            <div className={styles.updated}>
              <Skeleton />
            </div>
          </div>
          <span className={styles.detailButtonSkeleton}>
            <Skeleton />
          </span>
        </div>
      </div>
      <PreviewLineupSkeleton rowCount={3} showReadings={false} />
    </div>
  )
}

function PreviewLineupSkeleton({
  rowCount,
  grid = false,
  showReadings = true,
}: {
  rowCount: number
  grid?: boolean
  showReadings?: boolean
}) {
  const reveal = useReveal<HTMLDivElement>()
  return (
    <div ref={reveal} aria-hidden="true">
      {showReadings && (
        <dl
          className={
            grid
              ? `${styles.readings} ${styles.readingsEmbedded} ${styles.readingsSkeleton}`
              : `${styles.readings} ${styles.readingsSkeleton}`
          }
        >
          {[0, 1, 2].map((column) => (
            <div key={column}>
              <dt>
                <Skeleton />
              </dt>
              <dd>
                <Skeleton />
                <Skeleton />
              </dd>
            </div>
          ))}
        </dl>
      )}
      <div className={`${styles.lineupTitle} ${styles.lineupTitleSkeleton}`}>
        <Skeleton />
      </div>
      <ol
        className={
          grid
            ? `${styles.lineup} ${styles.lineupGrid} ${styles.lineupSkeleton}`
            : `${styles.lineup} ${styles.lineupSkeleton}`
        }
      >
        {Array.from({ length: rowCount }, (_, row) => (
          <li key={row}>
            <span className={styles.index}>
              <Skeleton />
            </span>
            <span className={styles.exercise}>
              <Skeleton />
              <Skeleton />
            </span>
            <span className={styles.setCount}>
              <Skeleton />
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
