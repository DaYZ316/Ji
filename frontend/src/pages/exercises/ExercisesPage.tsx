import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { AddIcon } from '@/shared/ui/AddIcon'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { useCallback, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { FloatingField } from '@/shared/ui/FloatingField'
import { Detail } from './ExerciseDetailPage'
import { useExerciseMutation, useExerciseResource } from './useExerciseResource'
import { setFavorite, type ExercisePage, type ExerciseSummary, type Metadata } from './api'
import styles from './ExerciseLibrary.module.css'

const scrollPositions = new Map<string, number>()

export function ExercisesPage() {
  const { t } = useTranslation('exercises')
  const { user } = useCurrentUser()
  const [params, setParams] = useSearchParams()
  const query = params.get('query') || ''
  const [draft, setDraft] = useState({ query, value: query })
  const view = ['ALL', 'FAVORITES', 'MINE'].includes(params.get('view') || '')
    ? params.get('view') || 'ALL'
    : 'ALL'
  const parsed = Number(params.get('page') || 0)
  const page = Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 1000000 ? parsed : 0
  const selected = params.get('selected') || ''
  const apiParams = new URLSearchParams({ query, view, page: String(page), size: '10' })
  for (const key of ['muscle', 'equipment', 'category', 'recordType', 'archived']) {
    const value = params.get(key)
    if (value) apiParams.set(key, value)
  }
  const listKey = apiParams.toString()
  const restoreList = useCallback(
    (node: HTMLDivElement | null) => {
      if (node) node.scrollTop = scrollPositions.get(listKey) || 0
    },
    [listKey],
  )
  const { data, error } = useExerciseResource<ExercisePage>(
    '/api/v1/exercises?' + listKey,
    getLocale(),
  )
  const { data: meta } = useExerciseResource<Metadata>('/api/v1/exercises/metadata', getLocale())
  const returnTo = '/exercises' + (params.size ? '?' + params.toString() : '')
  function change(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'selected') {
      next.delete('selected')
      if (key !== 'page') next.delete('page')
    }
    if (key === 'view') next.delete('archived')
    setParams(next, { preventScrollReset: true })
  }
  function search(event: FormEvent) {
    event.preventDefault()
    change('query', (draft.query === query ? draft.value : query).trim())
  }
  const filters = [
    ['muscle', t(($) => $.muscle), meta?.muscles],
    ['equipment', t(($) => $.equipment), meta?.equipment],
    ['category', t(($) => $.category), meta?.categories],
    ['recordType', t(($) => $.recordType), meta?.recordTypes],
  ] as const
  const filter = ([key, label, values]: (typeof filters)[number]) => (
    <FloatingField label={label} key={key}>
      <SearchSelect
        disabled={!meta}
        value={params.get(key) || ''}
        onChange={(event) => change(key, event.target.value)}
      >
        <option value="">{t(($) => $.any)}</option>
        {Object.entries(values || {}).map(([code, text]) => (
          <option key={code} value={code}>
            {text}
          </option>
        ))}
      </SearchSelect>
    </FloatingField>
  )
  return (
    <Shell wide>
      <div className={styles.heading}>
        <div>
          <h1>{t(($) => $.title)}</h1>
          <p>{t(($) => $.intro)}</p>
        </div>
        <div className={styles.actions}>
          {user?.role === 'ADMIN' && <Link to="/admin/exercises">{t(($) => $.manage)} ↗</Link>}
          <Link className="button" to={'/exercises/new?returnTo=' + encodeURIComponent(returnTo)}>
            {t(($) => $.create)} <AddIcon />
          </Link>
        </div>
      </div>
      <SegmentedControl
        label={t(($) => $.title)}
        value={view}
        options={[
          { value: 'ALL', label: t(($) => $.all) },
          { value: 'FAVORITES', label: t(($) => $.favorites) },
          { value: 'MINE', label: t(($) => $.mine) },
        ]}
        onChange={(value) => change('view', value)}
      />
      <div className={styles.workspace}>
        <section className={styles.browser} aria-label={t(($) => $.results)}>
          <form className={styles.search} onSubmit={search}>
            <div className={styles.searchLabel}>
              <FloatingField label={t(($) => $.query)}>
                <input
                  maxLength={128}
                  value={draft.query === query ? draft.value : query}
                  placeholder={t(($) => $.searchPlaceholder)}
                  onChange={(event) => setDraft({ query, value: event.target.value })}
                />
              </FloatingField>
            </div>
            <button>{t(($) => $.search)}</button>
          </form>
          <div className={styles.primaryFilters}>{filters.slice(0, 2).map(filter)}</div>
          <details className={styles.filters}>
            <summary>{t(($) => $.moreFilters)}</summary>
            <div className={styles.primaryFilters}>{filters.slice(2).map(filter)}</div>
          </details>
          <div className={styles.actions}>
            {filters
              .filter(([key]) => params.has(key))
              .map(([key, label, values]) => (
                <button key={key} onClick={() => change(key, '')}>
                  {label}: {values?.[params.get(key) || ''] || params.get(key)} ×
                </button>
              ))}
          </div>
          {view === 'MINE' && (
            <label className={styles.check}>
              <input
                type="checkbox"
                checked={params.get('archived') === 'true'}
                onChange={(event) => change('archived', event.target.checked ? 'true' : '')}
              />
              {t(($) => $.archived)}
            </label>
          )}
          <div className={styles.resultCount}>
            {data && t(($) => $.total, { count: data.totalElements })}{' '}
            <button
              onClick={() => {
                setDraft({ query: '', value: '' })
                setParams({})
              }}
            >
              {t(($) => $.clear)}
            </button>
          </div>
          <div
            key={listKey + Boolean(data)}
            className={styles.scrollList}
            ref={restoreList}
            onScroll={(event) => scrollPositions.set(listKey, event.currentTarget.scrollTop)}
            aria-busy={!data && !error}
          >
            {data ? (
              <ul className={styles.list}>
                {data.items.map((item) => (
                  <ExerciseRow
                    key={item.id + String(item.favorite)}
                    item={item}
                    meta={meta}
                    selected={selected === item.id}
                    returnTo={returnTo}
                    onSelect={() => change('selected', item.id)}
                  />
                ))}
              </ul>
            ) : (
              !error && <ContentSkeleton variant="list" label={t(($) => $.loading)} />
            )}
            {data?.items.length === 0 && (
              <p className={styles.empty}>
                {page > 0
                  ? t(($) => $.outOfRange)
                  : view === 'FAVORITES'
                    ? t(($) => $.emptyFavorites)
                    : t(($) => $.empty)}
              </p>
            )}
          </div>
          {data && (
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
          )}
        </section>
        <section className={styles.preview} aria-label={t(($) => $.detailTitle)}>
          {selected ? (
            <>
              <Link
                to={
                  '/exercises/' +
                  encodeURIComponent(selected) +
                  '?returnTo=' +
                  encodeURIComponent(returnTo)
                }
              >
                {t(($) => $.openDetail)} ↗
              </Link>
              <Detail key={selected} id={selected} admin={false} embedded />
            </>
          ) : (
            <p className={styles.empty}>{t(($) => $.chooseExercise)}</p>
          )}
        </section>
      </div>
    </Shell>
  )
}

