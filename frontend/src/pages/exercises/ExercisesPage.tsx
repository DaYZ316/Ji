import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { getLocale } from '@/shared/i18n/i18n'
import type { ExercisePage, Metadata } from '@/shared/exercises/api'
import { useExerciseResource } from '@/shared/exercises/useExerciseResource'
import { AddIcon } from '@/shared/ui/AddIcon'
import { Button } from '@/shared/ui/Button'
import { FloatingField } from '@/shared/ui/FloatingField'
import { Pagination } from '@/shared/ui/Pagination'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { ExerciseCard, ExerciseCardSkeleton } from './ExerciseCard'
import { useRepWave } from './useRepWave'
import styles from './ExercisesPage.module.css'

const pageSize = 10
const views = ['OFFICIAL', 'FAVORITES', 'MINE']
// The rail keeps the everyday equipment one tap away; the rest stays searchable in one picker.
const commonEquipment = [
  'BARBELL',
  'DUMBBELL',
  'CABLE',
  'SMITH',
  'MACHINE',
  'BODYWEIGHT',
  'KETTLEBELL',
  'BAND',
]

export function ExercisesPage() {
  const { t } = useTranslation('exercises')
  const { t: trainingText } = useTranslation('training')
  const [params, setParams] = useSearchParams()
  const query = params.get('query') || ''
  const [draft, setDraft] = useState({ query, value: query })
  const composing = useRef(false)
  const view = views.includes(params.get('view') || '') ? params.get('view') || '' : 'OFFICIAL'
  const parsed = Number(params.get('page') || 0)
  const page = Number.isSafeInteger(parsed) && parsed >= 0 && parsed <= 1000000 ? parsed : 0
  const muscle = params.get('muscle') || ''
  const equipment = params.get('equipment') || ''
  const category = params.get('category') || ''
  const recordType = params.get('recordType') || ''
  const archived = view === 'MINE' && params.get('archived') === 'true'
  const apiParams = new URLSearchParams({ query, view, size: String(pageSize) })
  for (const [key, value] of Object.entries({ muscle, equipment, category, recordType }))
    if (value) apiParams.set(key, value)
  if (archived) apiParams.set('archived', 'true')
  apiParams.set('page', String(page))
  const path = '/api/v1/exercises?' + apiParams.toString()
  const locale = getLocale()
  const resultKey = locale + '|' + path
  const { data, error } = useExerciseResource<ExercisePage>(path, locale)
  const { data: meta } = useExerciseResource<Metadata>('/api/v1/exercises/metadata', locale)
  // The previous result set stays dimmed in place until the next one arrives.
  const [shown, setShown] = useState<{ key: string; data: ExercisePage }>()
  if (data && shown?.data !== data) setShown({ key: resultKey, data })
  const visible = data ?? shown?.data
  const grid = useRef<HTMLUListElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  useRepWave(grid, data ? resultKey : '')
  const returnTo = '/exercises' + (params.size ? '?' + params.toString() : '')
  const createPath = '/exercises/new?returnTo=' + encodeURIComponent(returnTo)
  const hasConditions = !!(query || muscle || equipment || category || recordType || archived)

  function change(key: string, value: string, replace = false) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        if (key !== 'page') next.delete('page')
        if (key === 'view') next.delete('archived')
        return next
      },
      { preventScrollReset: true, replace },
    )
  }
  // Typing searches on its own after a short pause; IME composition waits for the chosen word.
  const pending = draft.query === query ? draft.value.trim() : query
  useEffect(() => {
    if (pending === query || composing.current) return
    const timer = window.setTimeout(() => {
      setParams(
        (current) => {
          const next = new URLSearchParams(current)
          if (pending) next.set('query', pending)
          else next.delete('query')
          next.delete('page')
          return next
        },
        { preventScrollReset: true, replace: true },
      )
    }, 350)
    return () => window.clearTimeout(timer)
  }, [pending, query, draft, setParams])
  function search(event: FormEvent) {
    event.preventDefault()
    change('query', pending)
  }
  function clearConditions() {
    setDraft({ query: '', value: '' })
    setParams(new URLSearchParams(view === 'OFFICIAL' ? {} : { view }), {
      preventScrollReset: true,
    })
  }
  function turnPage(next: number) {
    change('page', String(next))
    const top = heading.current?.getBoundingClientRect().top ?? 0
    if (top < 0)
      heading.current?.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
  }

  const rareEquipment = Object.entries(meta?.equipment || {}).filter(
    ([code]) => !commonEquipment.includes(code),
  )
  const emptyText =
    page > 0
      ? t(($) => $.outOfRange)
      : hasConditions
        ? t(($) => $.empty)
        : view === 'FAVORITES'
          ? t(($) => $.emptyFavorites)
          : view === 'MINE'
            ? t(($) => $.emptyMine)
            : t(($) => $.empty)

  return (
    <Shell wide>
      <div className={styles.page}>
        <header className={styles.heading}>
          <div>
            <h1>{t(($) => $.title)}</h1>
            <p>{t(($) => $.intro)}</p>
          </div>
          <div className={styles.headingActions}>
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
            <Link className="button" to={createPath}>
              {t(($) => $.create)} <AddIcon />
            </Link>
          </div>
        </header>

        <section className={styles.finder} aria-label={t(($) => $.filters)}>
          <form className={styles.search} role="search" onSubmit={search}>
            <div className={styles.searchField}>
              <FloatingField label={t(($) => $.query)}>
                <input
                  type="search"
                  maxLength={128}
                  value={draft.query === query ? draft.value : query}
                  placeholder={t(($) => $.searchPlaceholder)}
                  onChange={(event) => setDraft({ query, value: event.target.value })}
                  onCompositionStart={() => {
                    composing.current = true
                  }}
                  onCompositionEnd={(event) => {
                    composing.current = false
                    setDraft({ query, value: event.currentTarget.value })
                  }}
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

          <Rail
            label={t(($) => $.rails.muscle)}
            value={muscle}
            options={Object.entries(meta?.muscles || {})}
            loading={!meta}
            any={t(($) => $.any)}
            onChange={(value) => change('muscle', value)}
          />
          <Rail
            label={t(($) => $.rails.equipment)}
            value={equipment}
            options={commonEquipment.flatMap((code) =>
              meta?.equipment[code] ? [[code, meta.equipment[code]] as [string, string]] : [],
            )}
            loading={!meta}
            any={t(($) => $.any)}
            onChange={(value) => change('equipment', value)}
          >
            <div
              className={styles.railSelect}
              data-active={(!!equipment && !commonEquipment.includes(equipment)) || undefined}
            >
              <FloatingField label={t(($) => $.moreEquipment)}>
                <SearchSelect
                  searchable
                  disabled={!meta}
                  value={commonEquipment.includes(equipment) ? '' : equipment}
                  onChange={(event) => change('equipment', event.target.value)}
                >
                  <option value="">{t(($) => $.any)}</option>
                  {rareEquipment.map(([code, text]) => (
                    <option key={code} value={code}>
                      {text}
                    </option>
                  ))}
                </SearchSelect>
              </FloatingField>
            </div>
          </Rail>
          <Rail
            label={t(($) => $.rails.category)}
            value={category}
            options={Object.entries(meta?.categories || {})}
            loading={!meta}
            any={t(($) => $.any)}
            onChange={(value) => change('category', value)}
          >
            <div className={styles.railSelect} data-active={!!recordType || undefined}>
              <FloatingField label={t(($) => $.recordType)}>
                <SearchSelect
                  disabled={!meta}
                  value={recordType}
                  onChange={(event) => change('recordType', event.target.value)}
                >
                  <option value="">{t(($) => $.any)}</option>
                  {Object.entries(meta?.recordTypes || {}).map(([code, text]) => (
                    <option key={code} value={code}>
                      {text}
                    </option>
                  ))}
                </SearchSelect>
              </FloatingField>
            </div>
            {view === 'MINE' && (
              <label className={styles.check}>
                <input
                  type="checkbox"
                  checked={archived}
                  onChange={(event) => change('archived', event.target.checked ? 'true' : '')}
                />
                {t(($) => $.archived)}
              </label>
            )}
          </Rail>
        </section>

        <section className={styles.results} aria-label={t(($) => $.results)}>
          <div className={styles.resultBar}>
            <h2 ref={heading} aria-live="polite" aria-atomic="true">
              {visible ? (
                <>
                  <span className={styles.figure}>{visible.totalElements}</span>
                  <span className={styles.unit}>
                    {t(($) => $.resultUnit, { count: visible.totalElements })}
                  </span>
                </>
              ) : (
                t(($) => $.results)
              )}
            </h2>
            {hasConditions && (
              <Button motion="rise" className={styles.chip} onClick={clearConditions}>
                {t(($) => $.clear)}
              </Button>
            )}
          </div>

          {visible
            ? visible.items.length > 0 && (
                <ul
                  key={data ? resultKey : shown?.key}
                  ref={grid}
                  className={styles.grid}
                  data-stale={!data || undefined}
                  aria-busy={!data && !error}
                  inert={!data}
                >
                  {visible.items.map((item) => (
                    <ExerciseCard key={item.id} item={item} meta={meta} returnTo={returnTo} />
                  ))}
                </ul>
              )
            : !error && (
                <LoadingRegion
                  pending
                  label={t(($) => $.loading)}
                  fallback={
                    <ul className={styles.grid} aria-hidden="true">
                      {Array.from({ length: pageSize }, (_, index) => (
                        <ExerciseCardSkeleton key={index} />
                      ))}
                    </ul>
                  }
                />
              )}

          {data?.items.length === 0 && (
            <div className={styles.empty}>
              <p>{emptyText}</p>
              {page > 0 ? (
                <Button motion="rise" className={styles.chip} onClick={() => change('page', '')}>
                  {t(($) => $.back)}
                </Button>
              ) : hasConditions ? (
                <Button motion="rise" className={styles.chip} onClick={clearConditions}>
                  {t(($) => $.clear)}
                </Button>
              ) : view === 'FAVORITES' ? (
                <Button
                  motion="rise"
                  className={styles.chip}
                  onClick={() => change('view', 'OFFICIAL')}
                >
                  {t(($) => $.browseAll)}
                </Button>
              ) : (
                <Link className="button" to={createPath}>
                  {t(($) => $.create)} <AddIcon />
                </Link>
              )}
            </div>
          )}

          {visible && visible.totalPages > 1 && (
            <Pagination
              className={styles.pagination}
              label={t(($) => $.pagination)}
              page={page}
              totalPages={visible.totalPages}
              onPageChange={turnPage}
            />
          )}
        </section>
      </div>
    </Shell>
  )
}

function Rail({
  label,
  value,
  options,
  loading,
  any,
  onChange,
  children,
}: {
  label: string
  value: string
  options: [string, string][]
  loading: boolean
  any: string
  onChange: (value: string) => void
  children?: ReactNode
}) {
  const id = useId()
  return (
    <div className={styles.rail} role="group" aria-labelledby={id}>
      <span id={id} className={styles.railLabel}>
        {label}
      </span>
      <div className={styles.railChips}>
        {loading
          ? Array.from({ length: 6 }, (_, index) => (
              <span key={index} className={styles.chipSkeleton} aria-hidden="true">
                <Skeleton />
              </span>
            ))
          : [['', any] as [string, string], ...options].map(([code, text]) => (
              <Button
                key={code || 'any'}
                motion="rise"
                className={styles.chip}
                aria-pressed={value === code}
                onClick={() => {
                  if (value !== code) onChange(code)
                }}
              >
                {text}
              </Button>
            ))}
        {children}
      </div>
    </div>
  )
}
