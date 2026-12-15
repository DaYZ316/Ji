import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useEffect, useId, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { fetchQuery, readQuery } from '@/shared/api/queryCache'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import type { Locale } from '@/shared/i18n/locale'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { E1rmTrendChart } from '@/shared/training/E1rmTrendChart'
import { formatMetricValue } from '@/shared/training/e1rm'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { BackLink } from '@/shared/ui/BackLink'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ImageViewer } from '@/shared/ui/ImageViewer'
import { CopyIcon } from '@/shared/ui/CopyIcon'
import { GlossaryText } from '@/shared/ui/glossary/GlossaryText'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { ExerciseCreditsDisclosure } from './ExerciseCreditsDisclosure'
import type { ExerciseChoice } from './catalog'
import { useExerciseMutation, useExerciseResource } from './useExerciseResource'
import {
  type Credit,
  type ExerciseDetail,
  type ExerciseStats,
  exercisePath,
  exerciseReturn,
  exerciseStatsPath,
  fetchExerciseStats,
  type Media,
  type Metadata,
  setExerciseStatus,
  setFavorite,
  sourceLink,
  subscribeFavorites,
} from './api'
import styles from './ExerciseDetail.module.css'

type StatsWindow = 30 | 90 | 180 | 365

export function ExerciseDetail({
  id,
  admin,
  embedded = false,
  onSelect,
  disabled = false,
}: {
  id: string
  admin: boolean
  embedded?: boolean
  onSelect?: (choice: ExerciseChoice) => void
  disabled?: boolean
}) {
  const { t } = useTranslation('exercises')
  const { t: feedbackText } = useTranslation('exercisesFeedback')
  const { t: trainingText } = useTranslation('training')
  const [params] = useSearchParams()
  const { pathname } = useLocation()
  const returnTo = embedded
    ? (pathname === '/admin/exercises' ? '/admin/exercises' : '/exercises') +
      (params.size ? '?' + params.toString() : '')
    : exerciseReturn(params.get('returnTo'), admin)
  const locale = getLocale()
  const { data: original, error } = useExerciseResource<ExerciseDetail>(
    exercisePath(id, admin),
    locale,
  )
  const { data: meta } = useExerciseResource<Metadata>('/api/v1/exercises/metadata', getLocale())
  const [updated, setUpdated] = useState<{ locale: string; data: ExerciseDetail }>()
  const [favoritePopId, setFavoritePopId] = useState<string | null>(null)
  const favoritePop = favoritePopId === id
  useEffect(() => {
    const refresh = () => setUpdated(undefined)
    return subscribeFavorites(refresh)
  }, [])
  const { busy, run } = useExerciseMutation()
  const sectionId = 'exercise-' + useId().replace(/[^\w-]/g, '')
  const showProgress = !admin && !onSelect
  const [statsDays, setStatsDays] = useState<StatsWindow>(90)
  const [statsRevision, setStatsRevision] = useState(0)
  const [statsResult, setStatsResult] = useState<{
    id: string
    days: number
    data?: ExerciseStats
    loaded: boolean
    error?: ErrorDescription
  }>()
  const statsKey = id ? exerciseStatsPath(id, statsDays) : ''
  const cachedStats = statsKey ? readQuery<ExerciseStats>(statsKey) : undefined
  const activeStats =
    statsResult?.id === id && statsResult.days === statsDays ? statsResult : undefined
  const currentStats =
    activeStats ??
    (cachedStats ? { id, days: statsDays, data: cachedStats.data, loaded: true } : undefined)
  useErrorNotification('exercise-stats-' + id, showProgress ? currentStats?.error : undefined)

  useEffect(() => {
    if (!showProgress) return
    const refresh = () => setStatsRevision((value) => value + 1)
    window.addEventListener('ji:workout-updated', refresh)
    window.addEventListener('ji:agent-data-updated', refresh)
    return () => {
      window.removeEventListener('ji:workout-updated', refresh)
      window.removeEventListener('ji:agent-data-updated', refresh)
    }
  }, [showProgress])

  useEffect(() => {
    if (!showProgress || !id) return
    const key = exerciseStatsPath(id, statsDays)
    if (statsRevision === 0 && readQuery<ExerciseStats>(key)?.fresh) return
    const controller = new AbortController()
    fetchQuery(key, (signal) => fetchExerciseStats(id, statsDays, signal), {
      staleMs: 60_000,
      tags: ['exercises:stats', 'progress:training'],
      signal: controller.signal,
      force: statsRevision > 0,
    })
      .then((stats) => {
        if (!controller.signal.aborted) {
          setStatsResult({ id, days: statsDays, data: stats, loaded: true })
        }
      })
      .catch((fetchError: unknown) => {
        if (!controller.signal.aborted) {
          setStatsResult((previous) => ({
            id,
            days: statsDays,
            data:
              previous?.id === id && previous.days === statsDays
                ? previous.data
                : readQuery<ExerciseStats>(key)?.data,
            loaded: true,
            error: describeError(fetchError),
          }))
        }
      })
    return () => controller.abort()
  }, [showProgress, id, statsDays, statsRevision])

  const data = updated?.locale === locale ? updated.data : original
  const acceptUpdate = (result: ExerciseDetail) => setUpdated({ locale, data: result })
  if (!data)
    return (
      <div className={styles.detail} data-embedded={embedded} data-loading>
        {admin && !embedded && <AdminNavigation />}
        {!embedded && <BackLink className={styles.back} to={returnTo} label={t(($) => $.back)} />}
        {!error && (
          <LoadingRegion pending label={t(($) => $.loading)} fallback={<DetailSkeleton />} />
        )}
      </div>
    )
  const changeStatus = (status: string) => {
    if (
      (status === 'ARCHIVED' || (admin && status === 'DRAFT' && data.status === 'ACTIVE')) &&
      !window.confirm(
        admin ? feedbackText(($) => $.unpublishConfirm) : feedbackText(($) => $.archiveConfirm),
      )
    )
      return
    void run(
      (signal) => setExerciseStatus(id, status, admin, signal),
      acceptUpdate,
      <LocalizedText ns="exercisesFeedback">
        {(text) =>
          admin
            ? status === 'ACTIVE'
              ? text(($) => $.published)
              : status === 'DRAFT'
                ? text(($) => $.drafted)
                : text(($) => $.unpublished)
            : status === 'ARCHIVED'
              ? text(($) => $.archived)
              : text(($) => $.restored)
        }
      </LocalizedText>,
    )
  }
  const base = admin ? '/admin/exercises' : '/exercises'
  const missing = admin
    ? [
        ['englishName', data.englishName, t(($) => $.englishName)],
        ['instructions', data.instructions, t(($) => $.instructions)],
        ['tips', data.tips, t(($) => $.tips)],
        ['mistakes', data.mistakes, t(($) => $.mistakes)],
        ['credit.sourceName', data.credit.sourceName, t(($) => $.sourceName)],
        ['credit.author', data.credit.author, t(($) => $.author)],
        ['credit.license', data.credit.license, t(($) => $.license)],
        ['credit.sourceUrl', sourceLink(data.credit.sourceUrl), t(($) => $.sourceUrl)],
        ['credit.licenseUrl', sourceLink(data.credit.licenseUrl), t(($) => $.licenseUrl)],
      ].filter(([, value]) => !value?.trim())
    : []
  const terms = (values: string[], labels?: Record<string, string>) =>
    values.map((value) => labels?.[value] || value).join(' / ')
  const stats = [
    [t(($) => $.equipment), terms(data.equipment, meta?.equipment)],
    [t(($) => $.recordType), meta?.recordTypes[data.recordType] || data.recordType],
    ...(data.difficulty?.trim()
      ? [[t(($) => $.difficulty), meta?.difficulties?.[data.difficulty] || data.difficulty]]
      : []),
  ]
  const facts = (
    <dl className={styles.stats}>
      {stats.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value.trim() || t(($) => $.none)}</dd>
        </div>
      ))}
    </dl>
  )
  const SectionHeading = embedded ? 'h3' : 'h2'
  const aliases = data.aliases.filter((alias) => alias.trim())
  const lines = (value: string) =>
    value
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
  const stepLines = lines(data.instructions)
  const steps = stepLines.length ? { label: t(($) => $.instructions), lines: stepLines } : undefined
  const notes = [
    { kind: 'tips', label: t(($) => $.tips), lines: lines(data.tips) },
    { kind: 'mistakes', label: t(($) => $.mistakes), lines: lines(data.mistakes) },
  ].filter((note) => note.lines.length > 0)
  // Real counts double as jump links into the lesson below.
  const overview = [
    ...(steps ? [{ id: sectionId + '-steps', count: steps.lines.length, label: steps.label }] : []),
    ...notes.map((note) => ({
      id: sectionId + '-' + note.kind,
      count: note.lines.length,
      label: note.label,
    })),
  ]
  return (
    <article className={styles.detail} data-embedded={embedded}>
      {admin && !embedded && <AdminNavigation />}
      {!embedded && <BackLink className={styles.back} to={returnTo} label={t(($) => $.back)} />}
      <section className={styles.hero} data-media={data.media.length > 0}>
        {data.media.length > 0 && (
          <div className={styles.mediaColumn}>
            <MediaStage media={data.media} />
            {facts}
          </div>
        )}
        <div className={styles.identity}>
          <div className={styles.identityTop}>
            <div className={styles.badges}>
              <span className={styles.categoryTag}>
                {meta?.categories[data.category] || data.category}
              </span>
              <span>{t(($) => $.origins[data.origin])}</span>
              {(admin || data.status === 'ARCHIVED') && (
                <span className={styles.stateBadge}>
                  {admin ? t(($) => $.states[data.status]) : t(($) => $.archivedState)}
                </span>
              )}
            </div>
            {!admin && !onSelect && (
              <div className={styles.quickActions}>
                <Tooltip content={data.favorite ? t(($) => $.unfavorite) : t(($) => $.favorite)}>
                  <Button
                    type="button"
                    variant="secondary"
                    shape="circle"
                    className={styles.quickButton}
                    data-favorite-pop={favoritePop ? 'true' : undefined}
                    aria-label={data.favorite ? t(($) => $.unfavorite) : t(($) => $.favorite)}
                    aria-pressed={data.favorite}
                    aria-busy={busy || undefined}
                    disabled={busy || data.status !== 'ACTIVE'}
                    onClick={() => {
                      const nextFavorite = !data.favorite
                      void run(
                        (signal) => setFavorite(id, nextFavorite, signal),
                        () => {
                          acceptUpdate({ ...data, favorite: nextFavorite })
                          setFavoritePopId(nextFavorite ? id : null)
                        },
                      )
                    }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <g
                        className={styles.favoriteGlyph}
                        onAnimationEnd={() => setFavoritePopId(null)}
                      >
                        <path
                          className={styles.favoriteBody}
                          d="M7.75 3.75h8.5A2.25 2.25 0 0 1 18.5 6v13.75a.5.5 0 0 1-.76.43L12 16.65l-5.74 3.53a.5.5 0 0 1-.76-.43V6a2.25 2.25 0 0 1 2.25-2.25Z"
                        />
                        <path className={styles.favoriteRibbon} d="M9.25 7.75h5.5" />
                        <path
                          className={styles.favoriteCheck}
                          pathLength={1}
                          d="M9.15 10.35 11.1 12.3l3.9-4.1"
                        />
                      </g>
                    </svg>
                  </Button>
                </Tooltip>
                <Tooltip content={t(($) => $.copy)}>
                  <ButtonLink
                    variant="secondary"
                    shape="circle"
                    className={styles.quickButton}
                    aria-label={t(($) => $.copy)}
                    to={
                      '/exercises/new?copy=' +
                      encodeURIComponent(id) +
                      '&returnTo=' +
                      encodeURIComponent(returnTo)
                    }
                  >
                    <CopyIcon />
                  </ButtonLink>
                </Tooltip>
              </div>
            )}
          </div>
          {embedded ? <h2>{data.name}</h2> : <h1>{data.name}</h1>}
          {aliases.length > 0 && (
            <p className={styles.aliases}>
              <span>{t(($) => $.aliases)}</span> {aliases.join(' / ')}
            </p>
          )}
          {onSelect && (
            <Button disabled={disabled || data.status !== 'ACTIVE'} onClick={() => onSelect(data)}>
              {trainingText(($) => $.choose)} <AddIcon />
            </Button>
          )}
          {data.provenance && (
            <p>
              <Link
                to={'/exercises/' + data.id + '/source'}
                target={onSelect ? '_blank' : undefined}
                rel={onSelect ? 'noreferrer' : undefined}
              >
                {trainingText(($) => $.copiedFrom, { name: data.provenance.copiedFromName })}
              </Link>
            </p>
          )}
          <div className={styles.muscles}>
            <div className={styles.muscleGroup} data-kind="primary">
              <span className={styles.muscleLabel}>{t(($) => $.primaryMuscles)}</span>
              <span className={styles.chips}>
                {data.primaryMuscles.length
                  ? data.primaryMuscles.map((code) => (
                      <span key={code}>{meta?.muscles[code] || code}</span>
                    ))
                  : t(($) => $.none)}
              </span>
            </div>
            {data.secondaryMuscles.length > 0 && (
              <div className={styles.muscleGroup} data-kind="secondary">
                <span className={styles.muscleLabel}>{t(($) => $.secondaryMuscles)}</span>
                <span className={styles.chips}>
                  {data.secondaryMuscles.map((code) => (
                    <span key={code}>{meta?.muscles[code] || code}</span>
                  ))}
                </span>
              </div>
            )}
          </div>
          {data.media.length === 0 && facts}
          {overview.length > 0 && (
            <nav className={styles.overview} aria-label={t(($) => $.teachingSection)}>
              {overview.map(({ id: target, count, label }) => (
                <a key={target} href={'#' + target}>
                  <span className={styles.overviewFigure}>{count}</span>
                  <span>{label}</span>
                </a>
              ))}
            </nav>
          )}
          {!onSelect && (admin || data.origin === 'CUSTOM') && (
            <div className={styles.actions}>
              <ButtonLink
                variant="primary"
                to={base + '/' + id + '/edit?returnTo=' + encodeURIComponent(returnTo)}
              >
                {t(($) => $.edit)}
              </ButtonLink>
            </div>
          )}
          {!onSelect && (admin || data.origin === 'CUSTOM') && (
            <div className={styles.statusActions}>
              {admin ? (
                <>
                  {data.status !== 'ACTIVE' && (
                    <Button
                      variant="primary"
                      disabled={busy || missing.length > 0}
                      onClick={() => changeStatus('ACTIVE')}
                    >
                      {t(($) => $.publish)}
                    </Button>
                  )}
                  {data.status !== 'DRAFT' && (
                    <Button variant="outline" disabled={busy} onClick={() => changeStatus('DRAFT')}>
                      {t(($) => $.draft)}
                    </Button>
                  )}
                  {data.status !== 'ARCHIVED' && (
                    <Button
                      variant="danger-soft"
                      disabled={busy}
                      onClick={() => changeStatus('ARCHIVED')}
                    >
                      {t(($) => $.unpublish)}
                    </Button>
                  )}
                </>
              ) : (
                <Button
                  variant={data.status === 'ARCHIVED' ? 'secondary' : 'danger-soft'}
                  disabled={busy}
                  onClick={() => changeStatus(data.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED')}
                >
                  {data.status === 'ARCHIVED' ? t(($) => $.restore) : t(($) => $.archive)}
                </Button>
              )}
            </div>
          )}
          {missing.length > 0 && (
            <section className={styles.publishNotice}>
              <h2>{t(($) => $.publishMissing)}</h2>
              <div className={styles.actions}>
                {missing.map(([field, , label]) => (
                  <Link
                    key={field}
                    to={
                      base +
                      '/' +
                      id +
                      '/edit?returnTo=' +
                      encodeURIComponent(returnTo) +
                      '&field=' +
                      encodeURIComponent(field || '')
                    }
                  >
                    <ArrowButtonContent direction="right" label={label} />
                  </Link>
                ))}
              </div>
            </section>
          )}
          {steps || notes.length > 0 ? (
            <div className={styles.lesson}>
              {steps && (
                <section className={styles.steps} id={sectionId + '-steps'}>
                  <SectionHeading>{steps.label}</SectionHeading>
                  <ol>
                    {steps.lines.map((line, index) => (
                      <li key={index}>
                        <span className={styles.stepNumber} aria-hidden="true">
                          {String(index + 1).padStart(2, '0')}
                        </span>
                        <span>{line}</span>
                      </li>
                    ))}
                  </ol>
                </section>
              )}
              {notes.length > 0 && (
                <div className={styles.notes} data-split={notes.length > 1}>
                  {notes.map(({ label, lines, kind }) => (
                    <section
                      className={styles.note}
                      data-kind={kind}
                      key={kind}
                      id={sectionId + '-' + kind}
                    >
                      <SectionHeading>{label}</SectionHeading>
                      <ul>
                        {lines.map((line, index) => (
                          <li key={index}>{line}</li>
                        ))}
                      </ul>
                    </section>
                  ))}
                </div>
              )}
            </div>
          ) : (
            data.media.length === 0 && <p className={styles.emptyText}>{t(($) => $.none)}</p>
          )}
        </div>
      </section>
      {showProgress && (
        <ExerciseProgressSection
          exerciseName={data.name}
          recordType={data.recordType}
          days={statsDays}
          onDaysChange={setStatsDays}
          stats={currentStats?.data}
          loaded={!!currentStats?.loaded}
          embedded={embedded}
          locale={locale}
        />
      )}
      <Credits data={data} />
    </article>
  )
}

function ExerciseProgressSection({
  exerciseName,
  recordType,
  days,
  onDaysChange,
  stats,
  loaded,
  embedded,
  locale,
}: {
  exerciseName: string
  recordType: string
  days: StatsWindow
  onDaysChange: (value: StatsWindow) => void
  stats?: ExerciseStats
  loaded: boolean
  embedded: boolean
  locale: Locale
}) {
  const { t } = useTranslation('exercises')
  const headingId = useId().replace(/[^\w-]/g, '') + '-progress'
  const showChart = recordType === 'WEIGHT_REPS' || (stats?.e1rmTrend.length ?? 0) > 0
  const SectionTitle = embedded ? 'h3' : 'h2'

  if (loaded && !stats) return null
  if (loaded && stats && !showChart && stats.totalEffectiveSets === 0) {
    return (
      <section className={styles.progressSection} aria-labelledby={headingId}>
        <div className={styles.progressHeader}>
          <SectionTitle id={headingId} className={styles.progressTitle}>
            {t(($) => $.progress.title)}
          </SectionTitle>
        </div>
        <p className={styles.progressEmpty}>{t(($) => $.progress.emptyStats)}</p>
      </section>
    )
  }

  return (
    <section className={styles.progressSection} aria-labelledby={headingId} aria-busy={!loaded}>
      <div className={styles.progressHeader}>
        <SectionTitle id={headingId} className={styles.progressTitle}>
          {t(($) => $.progress.title)}
        </SectionTitle>
        {showChart && (
          <SegmentedControl
            label={t(($) => $.progress.windowLabel)}
            value={String(days)}
            options={[
              { value: '30', label: t(($) => $.progress.days30) },
              { value: '90', label: t(($) => $.progress.days90) },
              { value: '180', label: t(($) => $.progress.days180) },
              { value: '365', label: t(($) => $.progress.days365) },
            ]}
            onChange={(value) => {
              const parsed = Number(value)
              if (parsed === 30 || parsed === 90 || parsed === 180 || parsed === 365) {
                onDaysChange(parsed)
              }
            }}
            variant="option"
          />
        )}
      </div>
      {!loaded ? (
        <LoadingRegion
          pending
          label={t(($) => $.progress.loading)}
          fallback={
            <div className={styles.progressSkeleton} aria-hidden="true">
              <div className={styles.progressMetrics}>
                {[0, 1, 2, 3].map((item) => (
                  <div key={item}>
                    <span className={styles.skeletonLabel}>
                      <Skeleton />
                    </span>
                    <span className={styles.skeletonStat}>
                      <Skeleton />
                    </span>
                  </div>
                ))}
              </div>
              <div className={styles.progressChartSkeleton}>
                <Skeleton shape="rectangle" />
              </div>
            </div>
          }
        />
      ) : (
        stats && (
          <>
            <dl className={styles.progressMetrics}>
              <div>
                <dt>{t(($) => $.progress.bestWeight)}</dt>
                <dd>
                  {stats.bestWeight !== null ? (
                    <>
                      <span className={styles.progressFigure}>
                        {formatMetricValue(stats.bestWeight)}
                      </span>
                      <span className={styles.progressUnit}>KG</span>
                    </>
                  ) : (
                    <span className={styles.progressMissing}>—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>
                  <GlossaryText text={t(($) => $.progress.bestE1rm)} />
                </dt>
                <dd>
                  {stats.bestE1rm !== null ? (
                    <>
                      <span className={styles.progressFigure}>
                        {formatMetricValue(stats.bestE1rm)}
                      </span>
                      <span className={styles.progressUnit}>KG</span>
                    </>
                  ) : (
                    <span className={styles.progressMissing}>—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>{t(($) => $.progress.bestSetVolume)}</dt>
                <dd>
                  {stats.bestSetVolume !== null ? (
                    <>
                      <span className={styles.progressFigure}>
                        {formatMetricValue(stats.bestSetVolume)}
                      </span>
                      <span className={styles.progressUnit}>KG</span>
                    </>
                  ) : (
                    <span className={styles.progressMissing}>—</span>
                  )}
                </dd>
              </div>
              <div>
                <dt>
                  <GlossaryText text={t(($) => $.progress.totalEffectiveSets)} />
                </dt>
                <dd>
                  <span className={styles.progressFigure}>
                    {formatNumber(stats.totalEffectiveSets, locale)}
                  </span>
                  <span className={styles.progressUnit}>{t(($) => $.progress.setsUnit)}</span>
                </dd>
              </div>
            </dl>
            {showChart && (
              <E1rmTrendChart
                points={stats.e1rmTrend}
                title={t(($) => $.progress.chartTitle)}
                unitLabel="KG"
                emptyLabel={t(($) => $.progress.emptyTrend, { days })}
                latestLabel={t(($) => $.progress.latest)}
                peakLabel={t(($) => $.progress.peak)}
                ariaLabel={t(($) => $.progress.chartAria, { name: exerciseName })}
              />
            )}
          </>
        )
      )}
    </section>
  )
}

// Mirrors the card and lesson layout so the page does not shift when the exercise arrives.
function DetailSkeleton() {
  const bar = (className: string, key?: number) => (
    <span className={className} key={key}>
      <Skeleton />
    </span>
  )
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <div className={styles.hero} data-media="true">
        <div className={styles.mediaColumn}>
          <div className={styles.stage}>
            <div className={styles.stageFrames}>
              <div className={styles.stageFrame} data-current="true">
                <Skeleton shape="rectangle" />
              </div>
            </div>
            <div className={styles.stageControls}>
              <div className={styles.frameTrack}>
                {[0, 1].map((index) => (
                  <span className={styles.frameTab} data-current={index === 0} key={index} />
                ))}
              </div>
            </div>
          </div>
          <div className={styles.stats}>
            {[0, 1, 2].map((index) => (
              <div key={index}>
                {bar(styles.skeletonLabel)}
                {bar(styles.skeletonStat)}
              </div>
            ))}
          </div>
        </div>
        <div className={styles.identity}>
          <div className={styles.badges}>
            {bar(styles.skeletonTag)}
            {bar(styles.skeletonBadge)}
          </div>
          {bar(styles.skeletonTitle)}
          <div className={styles.muscles}>
            <div className={styles.muscleGroup}>
              {bar(styles.skeletonLabel)}
              <span className={styles.chips}>
                {[0, 1].map((index) => bar(styles.skeletonChip, index))}
              </span>
            </div>
          </div>
          <div className={styles.overview}>
            {[0, 1, 2].map((index) => (
              <span key={index}>{bar(styles.skeletonStat)}</span>
            ))}
          </div>
          <div className={styles.lesson}>
            <div className={styles.steps}>
              {bar(styles.skeletonHeading)}
              <ol>
                {[0, 1, 2, 3].map((index) => (
                  <li key={index}>
                    <span className={styles.stepNumber}>{String(index + 1).padStart(2, '0')}</span>
                    {bar(styles.skeletonLine)}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </div>
      </div>
      <div className={`${styles.attribution} ${styles.skeletonAttribution}`}>
        <Skeleton />
      </div>
    </div>
  )
}

// All credits sit in one collapsed footer so licensing stays available without crowding the lesson.
function Credits({ data }: { data: ExerciseDetail }) {
  const { t } = useTranslation('exercises')
  const groups: {
    key: string
    label: string
    credit: Credit
    sources?: { url: string; index: number }[]
  }[] = [
    ...(data.credit.sourceName
      ? [{ key: 'content', label: t(($) => $.creditContent), credit: data.credit }]
      : []),
    ...(data.sourceCredit && data.sourceCredit.sourceUrl !== data.credit.sourceUrl
      ? [{ key: 'source', label: t(($) => $.creditContent), credit: data.sourceCredit }]
      : []),
    ...creditGroups(data.media).map((group) => ({
      key: 'media:' + group.key,
      label: t(($) => $.creditMedia),
      credit: group.credit,
      sources: group.sources.length > 1 ? group.sources : undefined,
    })),
  ].filter(({ credit }) =>
    [credit.sourceName, credit.author, credit.license, credit.changes].some((value) =>
      value.trim(),
    ),
  )
  if (!groups.length) return null
  const hint = [
    ...new Set([
      ...groups.map(({ credit }) => credit.sourceName.split(' / ')[0]),
      ...groups.map(({ credit }) => credit.license),
    ]),
  ]
    .filter(Boolean)
    .join(' · ')
  return (
    <ExerciseCreditsDisclosure
      className={styles.attribution}
      title={t(($) => $.attribution)}
      hint={hint}
    >
      <div className={styles.attributionBody}>
        {groups.map((group) => (
          <section className={styles.creditGroup} key={group.key} aria-label={group.label}>
            <p className={styles.creditLabel}>{group.label}</p>
            <Attribution credit={group.credit} sources={group.sources} />
          </section>
        ))}
      </div>
    </ExerciseCreditsDisclosure>
  )
}

// Frames stack in one stage so the movement reads as a flipbook; playback only starts on request.
function MediaStage({ media }: { media: Media[] }) {
  const { t } = useTranslation('exercises')
  const [current, setCurrent] = useState(0)
  // Bumped on every manual pick so the autoplay timer restarts from the chosen frame.
  const [pick, setPick] = useState(0)
  // Hovering holds the current frame; leaving starts a full dwell again before the next switch.
  const [hovered, setHovered] = useState(false)
  const [states, setStates] = useState<Partial<Record<string, 'loaded' | 'failed'>>>({})
  const [viewing, setViewing] = useState(false)
  const frames = useRef<HTMLDivElement>(null)
  const viewer = useRef<HTMLDialogElement>(null)
  const count = media.length
  const shown = Math.min(current, count - 1)
  // The stage takes the first image's real proportions so no empty band surrounds the photo.
  const fit = (image: HTMLImageElement) => {
    if (frames.current && image.naturalWidth && image.naturalHeight)
      frames.current.style.setProperty(
        '--stage-ratio',
        String(image.naturalWidth / image.naturalHeight),
      )
  }
  const captionOf = (item: Media) => {
    const importedIndex = item.path.startsWith('/exercise-media/free-exercise-db/')
      ? /^动作示范 ([1-9]\d*)$/.exec(item.caption)?.[1]
      : undefined
    return importedIndex ? t(($) => $.mediaCaption, { index: importedIndex }) : item.caption
  }
  useEffect(() => {
    if (count < 2 || hovered || viewing) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const timer = window.setInterval(() => {
      if (!reduced.matches && !document.hidden) setCurrent((value) => (value + 1) % count)
    }, 2600)
    return () => window.clearInterval(timer)
  }, [count, pick, hovered, viewing])
  return (
    <section
      className={styles.stage}
      aria-label={t(($) => $.media)}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true)
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <div className={styles.stageFrames} ref={frames}>
        {media.map((item, index) => {
          const state = states[item.path] ?? 'loading'
          const caption = captionOf(item)
          return (
            <figure
              key={item.path}
              className={styles.stageFrame}
              data-current={index === shown}
              data-state={state}
              aria-hidden={index !== shown}
            >
              {state === 'loading' && <Skeleton shape="rectangle" />}
              <img
                src={item.path}
                alt={caption}
                width={640}
                height={480}
                loading={index < 2 ? 'eager' : 'lazy'}
                decoding="async"
                onLoad={(event) => {
                  if (index === 0) fit(event.currentTarget)
                  setStates((value) => ({ ...value, [item.path]: 'loaded' }))
                }}
                onError={() => setStates((value) => ({ ...value, [item.path]: 'failed' }))}
              />
            </figure>
          )
        })}
        <button
          type="button"
          className={styles.stageOpen}
          aria-label={t(($) => $.openImage)}
          onClick={() => {
            setViewing(true)
            viewer.current?.showModal()
          }}
        >
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" />
          </svg>
        </button>
      </div>
      <ImageViewer
        ref={viewer}
        src={media[shown].path}
        alt={captionOf(media[shown])}
        closeLabel={t(($) => $.closeImage)}
        onClose={() => setViewing(false)}
      />
      {count > 1 && (
        <div className={styles.stageControls}>
          <div className={styles.frameTrack} role="group" aria-label={t(($) => $.mediaFrames)}>
            {media.map((item, index) => (
              <button
                type="button"
                key={item.path}
                className={styles.frameTab}
                data-current={index === shown}
                aria-pressed={index === shown}
                aria-label={t(($) => $.mediaFrame, { index: index + 1 })}
                onClick={() => {
                  setCurrent(index)
                  setPick((value) => value + 1)
                }}
              />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

// Frames from one source share author, license and changes; only their original links differ.
function creditGroups(media: Media[]) {
  const groups = new Map<
    string,
    { key: string; credit: Credit; sources: { url: string; index: number }[] }
  >()
  media.forEach(({ credit }, index) => {
    const key = [
      credit.sourceName,
      credit.author,
      credit.license,
      credit.licenseUrl,
      credit.changes,
    ].join('\n')
    const group = groups.get(key) ?? { key, credit, sources: [] }
    if (
      sourceLink(credit.sourceUrl) &&
      !group.sources.some((source) => source.url === credit.sourceUrl)
    )
      group.sources.push({ url: credit.sourceUrl, index: index + 1 })
    groups.set(key, group)
  })
  return [...groups.values()]
}

function Attribution({
  credit,
  sources,
}: {
  credit: Credit
  sources?: { url: string; index: number }[]
}) {
  const { t } = useTranslation('exercises')
  const imported =
    credit.sourceName === 'free-exercise-db' || credit.sourceName.startsWith('free-exercise-db / ')
  const author =
    imported && credit.author === 'free-exercise-db contributors / wrkout'
      ? t(($) => $.freeExerciseAuthor)
      : credit.author
  let changes = credit.changes
  if (imported) {
    if (changes === '等比缩放至最长边 640px，转换为 WebP；未裁切或修改动作姿势')
      changes = t(($) => $.freeExerciseMediaChanges)
    else if (changes === 'Imported text; normalized classifications; see separate media credits')
      changes = t(($) => $.freeExerciseTextChanges)
    else if (changes === 'Imported text; normalized classifications; no media imported')
      changes = t(($) => $.freeExerciseTextOnlyChanges)
  }
  // Labeled cells keep source, author, license and original links apart instead of one dotted run.
  return (
    <dl className={styles.credit}>
      {credit.sourceName.trim() && (
        <div>
          <dt>{t(($) => $.creditSource)}</dt>
          <dd>
            {sources ? (
              credit.sourceName
            ) : (
              <a href={sourceLink(credit.sourceUrl)} target="_blank" rel="noreferrer">
                {credit.sourceName}
              </a>
            )}
          </dd>
        </div>
      )}
      {author.trim() && (
        <div>
          <dt>{t(($) => $.creditAuthor)}</dt>
          <dd>{author}</dd>
        </div>
      )}
      {credit.license.trim() && (
        <div>
          <dt>{t(($) => $.creditLicense)}</dt>
          <dd>
            <a href={sourceLink(credit.licenseUrl)} target="_blank" rel="noreferrer">
              {credit.license}
            </a>
          </dd>
        </div>
      )}
      {sources && (
        <div>
          <dt>{t(($) => $.creditOriginals)}</dt>
          <dd className={styles.sourceLinks}>
            {sources.map((source) => (
              <a
                key={source.url}
                className={styles.sourceIndex}
                href={sourceLink(source.url)}
                target="_blank"
                rel="noreferrer"
                aria-label={t(($) => $.mediaSource, { index: source.index })}
              >
                {String(source.index).padStart(2, '0')}
                <ArrowIcon direction="up-right" />
              </a>
            ))}
          </dd>
        </div>
      )}
      {changes.trim() && (
        <div className={styles.creditChanges}>
          <dt>{t(($) => $.creditChanges)}</dt>
          <dd>{changes}</dd>
        </div>
      )}
    </dl>
  )
}
