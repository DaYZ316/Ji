import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { requestJson, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { Shell } from '@/shared/layout/Shell'
import { Button } from '@/shared/ui/Button'
import { BackLink } from '@/shared/ui/BackLink'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useJio } from '@/shared/jio/context'
import { JioStart } from './JioStart'
import { JioTask } from './JioTask'
import { taskPath, type TaskCard, type Slice } from './jioApi'
import styles from './Jio.module.css'

export function JioPage() {
  const { id } = useParams()
  const { t } = useTranslation('jio')
  const jio = useJio()
  useEffect(() => {
    if (id) jio.select(id)
  }, [id, jio])
  return (
    <Shell wide contentLang="zh-CN">
      {id ? (
        <>
          <BackLink to="/ai" label={t(($) => $.back)} />
          <JioTask key={id} id={id} />
        </>
      ) : (
        <>
          <header className={styles.heading}>
            <div>
              <p className={styles.eyebrow}>Jio</p>
              <h1>{t(($) => $.title)}</h1>
              <p>{t(($) => $.description)}</p>
            </div>
            <Link to="/ai/memories">{t(($) => $.memories)} ↗</Link>
          </header>
          <Workspace onSelect={jio.select} />
        </>
      )}
    </Shell>
  )
}
function Workspace({ onSelect }: { onSelect: (id: string) => void }) {
  const { t } = useTranslation('jio')
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [filter, setFilter] = useState('ALL')
  const [page, setPage] = useState(0)
  const [tasks, setTasks] = useState<Slice<TaskCard>>()
  const [loaded, setLoaded] = useState(false)
  const [error, setError] = useState<ErrorDescription>()
  useErrorNotification('jio-workspace', error)
  useEffect(() => {
    const abort = new AbortController()
    let timer: ReturnType<typeof setTimeout> | undefined
    const load = async () => {
      try {
        const next = await requestJson<Slice<TaskCard>>(
          taskPath() + '?filter=' + filter + '&page=' + page,
          { signal: abort.signal },
        )
        if (!abort.signal.aborted) {
          setTasks(next)
          if (
            next.items.some(
              (item) => item.displayState === 'GENERATING' || item.displayState === 'QUEUED',
            )
          )
            timer = setTimeout(() => {
              void load()
            }, 2000)
        }
      } catch (failure) {
        if (!abort.signal.aborted) setError(describeError(failure))
      } finally {
        if (!abort.signal.aborted) setLoaded(true)
      }
    }
    void load()
    return () => {
      abort.abort()
      clearTimeout(timer)
    }
  }, [filter, page])
  return (
    <div className={styles.workspace}>
      <JioStart
        key={params.toString()}
        context={{
          workoutId: params.get('workoutId') ?? undefined,
          planId: params.get('planId') ?? undefined,
        }}
        parentTaskId={params.get('parentTaskId') ?? undefined}
        onCreated={(id) => {
          onSelect(id)
          void navigate('/ai/tasks/' + id)
        }}
      />
      <section>
        <SegmentedControl
          label={t(($) => $.workspace)}
          value={filter}
          options={[
            { value: 'ALL', label: t(($) => $.all) },
            { value: 'OPEN', label: t(($) => $.active) },
            { value: 'WAITING', label: t(($) => $.waiting) },
            { value: 'COMPLETED', label: t(($) => $.completed) },
          ]}
          onChange={(value) => {
            setFilter(value)
            setPage(0)
          }}
        />
        {!loaded ? (
          <LoadingState label={t(($) => $.loading)} />
        ) : tasks?.items.length === 0 ? (
          <p className={styles.empty}>{t(($) => $.noTasks)}</p>
        ) : null}
        <ol className={styles.cards}>
          {tasks?.items.map((task) => (
            <li key={task.id}>
              <Link to={'/ai/tasks/' + task.id} onClick={() => onSelect(task.id)}>
                <span className={styles.eyebrow}>{t(($) => $.states[task.displayState])}</span>
                <h2>{task.title}</h2>
                <p>{task.summary}</p>
                <span className={styles.detailLink}>{t(($) => $.openTask)} ↗</span>
              </Link>
            </li>
          ))}
        </ol>
        {tasks && tasks.totalPages > 1 && (
          <div className={styles.actions}>
            <Button disabled={page === 0} onClick={() => setPage(page - 1)}>
              {t(($) => $.previousPage)}
            </Button>
            <Button disabled={page + 1 >= tasks.totalPages} onClick={() => setPage(page + 1)}>
              {t(($) => $.nextPage)}
            </Button>
          </div>
        )}
      </section>
    </div>
  )
}
