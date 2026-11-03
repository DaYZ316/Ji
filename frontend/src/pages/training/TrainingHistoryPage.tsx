import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Pagination } from '@/shared/ui/Pagination'
import { useTrainingResource } from './useTrainingResource'
import { workoutPath, type History } from './api'
import styles from './Training.module.css'

export function TrainingHistoryPage() {
  const { t } = useTranslation('training')
  const [params, setParams] = useSearchParams()
  const parsed = Number(params.get('page') ?? 0)
  const page = Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 1000000 ? parsed : 0
  const result = useTrainingResource<History>(workoutPath() + '?page=' + page + '&size=10')
  return (
    <Shell wide contentLang="zh-CN">
      <header className={styles.heading}>
        <h1>{t(($) => $.history)}</h1>
        <Link to="/training">{t(($) => $.back)}</Link>
      </header>
      {!result.loaded && <LoadingState label={t(($) => $.saving)} />}
      {result.data?.totalElements === 0 && (
        <p className={styles.empty}>{t(($) => $.emptyHistory)}</p>
      )}
      <ul className={styles.planList}>
        {result.data?.items.map((session) => (
          <li key={session.id} className={styles.planRow}>
            <Link className={styles.planName} to={'/training/workouts/' + session.id}>
              {session.name}
            </Link>
            <span>{new Date(session.startedAt).toLocaleString()}</span>
            <span>{t(($) => $.statuses[session.status])}</span>
            <span>
              {t(($) => $.completed, {
                count: session.completedSets,
                total: session.totalSets,
              })}
            </span>
          </li>
        ))}
      </ul>
      {result.data && (
        <Pagination
          page={page}
          totalPages={result.data.totalPages}
          onPageChange={(value) => setParams({ page: String(value) })}
          label={t(($) => $.history)}
        />
      )}
    </Shell>
  )
}
