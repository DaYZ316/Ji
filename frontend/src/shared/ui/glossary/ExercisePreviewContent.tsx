import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useInRouterContext } from 'react-router'
import { requestJson } from '@/shared/api/client'
import { fetchQuery, readQuery } from '@/shared/api/queryCache'
import { type ExerciseDetail, exercisePath, type Metadata } from '@/shared/exercises/api'
import type { ExerciseSnapshot } from '@/shared/exercises/catalog'
import { getLocale } from '@/shared/i18n/i18n'
import type { Locale } from '@/shared/i18n/locale'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { Skeleton } from '@/shared/ui/Skeleton'
import styles from './Glossary.module.css'

const METADATA_PATH = '/api/v1/exercises/metadata'

function snapshotName(snapshot: ExerciseSnapshot, locale: Locale): string {
  if (snapshot.origin !== 'SYSTEM') return snapshot.name
  return (
    snapshot.translations?.[locale]?.name?.trim() ||
    snapshot.translations?.en?.name?.trim() ||
    snapshot.englishName?.trim() ||
    snapshot.name
  )
}

function snapshotText(
  snapshot: ExerciseSnapshot,
  field: 'instructions' | 'tips',
  locale: Locale,
): string {
  return (
    (snapshot.origin === 'SYSTEM'
      ? snapshot.translations?.[locale]?.[field]?.trim() ||
        snapshot.translations?.en?.[field]?.trim()
      : undefined) ||
    snapshot[field] ||
    ''
  )
}

function splitLines(text: string): string[] {
  return text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
}

