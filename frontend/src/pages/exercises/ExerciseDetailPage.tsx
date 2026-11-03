import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { ExerciseAdminGuard } from './ExerciseAdminGuard'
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
import styles from './ExerciseDetailPage.module.css'

export function ExerciseDetailPage({ admin = false }: { admin?: boolean }) {
  const { id = '' } = useParams()
  const content = <Detail key={id + String(admin)} id={id} admin={admin} />
  return <Shell wide>{admin ? <ExerciseAdminGuard>{content}</ExerciseAdminGuard> : content}</Shell>
}
export function Detail({
  id,
  admin,
  embedded = false,
}: {
  id: string
  admin: boolean
  embedded?: boolean
}) {
  const { t } = useTranslation('exercises')
  const { t: feedbackText } = useTranslation('exercisesFeedback')
  const [params] = useSearchParams()
  const returnTo = embedded
    ? '/exercises' + (params.size ? '?' + params.toString() : '')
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
        {admin && <AdminNavigation />}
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
  const rows = [
    ...(data.difficulty?.trim()
      ? [[t(($) => $.difficulty), meta?.difficulties?.[data.difficulty] || data.difficulty]]
      : []),
    [t(($) => $.primaryMuscles), data.primaryMuscles.map((v) => meta?.muscles[v] || v).join(' / ')],
    [
      t(($) => $.secondaryMuscles),
      data.secondaryMuscles.map((v) => meta?.muscles[v] || v).join(' / '),
    ],
    [t(($) => $.equipment), data.equipment.map((v) => meta?.equipment[v] || v).join(' / ')],
    [t(($) => $.category), meta?.categories[data.category] || data.category],
    [t(($) => $.recordType), meta?.recordTypes[data.recordType] || data.recordType],
  ]
  const FactsContainer = embedded ? 'section' : 'aside'
  const SectionHeading = embedded ? 'h3' : 'h2'
  const Subheading = embedded ? 'h4' : 'h3'
  const aliases = data.aliases.filter((alias) => alias.trim())
  const teachingSections = [
    { label: t(($) => $.instructions), value: data.instructions, ordered: true },
    { label: t(($) => $.tips), value: data.tips, ordered: false },
    { label: t(($) => $.mistakes), value: data.mistakes, ordered: false },
  ]
    .map(({ value, ...section }) => ({
      ...section,
      lines: value
        .split('\n')
        .map((line) => line.trim())
        .filter(Boolean),
    }))
    .filter(({ lines }) => lines.length > 0)
  return (
    <article className={styles.detail} data-embedded={embedded}>
      {admin && <AdminNavigation />}
      {!embedded && (
        <Link className={styles.back} to={returnTo}>
          <span aria-hidden="true">←</span> {t(($) => $.back)}
        </Link>
      )}
      <div className={styles.heading}>
        <div className={styles.identity}>
          <div className={styles.badges}>
            <span>{t(($) => $.origins[data.origin])}</span>
            {(admin || data.status === 'ARCHIVED') && (
              <span className={styles.stateBadge}>
                {admin ? t(($) => $.states[data.status]) : t(($) => $.archivedState)}
              </span>
            )}
          </div>
          {embedded ? <h2>{data.name}</h2> : <h1>{data.name}</h1>}
        </div>
        <div className={styles.actions}>
          {!admin && (
            <LoadingButton
              className={styles.actionButton}
              busy={busy}
              busyLabel={t(($) => $.saving)}
              disabled={data.status !== 'ACTIVE'}
              aria-pressed={data.favorite}
              onClick={() => {
                void run(
                  (signal) => setFavorite(id, !data.favorite, signal),
                  () => acceptUpdate({ ...data, favorite: !data.favorite }),
                )
              }}
            >
              {data.favorite ? t(($) => $.unfavorite) : t(($) => $.favorite)}
            </LoadingButton>
          )}
          {!admin && (
            <Link
              className={styles.actionLink}
              to={
                '/exercises/new?copy=' +
                encodeURIComponent(id) +
                '&returnTo=' +
                encodeURIComponent(returnTo)
              }
            >
              {t(($) => $.copy)}
            </Link>
          )}
          {(admin || data.origin === 'CUSTOM') && (
            <Link
              className={'button ' + styles.actionButton}
              to={base + '/' + id + '/edit?returnTo=' + encodeURIComponent(returnTo)}
            >
              {t(($) => $.edit)}
            </Link>
          )}
        </div>
      </div>
      {(admin || data.origin === 'CUSTOM') && (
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
      <div className={styles.detailGrid}>
        <FactsContainer className={styles.facts}>
          <SectionHeading>{t(($) => $.basicSection)}</SectionHeading>
          <dl>
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value.trim() || t(($) => $.none)}</dd>
              </div>
            ))}
          </dl>
          <p className={styles.recordHelp}>{t(($) => $.recordHelp)}</p>
          {aliases.length > 0 && (
            <>
              <Subheading>{t(($) => $.aliases)}</Subheading>
              <p className={styles.aliases}>{aliases.join(' / ')}</p>
            </>
          )}
        </FactsContainer>
        <div className={styles.teaching}>
          {data.media.length > 0 && (
            <section className={styles.demonstration} aria-label={t(($) => $.media)}>
              <div className={styles.mediaGrid}>
                {data.media.map((m, index) => (
                  <MediaFrame key={m.path} media={m} index={index} />
                ))}
              </div>
            </section>
          )}
          {teachingSections.length > 0 && (
            <div className={styles.instructions}>
              {teachingSections.map(({ label, lines, ordered }) => {
                const List = ordered ? 'ol' : 'ul'
                return (
                  <section key={label}>
                    <SectionHeading>{label}</SectionHeading>
                    <List>
                      {lines.map((line, index) => (
                        <li key={index}>{line}</li>
                      ))}
                    </List>
                  </section>
                )
              })}
            </div>
          )}
          {data.media.length === 0 && teachingSections.length === 0 && (
            <p className={styles.emptyText}>{t(($) => $.none)}</p>
          )}
        </div>
      </div>
      <Credits data={data} />
    </article>
  )
}
// Reuses the detail layout classes so the placeholder follows the standalone, preview and narrow layouts.
function DetailSkeleton({ embedded }: { embedded: boolean }) {
  const line = (className: string) => (
    <span className={className}>
      <Skeleton />
    </span>
  )
  return (
    <div className={styles.skeleton} aria-hidden="true">
      <div className={styles.heading}>
        <div className={styles.identity}>
          <div className={styles.badges}>{line(styles.skeletonBadge)}</div>
          {line(styles.skeletonTitle)}
        </div>
        <div className={styles.actions}>
          {[0, 1].map((index) => (
            <span className={styles.skeletonAction} key={index}>
              <Skeleton shape="rectangle" />
            </span>
          ))}
        </div>
      </div>
      <div className={styles.detailGrid}>
        <div className={`${styles.facts} ${styles.skeletonFacts}`}>
          {line(styles.skeletonHeading)}
          <dl>
            {Array.from({ length: 6 }, (_, index) => (
              <div key={index}>
                <dt>
                  <Skeleton />
                </dt>
                <dd>
                  <Skeleton />
                </dd>
              </div>
            ))}
          </dl>
          {!embedded && (
            <p className={styles.recordHelp}>
              <Skeleton />
              <Skeleton />
            </p>
          )}
        </div>
        <div className={`${styles.teaching} ${styles.skeletonTeaching}`}>
          <div className={styles.demonstration}>
            <div className={styles.mediaGrid}>
              {[0, 1].map((index) => (
                <figure className={styles.frame} key={index}>
                  <span className={styles.frameImage}>
                    <Skeleton shape="rectangle" />
                  </span>
                  <figcaption>
                    <span className={styles.frameIndex}>{String(index + 1).padStart(2, '0')}</span>
                    <span className={styles.skeletonCaption}>
                      <Skeleton />
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
          <div className={styles.instructions}>
            {[4, 3].map((count, section) => (
              <section key={section}>
                {line(styles.skeletonHeading)}
                <ol className={styles.skeletonSteps}>
                  {Array.from({ length: count }, (_, index) => (
                    <li key={index}>
                      <Skeleton />
                    </li>
                  ))}
                </ol>
              </section>
            ))}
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
// Each frame keeps its 4:3 slot; the placeholder stays until the image decodes, then the photo fades in.
function MediaFrame({ media, index }: { media: Media; index: number }) {
  const { t } = useTranslation('exercises')
  const importedIndex = media.path.startsWith('/exercise-media/free-exercise-db/')
    ? /^动作示范 ([1-9]\d*)$/.exec(media.caption)?.[1]
    : undefined
  const caption = importedIndex ? t(($) => $.mediaCaption, { index: importedIndex }) : media.caption
  const [state, setState] = useState<'loading' | 'loaded' | 'failed'>('loading')
  return (
    <figure className={styles.frame}>
      <span className={styles.frameImage} data-state={state}>
        {state === 'loading' && <Skeleton shape="rectangle" />}
        <img
          src={media.path}
          alt={caption}
          width={640}
          height={480}
          loading={index < 2 ? 'eager' : 'lazy'}
          decoding="async"
          onLoad={() => setState('loaded')}
          onError={() => setState('failed')}
        />
      </span>
      <figcaption>
        <span className={styles.frameIndex} aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
        <span>{caption}</span>
      </figcaption>
    </figure>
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
