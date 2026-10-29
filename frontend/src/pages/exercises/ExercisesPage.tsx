import { FloatingField } from '@/shared/ui/FloatingField'
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { ExerciseAdminGuard } from './ExerciseAdminGuard'
import { useExerciseResource } from './useExerciseResource'
import type { ExercisePage, Metadata } from './api'
import styles from './ExerciseLibrary.module.css'

export function ExercisesPage({ admin = false }: { admin?: boolean }) {
  return (
    <Shell wide>
      {admin ? (
        <ExerciseAdminGuard>
          <Library admin />
        </ExerciseAdminGuard>
      ) : (
        <Library admin={false} />
      )}
    </Shell>
  )
}

function Library({ admin }: { admin: boolean }) {
  const { t } = useTranslation('exercises')
  const { user } = useCurrentUser()
  const [params, setParams] = useSearchParams()
  const query = params.get('query') || ''
  const view = ['ALL', 'FAVORITES', 'MINE'].includes(params.get('view') || '')
    ? params.get('view') || 'ALL'
    : 'ALL'
  const parsedPage = Number(params.get('page') || 0)
  const page =
    Number.isSafeInteger(parsedPage) && parsedPage >= 0 && parsedPage <= 1000000 ? parsedPage : 0
  const [draft, setDraft] = useState({ query, value: query })
  const searchValue = draft.query === query ? draft.value : query
  const { data: meta } = useExerciseResource<Metadata>('/api/v1/exercises/metadata', getLocale())
  const apiParams = new URLSearchParams({ query, page: String(page), size: '30' })
  if (!admin) apiParams.set('view', view)
  for (const key of admin
    ? ['status']
    : ['muscle', 'equipment', 'category', 'recordType', 'archived']) {
    const value = params.get(key)
    if (value) apiParams.set(key, value)
  }
  const { data, error } = useExerciseResource<ExercisePage>(
    `/api/v1/${admin ? 'admin/' : ''}exercises?${apiParams}`,
  )
  const base = admin ? '/admin/exercises' : '/exercises'
  const returnTo = base + (params.size ? '?' + params.toString() : '')
  function change(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    next.delete('page')
    if (key === 'view') next.delete('archived')
    setParams(next)
  }
  function search(event: FormEvent) {
    event.preventDefault()
    change('query', searchValue.trim())
  }
  const filters = admin
    ? ([
        [
          'status',
          t(($) => $.status),
          {
            DRAFT: t(($) => $.states.DRAFT),
            ACTIVE: t(($) => $.states.ACTIVE),
            ARCHIVED: t(($) => $.states.ARCHIVED),
          },
        ],
      ] as const)
    : ([
        ['muscle', t(($) => $.muscle), meta?.muscles],
        ['equipment', t(($) => $.equipment), meta?.equipment],
        ['category', t(($) => $.category), meta?.categories],
        ['recordType', t(($) => $.recordType), meta?.recordTypes],
      ] as const)
  const activeFilters = filters.filter(([key]) => Boolean(params.get(key))).length
  return (
    <>
      <div className={styles.heading}>
        <div>
          <h1>{admin ? t(($) => $.adminTitle) : t(($) => $.title)}</h1>
          <p>{admin ? t(($) => $.adminIntro) : t(($) => $.intro)}</p>
        </div>
        <div className={styles.actions}>
          {!admin && user?.role === 'ADMIN' && (
            <Link to="/admin/exercises">{t(($) => $.manage)}</Link>
          )}
          <Link className="button" to={base + '/new?returnTo=' + encodeURIComponent(returnTo)}>
            {admin ? t(($) => $.createSystem) : t(($) => $.create)}
          </Link>
        </div>
      </div>
      {!admin && (
        <nav className={styles.tabs} aria-label={t(($) => $.title)}>
          {(
            [
              ['ALL', t(($) => $.all)],
              ['FAVORITES', t(($) => $.favorites)],
              ['MINE', t(($) => $.mine)],
            ] as const
          ).map(([value, label]) => (
            <button
              type="button"
              className="secondary"
              key={value}
              aria-pressed={view === value}
              onClick={() => change('view', value)}
            >
              {label}
            </button>
          ))}
        </nav>
      )}
      <div className={styles.libraryLayout}>
        <aside className={styles.sidebar} aria-label={t(($) => $.filters)}>
          <details className={styles.filters} open>
            <summary>
              {t(($) => $.filters)}
              {activeFilters > 0 && <span className={styles.filterCount}>{activeFilters}</span>}
            </summary>
            <div className={styles.filterGrid}>
              {filters.map(([key, label, values]) => (
                <div data-field key={key}>
                  <FloatingField label={label}>
                    <select
                      disabled={!admin && !meta}
                      value={params.get(key) || ''}
                      onChange={(event) => change(key, event.target.value)}
                    >
                      <option value="">{t(($) => $.any)}</option>
                      {Object.entries(values || {}).map(([code, text]) => (
                        <option value={code} key={code}>
                          {text}
                        </option>
                      ))}
                    </select>
                  </FloatingField>
                </div>
              ))}
            </div>
          </details>
        </aside>
        <section
          className={styles.results}
          aria-label={t(($) => $.results)}
          aria-busy={!data && !error}
        >
          <form className={styles.search} onSubmit={search}>
            <div data-field className={styles.searchLabel}>
              <FloatingField label={t(($) => $.query)}>
                <input
                  id="exercise-query"
                  maxLength={128}
                  value={searchValue}
                  onChange={(event) => setDraft({ query, value: event.target.value })}
                  placeholder={t(($) => $.searchPlaceholder)}
                />
              </FloatingField>
            </div>
            <button>{t(($) => $.search)}</button>
            <button
              type="button"
              className="secondary"
              onClick={() => {
                setDraft({ query: '', value: '' })
                setParams({})
              }}
            >
              {t(($) => $.clear)}
            </button>
          </form>
          {!admin && view === 'MINE' && (
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={params.get('archived') === 'true'}
                onChange={(event) => change('archived', event.target.checked ? 'true' : '')}
              />
              {t(($) => $.archived)}
            </label>
          )}
          {data ? (
            <>
              <div className={styles.resultCount} role="status">
                {t(($) => $.total, { count: data.totalElements })}
              </div>
              {data.items.length === 0 ? (
                <p className={styles.empty}>
                  {page > 0
                    ? t(($) => $.outOfRange)
                    : view === 'FAVORITES'
                      ? t(($) => $.emptyFavorites)
                      : t(($) => $.empty)}
                </p>
              ) : (
                <ul className={styles.list}>
                  {data.items.map((item) => (
                    <li key={item.id}>
                      <Link
                        className={styles.row}
                        to={base + '/' + item.id + '?returnTo=' + encodeURIComponent(returnTo)}
                      >
                        {item.thumbnail ? (
                          <img
                            className={styles.thumbnail}
                            src={item.thumbnail}
                            alt=""
                            loading="lazy"
                            width={72}
                            height={72}
                          />
                        ) : (
                          <span className={styles.thumbnailFallback} aria-hidden="true">
                            {Array.from(item.name)[0]}
                          </span>
                        )}
                        <div className={styles.rowIdentity}>
                          <strong>{item.name}</strong>
                          <span>{item.englishName}</span>
                        </div>
                        <div className={styles.rowMeta}>
                          <span>
                            {item.primaryMuscles
                              .map((code) => meta?.muscles[code] || code)
                              .join(' / ')}
                          </span>
                          <span>
                            {item.equipment
                              .map((code) => meta?.equipment[code] || code)
                              .join(' / ')}
                          </span>
                        </div>
                        <div className={styles.rowState}>
                          {admin
                            ? t(($) => $.states[item.status])
                            : item.favorite
                              ? t(($) => $.favorites)
                              : t(($) => $.origins[item.origin])}
                          <span aria-hidden="true">↗</span>
                        </div>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
              <nav className={styles.pagination} aria-label={t(($) => $.pagination)}>
                <span>
                  {data.totalPages > 0 &&
                    t(($) => $.page, { page: page + 1, total: data.totalPages })}
                </span>
                <div className={styles.actions}>
                  <button
                    className="secondary"
                    disabled={page === 0}
                    onClick={() => {
                      const next = new URLSearchParams(params)
                      next.set('page', String(page - 1))
                      setParams(next)
                    }}
                  >
                    {t(($) => $.previous)}
                  </button>
                  <button
                    className="secondary"
                    disabled={page + 1 >= data.totalPages}
                    onClick={() => {
                      const next = new URLSearchParams(params)
                      next.set('page', String(page + 1))
                      setParams(next)
                    }}
                  >
                    {t(($) => $.next)}
                  </button>
                </div>
              </nav>
            </>
          ) : (
            !error && <ContentSkeleton label={t(($) => $.loading)} variant="list" />
          )}
        </section>
      </div>
    </>
  )
}
