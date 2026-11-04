import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { AddIcon } from '@/shared/ui/AddIcon'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { Pagination } from '@/shared/ui/Pagination'
import { useId, useLayoutEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { FloatingField } from '@/shared/ui/FloatingField'
import { ExerciseDetail } from './ExerciseDetail'
import { Button } from '@/shared/ui/Button'
import type { ExerciseChoice } from './catalog'
import { ExerciseRowMenu } from './ExerciseRowMenu'
import { useExerciseResource } from './useExerciseResource'
import { useExercisePreviewMotion } from './useExercisePreviewMotion'
import type { ExercisePage, ExerciseSummary, Metadata } from './api'
import styles from './ExerciseLibrary.module.css'

const scrollPositions = new Map<string, number>()
const pageSize = 10

type Turn = 'next' | 'previous' | undefined
type ShownPage = { key: string; base: string; page: number; data: ExercisePage; turn: Turn }

export function ExerciseBrowser({
  params,
  onParamsChange,
  onSelect,
  disabled = false,
  searchOnly = false,
  admin = false,
}: {
  params: URLSearchParams
  onParamsChange: (params: URLSearchParams) => void
  onSelect?: (choice: ExerciseChoice) => void
  disabled?: boolean
  searchOnly?: boolean
  admin?: boolean
}) {
  const { t } = useTranslation('exercises')
  const { t: trainingText } = useTranslation('training')
  const filterPanelId = useId()
  const [positions] = useState(() => (onSelect ? new Map<string, number>() : scrollPositions))
  const query = params.get('query') || ''
  const [draft, setDraft] = useState({ query, value: query })
  const view = ['OFFICIAL', 'FAVORITES', 'MINE'].includes(params.get('view') || '')
    ? params.get('view') || 'OFFICIAL'
    : 'OFFICIAL'
  const officialAdmin = admin && view === 'OFFICIAL'
  const parsed = Number(params.get('page') || 0)
  const page = Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 1000000 ? parsed : 0
  const selected = searchOnly ? '' : params.get('selected') || ''
  const {
    card: previewCard,
    scroll: previewScroll,
    id: previewId,
  } = useExercisePreviewMotion(selected)
  const resultsList = useRef<HTMLUListElement | null>(null)
  const scrollList = useRef<HTMLDivElement | null>(null)
  const apiParams = new URLSearchParams({ query, view, size: String(pageSize) })
  for (const key of ['muscle', 'equipment', 'category', 'recordType', 'archived']) {
    const value = params.get(key)
    if (value) apiParams.set(key, value)
  }
  if (officialAdmin && params.get('status')) apiParams.set('status', params.get('status') || '')
  const apiPath = officialAdmin ? '/api/v1/admin/exercises?' : '/api/v1/exercises?'
  const locale = getLocale()
  const base = locale + '|' + apiPath + apiParams.toString()
  apiParams.set('page', String(page))
  const listKey = apiParams.toString()
  const resultKey = locale + '|' + apiPath + listKey
  const { data, error } = useExerciseResource<ExercisePage>(
    searchOnly ? undefined : apiPath + listKey,
    locale,
  )
  // The last loaded page stays on screen long enough to leave in the direction of the page turn.
  const [shown, setShown] = useState<ShownPage>()
  const [departed, setDeparted] = useState('')
  const turnFrom = (from?: ShownPage): Turn =>
    from && from.base === base && from.page !== page
      ? page > from.page
        ? 'next'
        : 'previous'
      : undefined
  if (data && (shown?.key !== resultKey || shown.data !== data)) {
    setShown({
      key: resultKey,
      base,
      page,
      data,
      turn: shown?.key === resultKey ? shown.turn : turnFrom(shown),
    })
  }
  const leaving =
    !data &&
    !!shown?.data.items.length &&
    departed !== shown.key &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // Page turns keep the count and pagination in place; other condition changes wait for fresh totals.
  const pager = data ?? (shown?.base === base ? shown.data : undefined)
  const hasData = !!data
  // Leaving rows hold their scroll position; the skeleton and the next result set start where that set was left.
  useLayoutEffect(() => {
    if (!leaving && scrollList.current) scrollList.current.scrollTop = positions.get(resultKey) || 0
  }, [resultKey, hasData, leaving, positions])
  const { data: meta } = useExerciseResource<Metadata>('/api/v1/exercises/metadata', getLocale())
  const basePath = admin ? '/admin/exercises' : '/exercises'
  const returnTo = basePath + (params.size ? '?' + params.toString() : '')
  const createPath = officialAdmin ? '/admin/exercises/new' : '/exercises/new'
  const detailPath = officialAdmin ? '/admin/exercises/' : '/exercises/'
  function change(key: string, value: string) {
    const next = new URLSearchParams(params)
    if (value) next.set(key, value)
    else next.delete(key)
    if (key !== 'selected' && key !== 'page') {
      next.delete('selected')
      next.delete('page')
    }
    if (key === 'view') {
      next.delete('archived')
      next.delete('status')
    }
    onParamsChange(next)
  }
  function search(event: FormEvent) {
    event.preventDefault()
    change('query', (draft.query === query ? draft.value : query).trim())
  }
  const statuses: Record<string, string> = {
    DRAFT: t(($) => $.states.DRAFT),
    ACTIVE: t(($) => $.states.ACTIVE),
    ARCHIVED: t(($) => $.states.ARCHIVED),
  }
  const filters = [
    ['muscle', t(($) => $.muscle), meta?.muscles],
    ['equipment', t(($) => $.equipment), meta?.equipment],
    ['category', t(($) => $.category), meta?.categories],
    ['recordType', t(($) => $.recordType), meta?.recordTypes],
    ...(officialAdmin ? ([['status', t(($) => $.status), statuses]] as const) : []),
  ] as const
  const activeFilters = filters.filter(([key]) => !!params.get(key))
  const hasConditions = !!query || activeFilters.length > 0 || params.get('archived') === 'true'
  const filterCount = activeFilters.length + (params.get('archived') === 'true' ? 1 : 0)
  // Filters stay folded by default; applied ones remain visible as removable chips below the bar.
  const [filtersOpen, setFiltersOpen] = useState(false)
  // The badge keeps its last number while it shrinks away, so clearing filters never flashes a 0.
  const [countShown, setCountShown] = useState(filterCount)
  if (filterCount > 0 && countShown !== filterCount) setCountShown(filterCount)
  function clearFilters() {
    setDraft({ query: '', value: '' })
    onParamsChange(new URLSearchParams(view === 'OFFICIAL' ? {} : { view }))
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
    <div className={styles.catalog} data-picker={!!onSelect}>
      {!onSelect && !searchOnly && (
        <div className={styles.heading}>
          <div>
            <h1>{admin ? t(($) => $.adminTitle) : t(($) => $.title)}</h1>
            <p>{admin ? t(($) => $.adminIntro) : t(($) => $.intro)}</p>
          </div>
          <div className={styles.actions}>
            <Link className="button" to={createPath + '?returnTo=' + encodeURIComponent(returnTo)}>
              {officialAdmin ? t(($) => $.createSystem) : t(($) => $.create)} <AddIcon />
            </Link>
          </div>
        </div>
      )}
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
        <div className={styles.viewSwitch}>
          <SegmentedControl
            label={t(($) => $.title)}
            value={view}
            options={[
              { value: 'OFFICIAL', label: trainingText(($) => $.sourceOfficial) },
              { value: 'FAVORITES', label: t(($) => $.favorites) },
              { value: 'MINE', label: trainingText(($) => $.sourceMine) },
            ]}
            onChange={(value) => change('view', value)}
          />
        </div>
        <button
          type="button"
          className={styles.filterToggle}
          aria-expanded={filtersOpen}
          aria-controls={filterPanelId}
          onClick={() => setFiltersOpen((open) => !open)}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M4 7h16M4 17h16" />
            <circle className={styles.knobTop} cx="16" cy="7" r="2.25" />
            <circle className={styles.knobBottom} cx="9" cy="17" r="2.25" />
          </svg>
          {t(($) => $.filterToggle)}
          <span className={styles.filterCount} data-empty={filterCount === 0} aria-hidden="true">
            <span key={countShown}>{countShown}</span>
          </span>
          <svg
            className={styles.filterChevron}
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m4 6 4 4 4-4" />
          </svg>
        </button>
        <div
          id={filterPanelId}
          className={styles.filterPanel}
          data-open={filtersOpen}
          inert={!filtersOpen}
        >
          <div className={styles.filterPanelInner}>
            <div className={styles.filterGrid}>{filters.map(filter)}</div>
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
        </div>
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
            {params.get('archived') === 'true' && (
              <button
                aria-label={t(($) => $.removeFilter, {
                  label: t(($) => $.mine),
                  value: t(($) => $.archived),
                })}
                onClick={() => change('archived', '')}
              >
                {t(($) => $.archived)} <span aria-hidden="true">×</span>
              </button>
            )}
            <button className={styles.clearButton} onClick={clearFilters}>
              {t(($) => $.clear)}
            </button>
          </div>
        )}
      </section>
      {!searchOnly && (
        <>
          <div className={styles.resultCount}>
            <h2 aria-live="polite" aria-atomic="true">
              {pager ? t(($) => $.total, { count: pager.totalElements }) : t(($) => $.results)}
            </h2>
            <p className={styles.previewHint}>{t(($) => $.previewHint)}</p>
          </div>
          <div className={styles.workspace} data-preview={!!selected}>
            <section className={styles.browser} aria-label={t(($) => $.results)}>
              <div
                className={styles.scrollList}
                ref={scrollList}
                onScroll={(event) => {
                  if (data) positions.set(resultKey, event.currentTarget.scrollTop)
                }}
                aria-busy={!data && !error}
              >
                <div className={styles.listHeading} aria-hidden="true">
                  <span>{t(($) => $.query)}</span>
                  <span>{t(($) => $.primaryMuscles)}</span>
                  <span>{t(($) => $.equipment)}</span>
                  <span>{t(($) => $.category)}</span>
                  <span>{t(($) => $.recordType)}</span>
                </div>
                {data || (leaving && shown) ? (
                  <ul
                    key={data ? resultKey : shown?.key}
                    className={styles.list}
                    ref={resultsList}
                    data-turn={(data ? shown?.turn : turnFrom(shown)) || undefined}
                    data-leaving={!data || undefined}
                    inert={!data}
                    onAnimationEnd={(event) => {
                      if (!data && shown && event.target === event.currentTarget.lastElementChild)
                        setDeparted(shown.key)
                    }}
                  >
                    {(data ?? shown?.data)?.items.map((item) => (
                      <ExerciseRow
                        key={item.id}
                        item={item}
                        meta={meta}
                        selected={selected === item.id}
                        returnTo={returnTo}
                        onSelect={() => change('selected', item.id)}
                        onAdd={onSelect ? () => onSelect(item) : undefined}
                        disabled={disabled}
                        admin={admin}
                      />
                    ))}
                  </ul>
                ) : (
                  !error && (
                    <ExerciseListSkeleton
                      turn={turnFrom(shown)}
                      rows={
                        pager
                          ? Math.min(pageSize, Math.max(1, pager.totalElements - page * pageSize))
                          : pageSize
                      }
                      label={t(($) => $.loading)}
                    />
                  )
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
                      <button onClick={() => change('view', 'OFFICIAL')}>
                        {t(($) => $.browseAll)}
                      </button>
                    ) : (
                      <Link
                        className="button"
                        to={createPath + '?returnTo=' + encodeURIComponent(returnTo)}
                      >
                        {officialAdmin ? t(($) => $.createSystem) : t(($) => $.create)} <AddIcon />
                      </Link>
                    )}
                  </div>
                )}
              </div>
              {pager && (
                <Pagination
                  className={styles.pagination}
                  label={t(($) => $.pagination)}
                  page={page}
                  totalPages={pager.totalPages}
                  onPageChange={(next) => change('page', String(next))}
                />
              )}
            </section>
            <section
              ref={previewCard}
              className={styles.preview}
              aria-label={t(($) => $.detailTitle)}
              aria-hidden={!selected}
              inert={!selected}
            >
              {previewId && (
                <div className={styles.previewToolbar}>
                  <Link
                    className={styles.previewLink}
                    target={onSelect ? '_blank' : undefined}
                    rel={onSelect ? 'noreferrer' : undefined}
                    to={
                      detailPath +
                      encodeURIComponent(previewId) +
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
              <div ref={previewScroll} className={styles.previewScroll}>
                <div className={styles.previewContent}>
                  {previewId && (
                    <ExerciseDetail
                      key={previewId}
                      id={previewId}
                      admin={officialAdmin}
                      embedded
                      onSelect={onSelect}
                      disabled={disabled}
                    />
                  )}
                </div>
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  )
}

function ExerciseListSkeleton({ turn, rows, label }: { turn: Turn; rows: number; label: string }) {
  return (
    <LoadingRegion
      pending
      label={label}
      fallback={
        <ul className={`${styles.list} ${styles.skeletonList}`} data-turn={turn} aria-hidden="true">
          {Array.from({ length: rows }, (_, index) => (
            <li className={styles.skeletonRow} key={index}>
              <span className={styles.rowIdentity}>
                <span className={styles.skeletonThumb}>
                  <Skeleton shape="rectangle" />
                </span>
                <span className={styles.skeletonName}>
                  <Skeleton />
                </span>
              </span>
              <span className={styles.skeletonTerms}>
                <span className={styles.skeletonTerm}>
                  <Skeleton />
                </span>
                <span className={styles.skeletonTerm}>
                  <Skeleton />
                </span>
                <span className={styles.skeletonPill}>
                  <Skeleton />
                </span>
                <span className={styles.skeletonTerm}>
                  <Skeleton />
                </span>
              </span>
            </li>
          ))}
        </ul>
      }
    />
  )
}

function ExerciseRow({
  item,
  meta,
  selected,
  returnTo,
  onSelect,
  onAdd,
  disabled,
  admin,
}: {
  item: ExerciseSummary
  meta?: Metadata
  selected: boolean
  returnTo: string
  onSelect: () => void
  onAdd?: () => void
  disabled: boolean
  admin: boolean
}) {
  const { t } = useTranslation('exercises')
  const { t: trainingText } = useTranslation('training')
  return (
    <li className={styles.compactRow} data-selected={selected}>
      <Link
        className={styles.compactLink}
        aria-current={selected ? 'true' : undefined}
        to={
          (admin && item.origin === 'SYSTEM' ? '/admin/exercises/' : '/exercises/') +
          item.id +
          '?returnTo=' +
          encodeURIComponent(returnTo)
        }
        onClick={(event) => {
          if (
            (!!onAdd || window.matchMedia('(min-width: 1024px)').matches) &&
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
              {item.provenance && (
                <small className={styles.rowBadge} lang="zh-CN">
                  {trainingText(($) => $.copied)}
                </small>
              )}
              {(admin || item.origin === 'CUSTOM' || item.status === 'ARCHIVED') && (
                <small className={styles.rowBadge}>
                  {admin
                    ? t(($) => $.states[item.status])
                    : item.status === 'ARCHIVED'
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
      {onAdd ? (
        <Button
          className={styles.pickerAdd}
          disabled={disabled || item.status !== 'ACTIVE'}
          onClick={onAdd}
          aria-label={trainingText(($) => $.choose) + ' ' + item.name}
        >
          <AddIcon />
        </Button>
      ) : admin && item.origin === 'SYSTEM' ? (
        <Tooltip content={t(($) => $.edit)}>
          <Link
            className={styles.rowMenuButton}
            aria-label={t(($) => $.edit) + ' ' + item.name}
            to={'/admin/exercises/' + item.id + '/edit?returnTo=' + encodeURIComponent(returnTo)}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <path d="m15 4 5 5M4 20l4.5-1L20 7.5a2.1 2.1 0 0 0-3-3L5.5 16z" />
            </svg>
          </Link>
        </Tooltip>
      ) : (
        <ExerciseRowMenu item={item} returnTo={returnTo} />
      )}
    </li>
  )
}
