import { type FormEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { getLocale } from '@/shared/i18n/i18n'
import type { ExercisePage, Metadata } from '@/shared/exercises/api'
import { useExerciseResource } from '@/shared/exercises/useExerciseResource'
import { AddIcon } from '@/shared/ui/AddIcon'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { Checkbox } from '@/shared/ui/Checkbox'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { FloatingField } from '@/shared/ui/FloatingField'
import { Pagination } from '@/shared/ui/Pagination'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { ExerciseCard, ExerciseCardSkeleton } from './ExerciseCard'
import { useRepWave } from './useRepWave'
import styles from './ExercisesPage.module.css'

const pageSize = 10
const views = ['OFFICIAL', 'FAVORITES', 'MINE']
// The rail keeps the everyday equipment one tap away; the rest stays searchable in one picker.
const commonEquipment = ['BARBELL', 'DUMBBELL', 'CABLE', 'SMITH', 'MACHINE', 'BODYWEIGHT']

function ExerciseCount({ total }: { total: number }) {
  const [value, setValue] = useState(() =>
    window.matchMedia('(prefers-reduced-motion: reduce)').matches ? total : 0,
  )
  const figure = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const container = figure.current?.parentElement
    if (!container) return
    let frame = 0
    let start: number | undefined

    function tick(now: number) {
      start ??= now
      const instant = window.matchMedia('(prefers-reduced-motion: reduce)').matches
      const progress = instant ? 1 : Math.min(1, (now - start) / 900)
      setValue(Math.round(total * (1 - (1 - progress) ** 3)))
      if (progress < 1) frame = requestAnimationFrame(tick)
    }

    function begin() {
      if (!container?.hasAttribute('data-revealed')) return
      observer.disconnect()
      frame = requestAnimationFrame(tick)
    }

    // Start with the result's reveal, after any startup or route curtain has cleared.
    const observer = new MutationObserver(begin)
    observer.observe(container, { attributes: true, attributeFilter: ['data-revealed'] })
    begin()
    return () => {
      observer.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [total])

  return (
    <span ref={figure} className={styles.figure} aria-hidden="true">
      {value}
    </span>
  )
}

export function ExercisesPage() {
  const { t } = useTranslation('exercises')
  const { t: trainingText } = useTranslation('training')
  const headingReveal = useReveal<HTMLElement>()
  const finderReveal = useReveal<HTMLElement>()
  const filtersReveal = useReveal<HTMLDivElement>()
  const countReveal = useReveal<HTMLSpanElement>()
  const skeletonReveal = useReveal<HTMLUListElement>()
  const emptyReveal = useReveal<HTMLDivElement>()
  const [params, setParams] = useSearchParams()
  const query = params.get('query') || ''
  const [draft, setDraft] = useState({ query, value: query })
  const composing = useRef(false)
  const mobileFilters = useRef<HTMLDetailsElement>(null)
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
  const { data: meta, error: metadataError } = useExerciseResource<Metadata>(
    '/api/v1/exercises/metadata',
    locale,
  )
  const metadataReady = !!meta || !!metadataError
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
      if (composing.current) return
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
    if (composing.current) return
    change('query', pending)
    if (window.matchMedia('(pointer: coarse)').matches)
      event.currentTarget.querySelector('input')?.blur()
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
    const offset = heading.current
      ? parseFloat(getComputedStyle(heading.current).scrollMarginTop)
      : 0
    if (top < offset || top > window.innerHeight)
      heading.current?.scrollIntoView({
        block: 'start',
        behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth',
      })
  }

  const rareEquipment = Object.entries(meta?.equipment || {}).filter(
    ([code]) => !commonEquipment.includes(code),
  )
  const filters = [
    { key: 'muscle', label: t(($) => $.rails.muscle), value: muscle, options: meta?.muscles },
    {
      key: 'equipment',
      label: t(($) => $.rails.equipment),
      value: equipment,
      options: meta?.equipment,
    },
    {
      key: 'category',
      label: t(($) => $.rails.category),
      value: category,
      options: meta?.categories,
    },
    {
      key: 'recordType',
      label: t(($) => $.recordType),
      value: recordType,
      options: meta?.recordTypes,
    },
  ]
  const activeFilters = filters.filter((filter) => filter.value)
  const mobileFilterOptions = filters.filter(({ key }) => key !== 'muscle' && key !== 'equipment')
  const filterCount = mobileFilterOptions.filter(({ value }) => value).length + Number(archived)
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
        <header ref={headingReveal} className={styles.heading}>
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
          </div>
        </header>

        <section ref={finderReveal} className={styles.finder} aria-label={t(($) => $.filters)}>
          <form className={styles.search} role="search" onSubmit={search}>
            <div className={styles.searchField}>
              <svg
                className={styles.mobileSearchIcon}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <circle cx="10.5" cy="10.5" r="6.5" />
                <path d="m16 16 4.5 4.5" />
              </svg>
              <FloatingField label={t(($) => $.query)}>
                <input
                  type="search"
                  enterKeyHint="search"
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
            <button className={styles.searchButton} aria-label={t(($) => $.search)}>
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
              <span>{t(($) => $.search)}</span>
            </button>
            {view === 'MINE' && (
              <ButtonLink
                className={styles.createButton}
                to={createPath}
                aria-label={t(($) => $.create)}
              >
                <AddIcon />
              </ButtonLink>
            )}
          </form>

          <div className={styles.desktopFilters}>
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
              {rareEquipment.length > 0 && (
                <div
                  className={styles.railSelect}
                  data-active={(!!equipment && !commonEquipment.includes(equipment)) || undefined}
                >
                  <FloatingField label={t(($) => $.moreEquipment)}>
                    <SearchSelect
                      searchable
                      value={commonEquipment.includes(equipment) ? '' : equipment}
                      onChange={(event) => change('equipment', event.target.value)}
                    >
                      <option value="" disabled>
                        {trainingText(($) => $.ai.requirements.select)}
                      </option>
                      {rareEquipment.map(([code, text]) => (
                        <option key={code} value={code}>
                          {text}
                        </option>
                      ))}
                    </SearchSelect>
                  </FloatingField>
                </div>
              )}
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
                <Checkbox
                  className={styles.check}
                  checked={archived}
                  onChange={(event) => change('archived', event.target.checked ? 'true' : '')}
                >
                  {t(($) => $.archived)}
                </Checkbox>
              )}
            </Rail>
          </div>
        </section>

        <div className={styles.browser}>
          <nav
            className={styles.mobileMuscles}
            aria-label={t(($) => $.rails.muscle)}
            aria-busy={!metadataReady}
          >
            {!metadataReady
              ? Array.from({ length: 8 }, (_, index) => (
                  <span key={index} className={styles.mobileMuscleSkeleton} aria-hidden="true">
                    <Skeleton />
                  </span>
                ))
              : [
                  ['', t(($) => $.any)] as [string, string],
                  ...Object.entries(meta?.muscles || {}),
                ].map(([code, label]) => (
                  <Button
                    key={code || 'any'}
                    motion="rise"
                    className={styles.mobileMuscle}
                    aria-pressed={muscle === code}
                    disabled={!!code && !meta}
                    onClick={() => {
                      if (muscle !== code) change('muscle', code)
                    }}
                  >
                    {label}
                  </Button>
                ))}
          </nav>
          <div className={styles.browserMain}>
            <div className={styles.mobileEquipment}>
              <Rail
                label={t(($) => $.rails.equipment)}
                value={equipment}
                options={Object.entries(meta?.equipment || {})}
                loading={!metadataReady}
                any={t(($) => $.any)}
                onChange={(value) => change('equipment', value)}
              />
            </div>
            <details className={styles.mobileFilters} ref={mobileFilters}>
              <summary>
                <span>{t(($) => $.moreFilters)}</span>
                {filterCount > 0 && <span className={styles.filterCount}>{filterCount}</span>}
                <svg
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <path d="m4 6 4 4 4-4" />
                </svg>
              </summary>
              <div className={styles.mobileFilterFields}>
                {mobileFilterOptions.map(({ key, label, value, options }) => (
                  <FloatingField label={label} key={key}>
                    <SearchSelect
                      disabled={!meta}
                      value={value}
                      onChange={(event) => change(key, event.target.value)}
                    >
                      <option value="">{t(($) => $.any)}</option>
                      {Object.entries(options || {}).map(([code, text]) => (
                        <option key={code} value={code}>
                          {text}
                        </option>
                      ))}
                    </SearchSelect>
                  </FloatingField>
                ))}
                {view === 'MINE' && (
                  <Checkbox
                    className={styles.check}
                    checked={archived}
                    onChange={(event) => change('archived', event.target.checked ? 'true' : '')}
                  >
                    {t(($) => $.archived)}
                  </Checkbox>
                )}
                <Button
                  onClick={() => {
                    const panel = mobileFilters.current
                    if (panel) {
                      panel.open = false
                      panel.querySelector('summary')?.focus()
                    }
                  }}
                >
                  {t(($) => $.showResults)}
                </Button>
              </div>
            </details>
            {hasConditions && (
              <div
                ref={filtersReveal}
                className={styles.activeFilters}
                aria-label={t(($) => $.filters)}
              >
                {[
                  ...(query
                    ? [{ key: 'query', label: t(($) => $.query), value: query, text: query }]
                    : []),
                  ...activeFilters.map((filter) => ({
                    ...filter,
                    text: filter.options?.[filter.value] || filter.value,
                  })),
                  ...(archived
                    ? [
                        {
                          key: 'archived',
                          label: t(($) => $.archived),
                          value: 'true',
                          text: t(($) => $.archived),
                        },
                      ]
                    : []),
                ].map(({ key, label, text }) => (
                  <Button
                    key={key}
                    motion="rise"
                    className={styles.activeChip}
                    aria-label={t(($) => $.removeFilter, { label, value: text })}
                    onClick={() => {
                      if (key === 'query') setDraft({ query: '', value: '' })
                      change(key, '')
                    }}
                  >
                    <span>{text}</span>
                    <CloseIcon />
                  </Button>
                ))}
              </div>
            )}

            <section className={styles.results} aria-label={t(($) => $.results)}>
              <div className={styles.resultBar}>
                <h2
                  ref={heading}
                  aria-live="polite"
                  aria-atomic="true"
                  aria-label={
                    visible
                      ? `${visible.totalElements} ${t(($) => $.resultUnit, { count: visible.totalElements })}`
                      : undefined
                  }
                >
                  {visible ? (
                    <span ref={countReveal} className={styles.resultCount}>
                      <ExerciseCount key={visible.totalElements} total={visible.totalElements} />
                      <span className={styles.unit}>
                        {t(($) => $.resultUnit, { count: visible.totalElements })}
                      </span>
                    </span>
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
                        <ul ref={skeletonReveal} className={styles.grid} aria-hidden="true">
                          {Array.from({ length: pageSize }, (_, index) => (
                            <ExerciseCardSkeleton key={index} />
                          ))}
                        </ul>
                      }
                    />
                  )}

              {data?.items.length === 0 && (
                <div ref={emptyReveal} className={styles.empty}>
                  <p>{emptyText}</p>
                  {page > 0 ? (
                    <Button
                      motion="rise"
                      className={styles.chip}
                      onClick={() => change('page', '')}
                    >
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
                  ) : view === 'MINE' ? (
                    <Link className="button" to={createPath}>
                      {t(($) => $.create)} <AddIcon />
                    </Link>
                  ) : null}
                </div>
              )}

              {visible && visible.totalPages > 1 && (
                <Pagination
                  className={styles.pagination}
                  label={t(($) => $.pagination)}
                  page={page}
                  totalPages={visible.totalPages}
                  disabled={!data}
                  onPageChange={turnPage}
                />
              )}
            </section>
          </div>
        </div>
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
