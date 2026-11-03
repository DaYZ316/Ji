import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { AddIcon } from '@/shared/ui/AddIcon'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { useCallback, useRef, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { FloatingField } from '@/shared/ui/FloatingField'
import { Detail } from './ExerciseDetailPage'
import { useExerciseResource } from './useExerciseResource'
import { useExercisePreviewMotion } from './useExercisePreviewMotion'
import type { ExercisePage, ExerciseSummary, Metadata } from './api'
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
  const preview = useExercisePreviewMotion(selected)
  const resultsList = useRef<HTMLUListElement | null>(null)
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
  const activeFilters = filters.filter(([key]) => !!params.get(key))
  const hasConditions = !!query || activeFilters.length > 0 || params.get('archived') === 'true'
  function clearFilters() {
    setDraft({ query: '', value: '' })
    setParams(view === 'ALL' ? {} : { view }, { preventScrollReset: true })
  }
  const filter = ([key, label, values]: (typeof filters)[number]) => (
    <FloatingField label={label} key={key}>
      <SearchSelect
        searchable={key === 'muscle' || key === 'equipment'}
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
      <section className={styles.controls} aria-label={t(($) => $.filters)}>
        <form className={styles.search} onSubmit={search} role="search">
          <div className={styles.searchLabel}>
            <FloatingField label={t(($) => $.query)}>
              <input
                type="search"
                maxLength={128}
                value={draft.query === query ? draft.value : query}
                placeholder={t(($) => $.searchPlaceholder)}
                onChange={(event) => setDraft({ query, value: event.target.value })}
              />
            </FloatingField>
          </div>
          <button className={styles.searchButton}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <circle cx="10.5" cy="10.5" r="6.5" />
              <path d="m16 16 4.5 4.5" />
            </svg>
            {t(($) => $.search)}
          </button>
        </form>
        <div className={styles.viewBar}>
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
        </div>
        <div className={styles.filterGrid}>{filters.map(filter)}</div>
        {hasConditions && (
          <div className={styles.activeFilters}>
            {query && (
              <button
                aria-label={t(($) => $.removeFilter, { label: t(($) => $.query), value: query })}
                onClick={() => {
                  setDraft({ query: '', value: '' })
                  change('query', '')
                }}
              >
                {t(($) => $.query)}: {query} <span aria-hidden="true">×</span>
              </button>
            )}
            {activeFilters.map(([key, label, values]) => (
              <button
                key={key}
                aria-label={t(($) => $.removeFilter, {
                  label,
                  value: values?.[params.get(key) || ''] || params.get(key) || '',
                })}
                onClick={() => change(key, '')}
              >
                {label}: {values?.[params.get(key) || ''] || params.get(key)}{' '}
                <span aria-hidden="true">×</span>
              </button>
            ))}
            <button className={styles.clearButton} onClick={clearFilters}>
              {t(($) => $.clear)}
            </button>
          </div>
        )}
      </section>
      <div className={styles.resultCount}>
        <h2 aria-live="polite" aria-atomic="true">
          {data ? t(($) => $.total, { count: data.totalElements }) : t(($) => $.results)}
        </h2>
        <p className={styles.previewHint}>{t(($) => $.previewHint)}</p>
      </div>
      <div className={styles.workspace} data-preview={!!selected}>
        <section className={styles.browser} aria-label={t(($) => $.results)}>
          <div
            key={listKey + Boolean(data)}
            className={styles.scrollList}
            ref={restoreList}
            onScroll={(event) => scrollPositions.set(listKey, event.currentTarget.scrollTop)}
            aria-busy={!data && !error}
          >
            <div className={styles.listHeading} aria-hidden="true">
              <span>{t(($) => $.query)}</span>
              <span>{t(($) => $.primaryMuscles)}</span>
              <span>{t(($) => $.equipment)}</span>
              <span>{t(($) => $.category)}</span>
              <span>{t(($) => $.recordType)}</span>
            </div>
            {data ? (
              <ul className={styles.list} ref={resultsList}>
                {data.items.map((item) => (
                  <ExerciseRow
                    key={item.id}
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
              <div className={styles.empty}>
                <h3>
                  {view === 'FAVORITES'
                    ? t(($) => $.favorites)
                    : view === 'MINE'
                      ? t(($) => $.mine)
                      : t(($) => $.results)}
                </h3>
                <p>
                  {page > 0
                    ? t(($) => $.outOfRange)
                    : hasConditions
                      ? t(($) => $.empty)
                      : view === 'FAVORITES'
                        ? t(($) => $.emptyFavorites)
                        : view === 'MINE'
                          ? t(($) => $.emptyMine)
                          : t(($) => $.empty)}
                </p>
                {page > 0 ? (
                  <button onClick={() => change('page', '0')}>{t(($) => $.back)}</button>
                ) : hasConditions ? (
                  <button onClick={clearFilters}>{t(($) => $.clear)}</button>
                ) : view === 'FAVORITES' ? (
                  <button onClick={() => change('view', 'ALL')}>{t(($) => $.browseAll)}</button>
                ) : (
                  <Link
                    className="button"
                    to={'/exercises/new?returnTo=' + encodeURIComponent(returnTo)}
                  >
                    {t(($) => $.create)} <AddIcon />
                  </Link>
                )}
              </div>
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
        <section
          ref={preview.card}
          className={styles.preview}
          aria-label={t(($) => $.detailTitle)}
          aria-hidden={!selected}
          inert={!selected}
        >
          {preview.id && (
            <div className={styles.previewToolbar}>
              <Link
                className={styles.previewLink}
                to={
                  '/exercises/' +
                  encodeURIComponent(preview.id) +
                  '?returnTo=' +
                  encodeURIComponent(returnTo)
                }
              >
                {t(($) => $.openDetail)}
                <span className={styles.previewArrow} aria-hidden="true">
                  {[0, 1].map((copy) => (
                    <span key={copy}>
                      <svg
                        viewBox="0 0 16 16"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="m4 12 8-8M5 4h7v7" />
                      </svg>
                    </span>
                  ))}
                </span>
              </Link>
              <Tooltip content={t(($) => $.closePreview)}>
                <button
                  className={styles.previewControl}
                  aria-label={t(($) => $.closePreview)}
                  onClick={() => {
                    resultsList.current
                      ?.querySelector<HTMLAnchorElement>('[aria-current="true"]')
                      ?.focus()
                    change('selected', '')
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.7"
                    aria-hidden="true"
                  >
                    <path d="m6 6 12 12M18 6 6 18" />
                  </svg>
                </button>
              </Tooltip>
            </div>
          )}
          <div ref={preview.scroll} className={styles.previewScroll}>
            <div className={styles.previewContent}>
              {preview.id && <Detail key={preview.id} id={preview.id} admin={false} embedded />}
            </div>
          </div>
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
  return (
    <li className={styles.compactRow} data-selected={selected}>
      <Link
        className={styles.compactLink}
        aria-current={selected ? 'true' : undefined}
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
        <span className={styles.rowIdentity}>
          {item.thumbnail ? (
            <img src={item.thumbnail} alt="" width={40} height={40} loading="lazy" />
          ) : null}
          <span className={styles.rowName}>
            <span className={styles.rowTitle}>
              <strong>{item.name}</strong>
              {(item.origin === 'CUSTOM' || item.status === 'ARCHIVED') && (
                <small className={styles.rowBadge}>
                  {item.status === 'ARCHIVED'
                    ? t(($) => $.archivedState)
                    : t(($) => $.origins.CUSTOM)}
                </small>
              )}
            </span>
          </span>
        </span>
        <span className={styles.rowTerms}>
          <span className={styles.rowMeta}>
            <span className={styles.rowLabel}>{t(($) => $.primaryMuscles)}</span>
            <span className={styles.rowMuscles}>
              {item.primaryMuscles.map((v) => meta?.muscles[v] || v).join(' / ') || '—'}
            </span>
          </span>
          <span className={styles.rowMeta}>
            <span className={styles.rowLabel}>{t(($) => $.equipment)}</span>
            <span>{item.equipment.map((v) => meta?.equipment[v] || v).join(' / ') || '—'}</span>
          </span>
          <span className={styles.rowMeta}>
            <span className={styles.rowLabel}>{t(($) => $.category)}</span>
            <span className={styles.rowCategory}>{meta?.categories[item.category] || '—'}</span>
          </span>
          <span className={styles.rowMeta}>
            <span className={styles.rowLabel}>{t(($) => $.recordType)}</span>
            <span>{meta?.recordTypes[item.recordType] || '—'}</span>
          </span>
        </span>
      </Link>
    </li>
  )
}