function ExerciseRow({
  item,
  meta,
  selected,
  returnTo,
  onSelect,
}: {
  item: ExerciseSummary
  meta?: Metadata
  selected: boolean
  returnTo: string
  onSelect: () => void
}) {
  const { t } = useTranslation('exercises')
  const [starred, setStarred] = useState(item.favorite)
  const { busy, run } = useExerciseMutation()
  return (
    <li className={styles.compactRow} data-selected={selected}>
      <Link
        className={styles.compactLink}
        to={'/exercises/' + item.id + '?returnTo=' + encodeURIComponent(returnTo)}
        onClick={(event) => {
          if (
            window.matchMedia('(min-width: 1024px)').matches &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.shiftKey &&
            !event.altKey
          ) {
            event.preventDefault()
            onSelect()
          }
        }}
      >
        {item.thumbnail ? (
          <img src={item.thumbnail} alt="" width={52} height={52} loading="lazy" />
        ) : (
          <span className={styles.initial} aria-hidden="true">
            {Array.from(item.name)[0]}
          </span>
        )}
        <span>
          <strong>{item.name}</strong>
          <small>{item.primaryMuscles.map((v) => meta?.muscles[v] || v).join(' / ')}</small>
          <small>{item.equipment.map((v) => meta?.equipment[v] || v).join(' / ')}</small>
        </span>
      </Link>
      <LoadingButton
        busy={busy}
        busyLabel={t(($) => $.saving)}
        aria-label={starred ? t(($) => $.unfavorite) : t(($) => $.favorite)}
        aria-pressed={starred}
        onClick={() => {
          void run(
            (signal) => setFavorite(item.id, !starred, signal),
            () => setStarred(!starred),
          )
        }}
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          fill={starred ? 'currentColor' : 'none'}
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        >
          <path d="m12 3 2.78 5.63L21 9.54l-4.5 4.38 1.06 6.19L12 17.19l-5.56 2.92 1.06-6.19L3 9.54l6.22-.91Z" />
        </svg>
      </LoadingButton>
    </li>
  )
}