function CompactMediaStage({
  media,
  exerciseName,
  frameAria,
}: {
  media: readonly { path: string; caption?: string }[]
  exerciseName: string
  frameAria: (index: number) => string
}) {
  const [current, setCurrent] = useState(0)
  const [pick, setPick] = useState(0)
  const [paused, setPaused] = useState(false)
  const [states, setStates] = useState<Partial<Record<string, 'loaded' | 'failed'>>>({})
  const count = media.length
  const shown = Math.min(current, Math.max(0, count - 1))

  useEffect(() => {
    if (count < 2 || paused) return
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)')
    const timer = window.setInterval(() => {
      if (!reduced.matches && !document.hidden) {
        setCurrent((value) => (value + 1) % count)
      }
    }, 2600)
    return () => window.clearInterval(timer)
  }, [count, pick, paused])

  if (count === 0) return null

  return (
    <div
      className={styles.previewMedia}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setPaused(true)
      }}
      onPointerLeave={() => setPaused(false)}
      onFocusCapture={() => setPaused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setPaused(false)
        }
      }}
    >
      <div className={styles.previewMediaStage}>
        {media.map((item, index) => {
          const state = states[item.path] ?? 'loading'
          return (
            <figure
              key={item.path}
              className={styles.previewMediaFrame}
              data-current={index === shown}
              data-state={state}
              aria-hidden={index !== shown}
            >
              {state === 'loading' && <Skeleton shape="rectangle" />}
              <img
                src={item.path}
                alt={item.caption || exerciseName}
                width={640}
                height={426}
                loading={index < 2 ? 'eager' : 'lazy'}
                decoding="async"
                onLoad={() => setStates((prev) => ({ ...prev, [item.path]: 'loaded' }))}
                onError={() => setStates((prev) => ({ ...prev, [item.path]: 'failed' }))}
              />
            </figure>
          )
        })}
      </div>
      {count > 1 && (
        <div className={styles.previewFrameTrack} role="group" aria-label={exerciseName}>
          {media.map((item, index) => (
            <button
              key={item.path}
              type="button"
              className={styles.previewFrameTab}
              data-current={index === shown}
              aria-pressed={index === shown}
              aria-label={frameAria(index + 1)}
              onClick={() => {
                setCurrent(index)
                setPick((value) => value + 1)
              }}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export function ExercisePreviewContent({
  exerciseId,
  snapshot,
  titleId,
  summaryId,
  onClose,
  onNavigateToDetail,
}: {
  exerciseId: string
  snapshot?: ExerciseSnapshot
  titleId: string
  summaryId: string
  onClose: () => void
  onNavigateToDetail: () => void
}) {
  const { t } = useTranslation('glossary')
  const locale = getLocale()
  const inRouter = useInRouterContext()

  const detailPath = exercisePath(exerciseId)
  const detailKey = `${locale}|${detailPath}`
  const metaKey = `${locale}|${METADATA_PATH}`

  const [detailState, setDetailState] = useState<{
    key: string
    data?: ExerciseDetail
    failed: boolean
  }>()
  const [metaState, setMetaState] = useState<{ key: string; data?: Metadata }>()

  useEffect(() => {
    const existing = readQuery<ExerciseDetail>(detailKey)
    if (existing?.fresh) return
    const controller = new AbortController()
    fetchQuery(detailKey, (signal) => requestJson<ExerciseDetail>(detailPath, { signal }), {
      staleMs: 30_000,
      maxAgeMs: 300_000,
      tags: ['exercises:detail'],
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) setDetailState({ key: detailKey, data, failed: false })
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDetailState((prev) => ({
            key: detailKey,
            data: prev?.key === detailKey ? prev.data : readQuery<ExerciseDetail>(detailKey)?.data,
            failed: true,
          }))
        }
      })
    return () => controller.abort()
  }, [detailKey, detailPath])

  useEffect(() => {
    const existing = readQuery<Metadata>(metaKey)
    if (existing?.fresh) return
    const controller = new AbortController()
    fetchQuery(metaKey, (signal) => requestJson<Metadata>(METADATA_PATH, { signal }), {
      staleMs: Infinity,
      maxAgeMs: Infinity,
      tags: ['exercises:metadata'],
      signal: controller.signal,
    })
      .then((data) => {
        if (!controller.signal.aborted) setMetaState({ key: metaKey, data })
      })
      .catch(() => {
        // Optional metadata labels fall back to raw codes.
      })
    return () => controller.abort()
  }, [metaKey])

  const detail =
    (detailState?.key === detailKey ? detailState.data : undefined) ??
    readQuery<ExerciseDetail>(detailKey)?.data
  const failed = detailState?.key === detailKey && detailState.failed && !detail
  const meta =
    (metaState?.key === metaKey ? metaState.data : undefined) ?? readQuery<Metadata>(metaKey)?.data

  const displayName = detail?.name ?? (snapshot ? snapshotName(snapshot, locale) : '')
  const englishName = detail?.englishName ?? snapshot?.englishName ?? ''
  const origin = detail?.origin ?? snapshot?.origin
  const category = detail?.category ?? snapshot?.category
  const recordType = detail?.recordType ?? snapshot?.recordType
  const primaryMuscles = detail?.primaryMuscles ?? snapshot?.primaryMuscles ?? []
  const secondaryMuscles = detail?.secondaryMuscles ?? snapshot?.secondaryMuscles ?? []
  const equipment = detail?.equipment ?? snapshot?.equipment ?? []
  const instructions = splitLines(
    detail?.instructions ?? (snapshot ? snapshotText(snapshot, 'instructions', locale) : ''),
  )
  const tips = splitLines(detail?.tips ?? (snapshot ? snapshotText(snapshot, 'tips', locale) : ''))
  const media =
    detail?.media && detail.media.length > 0
      ? detail.media
      : snapshot?.media && snapshot.media.length > 0
        ? snapshot.media
        : snapshot?.thumbnail
          ? [{ path: snapshot.thumbnail, caption: displayName }]
          : []

  const showEnglishSubtitle =
    Boolean(englishName.trim()) &&
    englishName.trim().toLowerCase() !== displayName.trim().toLowerCase()
  const originLabel =
    origin === 'SYSTEM'
      ? t(($) => $.exercise.originSystem)
      : origin === 'CUSTOM'
        ? t(($) => $.exercise.originCustom)
        : ''
  const subtitleParts = [showEnglishSubtitle ? englishName.trim() : '', originLabel].filter(Boolean)
  const categoryLabel = category ? (meta?.categories[category] ?? category) : undefined
  const equipmentText = equipment.map((item) => meta?.equipment[item] ?? item).join(' / ')
  const recordTypeLabel = recordType ? (meta?.recordTypes[recordType] ?? recordType) : undefined

  const isLoading = !detail && !snapshot && !failed

  return (
    <>
      <header className={styles.popoverHeader}>
        <div className={styles.popoverHeading}>
          {isLoading ? (
            <div className={styles.previewHeadSkeleton} aria-hidden="true">
              <Skeleton />
              <Skeleton />
            </div>
          ) : (
            <>
              <div className={styles.popoverTitleRow}>
                {categoryLabel && <span className={styles.exerciseCodeBadge}>{categoryLabel}</span>}
                <h2 id={titleId} className={styles.popoverTitle}>
                  {displayName || t(($) => $.exercise.dialogLabel)}
                </h2>
              </div>
              {subtitleParts.length > 0 && (
                <p className={styles.popoverSubtitle}>{subtitleParts.join(' · ')}</p>
              )}
            </>
          )}
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          shape="circle"
          motion="fade"
          className={styles.closeButton}
          aria-label={t(($) => $.exercise.close)}
          onClick={onClose}
        >
          <CloseIcon />
        </Button>
      </header>

      <div className={styles.divider} aria-hidden="true" />

      {isLoading ? (
        <div
          id={summaryId}
          className={styles.previewLoading}
          role="status"
          aria-label={t(($) => $.exercise.loading)}
        >
          <Skeleton shape="rectangle" />
          <Skeleton />
          <Skeleton />
        </div>
      ) : failed ? (
        <p id={summaryId} className={styles.previewError}>
          {t(($) => $.exercise.loadFailed)}
        </p>
      ) : (
        <div id={summaryId} className={styles.previewBody}>
          {media.length > 0 && (
            <CompactMediaStage
              key={exerciseId}
              media={media}
              exerciseName={displayName}
              frameAria={(index) => t(($) => $.exercise.frameAria, { index })}
            />
          )}

          {(primaryMuscles.length > 0 ||
            secondaryMuscles.length > 0 ||
            equipmentText ||
            recordTypeLabel) && (
            <div className={styles.previewFacts}>
              {primaryMuscles.length > 0 && (
                <div className={styles.previewMuscleRow}>
                  <span className={styles.sectionLabel}>{t(($) => $.exercise.primaryMuscles)}</span>
                  <div className={styles.previewChips}>
                    {primaryMuscles.map((code) => (
                      <span key={code} className={styles.previewChipPrimary}>
                        {meta?.muscles[code] ?? code}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {secondaryMuscles.length > 0 && (
                <div className={styles.previewMuscleRow}>
                  <span className={styles.sectionLabel}>
                    {t(($) => $.exercise.secondaryMuscles)}
                  </span>
                  <div className={styles.previewChips}>
                    {secondaryMuscles.map((code) => (
                      <span key={code} className={styles.previewChipSecondary}>
                        {meta?.muscles[code] ?? code}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {(equipmentText || recordTypeLabel) && (
                <dl className={styles.previewMetaGrid}>
                  {equipmentText && (
                    <div className={styles.previewMetaCell}>
                      <dt className={styles.sectionLabel}>{t(($) => $.exercise.equipment)}</dt>
                      <dd className={styles.previewMetaValue}>{equipmentText}</dd>
                    </div>
                  )}
                  {recordTypeLabel && (
                    <div className={styles.previewMetaCell}>
                      <dt className={styles.sectionLabel}>{t(($) => $.exercise.recordType)}</dt>
                      <dd className={styles.previewMetaValue}>{recordTypeLabel}</dd>
                    </div>
                  )}
                </dl>
              )}
            </div>
          )}

          {instructions.length > 0 && (
            <section className={styles.previewSection}>
              <h3 className={styles.sectionLabel}>{t(($) => $.exercise.instructions)}</h3>
              <ol className={styles.previewSteps}>
                {instructions.map((line, index) => (
                  <li key={index} className={styles.previewStep}>
                    <span className={styles.previewStepIndex} aria-hidden="true">
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span className={styles.previewStepText}>{line}</span>
                  </li>
                ))}
              </ol>
            </section>
          )}

          {tips.length > 0 && (
            <section className={styles.previewSection}>
              <h3 className={styles.sectionLabel}>{t(($) => $.exercise.tips)}</h3>
              <ul className={styles.previewTips}>
                {tips.map((line, index) => (
                  <li key={index} className={styles.previewTip}>
                    {line}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {inRouter && (
            <div className={styles.previewFooter}>
              <ButtonLink
                variant="secondary"
                size="sm"
                width="auto"
                className={styles.detailLink}
                to={'/exercises/' + encodeURIComponent(exerciseId)}
                onClick={(event) => {
                  if (
                    event.defaultPrevented ||
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  ) {
                    return
                  }
                  onNavigateToDetail()
                }}
              >
                {t(($) => $.exercise.openDetail)}
                <ArrowIcon direction="up-right" />
              </ButtonLink>
            </div>
          )}
        </div>
      )}
    </>
  )
}
