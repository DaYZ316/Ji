import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { AddIcon } from '@/shared/ui/AddIcon'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { FloatingField } from '@/shared/ui/FloatingField'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { ExerciseAdminGuard } from './ExerciseAdminGuard'
import { useExerciseResource } from './useExerciseResource'
import type { ExercisePage, Metadata } from './api'
import styles from './AdminExercisesPage.module.css'

export function AdminExercisesPage() {
  return (
    <Shell wide>
      <ExerciseAdminGuard>
        <AdminLibrary />
      </ExerciseAdminGuard>
    </Shell>
  )
}
function AdminLibrary() {
  const { t } = useTranslation('exercises')
  const [params, setParams] = useSearchParams()
  const query = params.get('query') || ''
  const status = params.get('status') || ''
  const [draft, setDraft] = useState({ query, value: query })
  const parsed = Number(params.get('page') || 0)
  const page = Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 1000000 ? parsed : 0
  const request = new URLSearchParams({ query, page: String(page), size: '10' })
  if (status) request.set('status', status)
  const { data, error } = useExerciseResource<ExercisePage>(
    '/api/v1/admin/exercises?' + request.toString(),
    getLocale(),
  )
  const { data: meta } = useExerciseResource<Metadata>('/api/v1/exercises/metadata', getLocale())
  const returnTo = '/admin/exercises' + (params.size ? '?' + params.toString() : '')
  function change(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'page') next.delete('page')
    setParams(next)
  }
  function search(event: FormEvent) {
    event.preventDefault()
    change('query', (draft.query === query ? draft.value : query).trim())
  }
  return (
    <>
      <AdminNavigation />
      <div className={styles.heading}>
        <div>
          <h1>{t(($) => $.adminTitle)}</h1>
          <p>{t(($) => $.adminIntro)}</p>
        </div>
        <Link
          className="button"
          to={'/admin/exercises/new?returnTo=' + encodeURIComponent(returnTo)}
        >
          {t(($) => $.createSystem)} <AddIcon />
        </Link>
      </div>
      <div className={styles.toolbar}>
        <SegmentedControl
          label={t(($) => $.status)}
          value={status}
          options={(['', 'DRAFT', 'ACTIVE', 'ARCHIVED'] as const).map((value) => ({
            value,
            label: value ? t(($) => $.states[value]) : t(($) => $.any),
          }))}
          onChange={(value) => change('status', value)}
        />
        <form className={styles.search} onSubmit={search}>
          <div className={styles.searchLabel}>
            <FloatingField label={t(($) => $.query)}>
              <input
                maxLength={128}
                value={draft.query === query ? draft.value : query}
                onChange={(event) => setDraft({ query, value: event.target.value })}
                placeholder={t(($) => $.searchPlaceholder)}
              />
            </FloatingField>
          </div>
          <button>{t(($) => $.search)}</button>
          <button
            type="button"
            className={styles.quietButton}
            onClick={() => {
              setParams({})
              setDraft({ query: '', value: '' })
            }}
          >
            {t(($) => $.clear)}
          </button>
        </form>
      </div>
      <section
        className={styles.results}
        aria-label={t(($) => $.results)}
        aria-busy={!data && !error}
      >
        {data ? (
          <>
            <p className={styles.resultCount} role="status">
              {t(($) => $.total, { count: data.totalElements })}
            </p>
            {data.items.length ? (
              <div
                className={styles.tableScroll}
                tabIndex={0}
                role="region"
                aria-label={t(($) => $.results)}
              >
                <table className={styles.table}>
                  <thead>
                    <tr>
                      {[
                        t(($) => $.name),
                        t(($) => $.muscle),
                        t(($) => $.equipment),
                        t(($) => $.media),
                        t(($) => $.status),
                        t(($) => $.edit),
                      ].map((label) => (
                        <th key={label} scope="col">
                          {label}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {data.items.map((item) => (
                      <tr key={item.id}>
                        <td>
                          <Link
                            to={
                              '/admin/exercises/' +
                              item.id +
                              '?returnTo=' +
                              encodeURIComponent(returnTo)
                            }
                          >
                            <strong>{item.name}</strong>
                            <small>{item.englishName}</small>
                          </Link>
                        </td>
                        <td>
                          {item.primaryMuscles.map((v) => meta?.muscles[v] || v).join(' / ') || '—'}
                        </td>
                        <td>
                          {item.equipment.map((v) => meta?.equipment[v] || v).join(' / ') || '—'}
                        </td>
                        <td className={styles.media}>
                          {item.thumbnail ? t(($) => $.mediaPresent) : t(($) => $.noMedia)}
                        </td>
                        <td>
                          <span className={styles.status} data-state={item.status}>
                            {t(($) => $.states[item.status])}
                          </span>
                        </td>
                        <td>
                          <Link
                            to={
                              '/admin/exercises/' +
                              item.id +
                              '/edit?returnTo=' +
                              encodeURIComponent(returnTo)
                            }
                          >
                            {t(($) => $.edit)} ↗
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className={styles.empty}>{page ? t(($) => $.outOfRange) : t(($) => $.empty)}</p>
            )}
            <nav className={styles.pagination} aria-label={t(($) => $.pagination)}>
              <button disabled={!page} onClick={() => change('page', String(page - 1))}>
                {t(($) => $.previous)}
              </button>
              <span>
                {data.totalPages > 0 &&
                  t(($) => $.page, { page: page + 1, total: data.totalPages })}
              </span>
              <button
                disabled={page + 1 >= data.totalPages}
                onClick={() => change('page', String(page + 1))}
              >
                {t(($) => $.next)}
              </button>
            </nav>
          </>
        ) : (
          !error && <ContentSkeleton variant="list" label={t(($) => $.loading)} />
        )}
      </section>
    </>
  )
}
