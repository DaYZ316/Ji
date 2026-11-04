import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { Button } from '@/shared/ui/Button'
import { AddIcon } from '@/shared/ui/AddIcon'
import type { ExerciseChoice } from './catalog'
import { useExerciseMutation, useExerciseResource } from './useExerciseResource'
import {
  exercisePath,
  exerciseReturn,
  setExerciseStatus,
  setFavorite,
  subscribeFavorites,
  sourceLink,
  type Credit,
  type Media,
  type ExerciseDetail,
  type Metadata,
} from './api'
import styles from './ExerciseDetail.module.css'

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
  useEffect(() => {
    const refresh = () => setUpdated(undefined)
    return subscribeFavorites(refresh)
  }, [])
  const { busy, run } = useExerciseMutation()
  const data = updated?.locale === locale ? updated.data : original
  const acceptUpdate = (result: ExerciseDetail) => setUpdated({ locale, data: result })
  if (!data)
    return (
      <div className={styles.detail} data-embedded={embedded} data-loading>
        {admin && !embedded && <AdminNavigation />}
        {!embedded && (
          <Link className={styles.back} to={returnTo}>
            <span aria-hidden="true">←</span> {t(($) => $.back)}
          </Link>
        )}
        {!error && (
          <LoadingRegion
            pending
            label={t(($) => $.loading)}
            fallback={<DetailSkeleton embedded={embedded} />}
          />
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
  const primary = terms(data.primaryMuscles, meta?.muscles)
  const stats = [
    [t(($) => $.equipment), terms(data.equipment, meta?.equipment)],
    [t(($) => $.secondaryMuscles), terms(data.secondaryMuscles, meta?.muscles)],
    [t(($) => $.recordType), meta?.recordTypes[data.recordType] || data.recordType],
    ...(data.difficulty?.trim()
      ? [[t(($) => $.difficulty), meta?.difficulties?.[data.difficulty] || data.difficulty]]
      : []),
  ]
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
  return (
    <article className={styles.detail} data-embedded={embedded}>
      {admin && !embedded && <AdminNavigation />}
      {!embedded && (
        <Link className={styles.back} to={returnTo}>
          <span aria-hidden="true">←</span> {t(($) => $.back)}
        </Link>
      )}
      <section className={styles.hero} data-media={data.media.length > 0}>
        {data.media.length > 0 && <MediaStage media={data.media} />}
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
                  <button
                    type="button"
                    className={styles.quickButton}
                    aria-label={data.favorite ? t(($) => $.unfavorite) : t(($) => $.favorite)}
                    aria-pressed={data.favorite}
                    aria-busy={busy || undefined}
                    disabled={busy || data.status !== 'ACTIVE'}
                    onClick={() => {
                      void run(
                        (signal) => setFavorite(id, !data.favorite, signal),
                        () => acceptUpdate({ ...data, favorite: !data.favorite }),
                      )
                    }}
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M7 3.5h10v17l-5-3.8-5 3.8z" />
                    </svg>
                  </button>
                </Tooltip>
                <Tooltip content={t(($) => $.copy)}>
                  <Link
                    className={styles.quickButton}
                    aria-label={t(($) => $.copy)}
                    to={
                      '/exercises/new?copy=' +
                      encodeURIComponent(id) +
                      '&returnTo=' +
                      encodeURIComponent(returnTo)
                    }
                  >
                    <svg
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="8" y="8" width="12" height="12" rx="2.5" />
                      <path d="M16 4.5H6.5a2 2 0 0 0-2 2V16" />
                    </svg>
                  </Link>
                </Tooltip>
              </div>
            )}
          </div>
          {embedded ? <h2>{data.name}</h2> : <h1>{data.name}</h1>}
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
          {aliases.length > 0 && (
            <p className={styles.aliases}>
              <span>{t(($) => $.aliases)}</span> {aliases.join(' / ')}
            </p>
          )}
          <p className={styles.target}>
            <span className={styles.targetLabel}>{t(($) => $.primaryMuscles)}</span>
            <span className={styles.targetValue}>{primary || t(($) => $.none)}</span>
          </p>
          <dl className={styles.stats}>
            {stats.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value.trim() || t(($) => $.none)}</dd>
              </div>
            ))}
          </dl>
          <p className={styles.recordHelp}>{t(($) => $.recordHelp)}</p>
          {!onSelect && (admin || data.origin === 'CUSTOM') && (
            <div className={styles.actions}>
              {(admin || data.origin === 'CUSTOM') && (
                <Link
                  className={'button ' + styles.actionButton}
                  to={base + '/' + id + '/edit?returnTo=' + encodeURIComponent(returnTo)}
                >
                  {t(($) => $.edit)}
                </Link>
              )}
            </div>
          )}
        </div>
      </section>
      {!onSelect && (admin || data.origin === 'CUSTOM') && (
        <div className={styles.statusActions}>
          {admin ? (
            <>
              {data.status !== 'ACTIVE' && (
                <button
                  disabled={busy || missing.length > 0}
                  onClick={() => changeStatus('ACTIVE')}
                >
                  {t(($) => $.publish)}
                </button>
              )}
              {data.status !== 'DRAFT' && (
                <button className="secondary" disabled={busy} onClick={() => changeStatus('DRAFT')}>
                  {t(($) => $.draft)}
                </button>
              )}
              {data.status !== 'ARCHIVED' && (
                <button
                  className="secondary"
                  disabled={busy}
                  onClick={() => changeStatus('ARCHIVED')}
                >
                  {t(($) => $.unpublish)}
                </button>
              )}
            </>
          ) : (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => changeStatus(data.status === 'ARCHIVED' ? 'ACTIVE' : 'ARCHIVED')}
            >
              {data.status === 'ARCHIVED' ? t(($) => $.restore) : t(($) => $.archive)}
            </button>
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
                {label} →
              </Link>
            ))}
          </div>
        </section>
      )}
      {steps || notes.length > 0 ? (
        <div className={styles.lesson} data-split={!!steps && notes.length > 0}>
          {steps && (
            <section className={styles.steps}>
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
            <div className={styles.notes}>
              {notes.map(({ label, lines, kind }) => (
                <section className={styles.note} data-kind={kind} key={kind}>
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
      <Credits data={data} />
    </article>
  )
}
// Mirrors the card and lesson layout so the page does not shift when the exercise arrives.
function DetailSkeleton({ embedded }: { embedded: boolean }) {
  const bar = (className: string, key?: number) => (
    <span className={className} key={key}>
      <Skeleton />
    </span>
  )
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <div className={styles.hero} data-media="true">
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
        <div className={styles.identity}>
          <div className={styles.badges}>
            {bar(styles.skeletonTag)}
            {bar(styles.skeletonBadge)}
          </div>
          {bar(styles.skeletonTitle)}
          <p className={styles.target}>
            {bar(styles.skeletonLabel)}
            {bar(styles.skeletonTarget)}
          </p>
          <div className={styles.stats}>
            {[0, 1, 2].map((index) => (
              <div key={index}>
                {bar(styles.skeletonLabel)}
                {bar(styles.skeletonStat)}
              </div>
            ))}
          </div>
          {!embedded && bar(styles.skeletonHelp)}
          <div className={styles.actions}>
            {[0, 1].map((index) => (
              <span className={styles.skeletonAction} key={index}>
                <Skeleton shape="rectangle" />
              </span>
            ))}
          </div>
        </div>
      </div>
      <div className={styles.lesson} data-split="true">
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
        <div className={styles.notes}>
          {[0, 1].map((section) => (
            <div className={styles.note} key={section}>
              {bar(styles.skeletonHeading)}
              {[0, 1].map((index) => bar(styles.skeletonLine, index))}
            </div>
          ))}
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
    <details className={styles.attribution}>
      <summary>
        <span className={styles.attributionTitle}>{t(($) => $.attribution)}</span>
        <span className={styles.attributionHint}>{hint}</span>
        <svg
          className={styles.attributionChevron}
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
      </summary>
      <div className={styles.attributionBody}>
        {groups.map((group) => (
          <section className={styles.creditGroup} key={group.key} aria-label={group.label}>
            <p className={styles.creditLabel}>{group.label}</p>
            <Attribution credit={group.credit} sources={group.sources} />
          </section>
        ))}
      </div>
    </details>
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
      <dialog
        ref={viewer}
        className={styles.viewer}
        aria-label={captionOf(media[shown])}
        autoFocus
        onClose={() => setViewing(false)}
        onClick={(event) => {
          if (event.target === event.currentTarget || event.target instanceof HTMLImageElement)
            event.currentTarget.close()
        }}
      >
        <img src={media[shown].path} alt={captionOf(media[shown])} />
        <Button
          type="button"
          className={styles.viewerClose}
          aria-label={t(($) => $.closeImage)}
          onClick={() => viewer.current?.close()}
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
        </Button>
      </dialog>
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
                <span aria-hidden="true">↗</span>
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
