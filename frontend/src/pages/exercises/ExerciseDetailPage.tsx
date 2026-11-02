import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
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
  type ExerciseDetail,
  type Metadata,
} from './api'
import styles from './Exercises.module.css'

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
      <>
        {!embedded && <Link to={returnTo}>{t(($) => $.back)}</Link>}
        {!error && <ContentSkeleton label={t(($) => $.loading)} />}
      </>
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
    ...(data.difficulty
      ? [[t(($) => $.difficulty), meta?.difficulties?.[data.difficulty] || data.difficulty]]
      : []),
    [t(($) => $.primaryMuscles), data.primaryMuscles.map((v) => meta?.muscles[v] || v).join(' / ')],
    [
      t(($) => $.secondaryMuscles),
      data.secondaryMuscles.map((v) => meta?.muscles[v] || v).join(' / ') || '—',
    ],
    [t(($) => $.equipment), data.equipment.map((v) => meta?.equipment[v] || v).join(' / ')],
    [t(($) => $.category), meta?.categories[data.category] || data.category],
    [t(($) => $.recordType), meta?.recordTypes[data.recordType] || data.recordType],
  ]
  const FactsContainer = embedded ? 'details' : 'aside'
  return (
    <article className={embedded ? styles.embeddedDetail : undefined}>
      {admin && <AdminNavigation />}
      {!embedded && (
        <Link className={styles.back} to={returnTo}>
          {t(($) => $.back)}
        </Link>
      )}
      <div className={styles.heading}>
        <div>
          <span className={styles.eyebrow}>
            {t(($) => $.origins[data.origin])}
            {admin ? ' · ' + t(($) => $.states[data.status]) : ''}
          </span>
          {embedded ? <h2>{data.name}</h2> : <h1>{data.name}</h1>}
          <p>{data.englishName}</p>
        </div>
        <div className={styles.actions}>
          {!admin && (
            <LoadingButton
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
              className="button secondary"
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
        <section className={styles.attribution}>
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
        {(!embedded || data.media.length > 0) && (
          <section className={styles.demonstration} aria-label={t(($) => $.media)}>
            {data.media.length ? (
              <div className={styles.mediaGrid}>
                {data.media.map((m) => (
                  <figure key={m.path}>
                    <img src={m.path} alt={m.caption} width={640} height={480} loading="lazy" />
                    <figcaption>
                      {m.caption}
                      <Attribution credit={m.credit} />
                    </figcaption>
                  </figure>
                ))}
              </div>
            ) : (
              <div className={styles.noMedia}>
                <span>{t(($) => $.noMedia)}</span>
                <p>{data.name}</p>
              </div>
            )}
          </section>
        )}
        <FactsContainer className={styles.facts}>
          {embedded ? (
            <summary>{t(($) => $.basicSection)}</summary>
          ) : (
            <h2>{t(($) => $.detailTitle)}</h2>
          )}
          <dl>
            {rows.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          <p>{t(($) => $.recordHelp)}</p>
          {data.aliases.length > 0 && (
            <>
              <h3>{t(($) => $.aliases)}</h3>
              <p>{data.aliases.join(' / ')}</p>
            </>
          )}
        </FactsContainer>
      </div>
      <div className={styles.instructions}>
        {(
          [
            [t(($) => $.instructions), data.instructions],
            [t(($) => $.tips), data.tips],
            [t(($) => $.mistakes), data.mistakes],
          ] as const
        ).map(([label, value]) => (
          <section key={label}>
            <h2>{label}</h2>
            {value ? (
              <ol>
                {value
                  .split('\n')
                  .filter(Boolean)
                  .map((line, index) => (
                    <li key={index}>{line}</li>
                  ))}
              </ol>
            ) : (
              <p>{t(($) => $.noDescription)}</p>
            )}
          </section>
        ))}
      </div>
      {(data.credit.sourceName || data.sourceCredit) && (
        <section className={styles.attribution}>
          <h2>{t(($) => $.attribution)}</h2>
          <Attribution credit={data.credit} />
          {data.sourceCredit && data.sourceCredit.sourceUrl !== data.credit.sourceUrl && (
            <Attribution credit={data.sourceCredit} />
          )}
        </section>
      )}
    </article>
  )
}
function Attribution({ credit }: { credit: Credit }) {
  return (
    <div className={styles.credit}>
      <span>
        <a href={sourceLink(credit.sourceUrl)} target="_blank" rel="noreferrer">
          {credit.sourceName}
        </a>
        {' · '}
        {credit.author}
        {' · '}
        <a href={sourceLink(credit.licenseUrl)} target="_blank" rel="noreferrer">
          {credit.license}
        </a>
      </span>
      {credit.changes && <span>{credit.changes}</span>}
    </div>
  )
}
