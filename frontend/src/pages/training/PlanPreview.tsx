import { useTranslation } from 'react-i18next'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { TextButtonLink } from '@/shared/ui/TextButton'
import { type Plan, type PlanSummary, planPath } from './api'
import { exerciseName } from './exerciseName'
import { planDetailRoute } from './planRoutes'
import { useTrainingResource } from './useTrainingResource'
import { RecordLabel } from './ValuesFields'
import styles from './PlanPreview.module.css'

export function PlanPreview({
  summary,
  busy,
  starting,
  startReason,
  onStart,
}: {
  summary: PlanSummary
  busy: boolean
  starting: boolean
  startReason?: string
  onStart: () => void
}) {
  const { t } = useTranslation('training')
  const reason = summary.exerciseCount ? startReason : t(($) => $.addExercisesFirst)
  return (
    <section className={styles.preview} aria-labelledby="plan-preview-title">
      <header className={styles.heading}>
        <h2 id="plan-preview-title" aria-live="polite">
          {summary.name}
        </h2>
        <div className={styles.metadata}>
          <p className={styles.updated}>
            {t(($) => $.planUpdated)}{' '}
            <time dateTime={summary.updatedAt}>
              {formatDate(summary.updatedAt, getLocale(), {
                year: 'numeric',
                month: 'numeric',
                day: 'numeric',
              })}
            </time>
          </p>
          <TextButtonLink
            className={styles.detailsLink}
            to={planDetailRoute(summary.id)}
            aria-disabled={busy || undefined}
            onClick={(event) => {
              if (busy) event.preventDefault()
            }}
          >
            {t(($) => $.previewDetail)}
            <ArrowIcon direction="up-right" />
          </TextButtonLink>
        </div>
      </header>
      {summary.notes.trim() && <p className={styles.notes}>{summary.notes}</p>}
      {summary.exerciseCount > 0 && (
        <PlanPreviewLineup key={summary.id + ':' + summary.version} id={summary.id} />
      )}
      <footer className={styles.actions}>
        {reason && (
          <p id="preview-start-reason" className={styles.updated}>
            {reason}
          </p>
        )}
        <LoadingButton
          type="button"
          busy={busy && starting}
          busyLabel={t(($) => $.startingWorkout)}
          disabled={busy || !!reason}
          aria-describedby={reason ? 'preview-start-reason' : undefined}
          onClick={onStart}
        >
          <ArrowButtonContent direction="right" label={t(($) => $.start)} />
        </LoadingButton>
      </footer>
    </section>
  )
}

function PlanPreviewLineup({ id }: { id: string }) {
  const { t } = useTranslation('training')
  const plan = useTrainingResource<Plan>(planPath(id))
  return (
    <LoadingRegion
      pending={!plan.loaded}
      label={t(($) => $.loadingPlan)}
      fallback={<PreviewSkeleton />}
    >
      {plan.data && <Lineup plan={plan.data} />}
    </LoadingRegion>
  )
}

function Lineup({ plan }: { plan: Plan }) {
  const { t } = useTranslation('training')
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
  return (
    <>
      <dl className={styles.readings}>
        {readings.map(([label, value, unit]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>
              <strong>{value}</strong> <span>{unit}</span>
            </dd>
          </div>
        ))}
      </dl>
      <h3 className={styles.lineupTitle}>{t(($) => $.previewExercises)}</h3>
      <ol className={styles.lineup} role="list">
        {plan.exercises.map((item, index) => (
          <li key={item.id}>
            <span className={styles.index} aria-hidden="true">
              {String(index + 1).padStart(2, '0')}
            </span>
            {item.snapshot.thumbnail ? (
              <img className={styles.thumb} src={item.snapshot.thumbnail} loading="lazy" alt="" />
            ) : (
              <span className={styles.thumb} aria-hidden="true" />
            )}
            <span className={styles.exercise}>
              <strong>{exerciseName(item, locale)}</strong>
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
    </>
  )
}

export function PreviewSkeleton() {
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <Skeleton />
      <Skeleton />
      <Skeleton />
    </div>
  )
}
