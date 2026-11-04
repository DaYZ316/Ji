import { useEffect, useLayoutEffect, useRef, type FocusEvent, type PointerEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { ExerciseRowMenu } from '@/shared/exercises/ExerciseRowMenu'
import type { ExerciseSummary, Metadata } from '@/shared/exercises/api'
import { Skeleton } from '@/shared/ui/Skeleton'
import { zoomBackToExercise, zoomIntoExercise } from './cardZoom'
import styles from './ExercisesPage.module.css'

const loopInterval = 900

export function ExerciseCard({
  item,
  meta,
  returnTo,
}: {
  item: ExerciseSummary
  meta?: Metadata
  returnTo: string
}) {
  const { t } = useTranslation('exercises')
  const { t: trainingText } = useTranslation('training')
  const navigate = useNavigate()
  const cardRef = useRef<HTMLLIElement>(null)
  const loop = useRef<number | undefined>(undefined)
  useEffect(() => () => window.clearInterval(loop.current), [])
  useLayoutEffect(() => {
    if (cardRef.current) zoomBackToExercise(cardRef.current, item.id)
  }, [item.id])
  const [start, end] = item.frames?.length ? item.frames : [item.thumbnail]
  const muscles = item.primaryMuscles.map((code) => meta?.muscles[code] || code)
  const equipment = item.equipment.map((code) => meta?.equipment[code] || code).join(' / ')
  const category = meta?.categories[item.category]
  const href =
    '/exercises/' + encodeURIComponent(item.id) + '?returnTo=' + encodeURIComponent(returnTo)

  // Hovering or keyboard focus keeps the card repeating its movement; leaving settles on the start pose.
  function startLoop(card: HTMLElement) {
    const image = card.querySelector<HTMLImageElement>('img[data-frame-image]')
    if (
      loop.current !== undefined ||
      !image?.complete ||
      !image.naturalWidth ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return
    delete card.dataset.rep
    card.dataset.frame = '1'
    loop.current = window.setInterval(() => {
      card.dataset.frame = card.dataset.frame === '1' ? '0' : '1'
    }, loopInterval)
  }
  function stopLoop(card: HTMLElement) {
    window.clearInterval(loop.current)
    loop.current = undefined
    card.dataset.frame = '0'
  }

  return (
    <li
      ref={cardRef}
      className={styles.card}
      data-rep-card={end ? true : undefined}
      onPointerEnter={(event: PointerEvent<HTMLLIElement>) => {
        if (event.pointerType !== 'touch') startLoop(event.currentTarget)
      }}
      onPointerLeave={(event) => {
        if (!event.currentTarget.contains(document.activeElement)) stopLoop(event.currentTarget)
      }}
      onFocus={(event: FocusEvent<HTMLLIElement>) => {
        if (event.target.matches(':focus-visible')) startLoop(event.currentTarget)
      }}
      onBlur={(event) => {
        const card = event.currentTarget
        if (!card.contains(event.relatedTarget) && !card.matches(':hover')) stopLoop(card)
      }}
    >
      <Link
        className={styles.cardLink}
        to={href}
        onClick={(event) => {
          if (
            event.defaultPrevented ||
            event.button !== 0 ||
            event.metaKey ||
            event.ctrlKey ||
            event.shiftKey ||
            event.altKey
          )
            return
          const stage = event.currentTarget.querySelector<HTMLElement>('[data-zoom-stage]')
          const image = cardRef.current?.dataset.frame === '1' ? end : start
          if (stage && zoomIntoExercise(stage, item.id, image, () => void navigate(href)))
            event.preventDefault()
        }}
      >
        <span className={styles.stage} data-zoom-stage="" data-empty={!start || undefined}>
          {start ? (
            <span className={styles.photo}>
              <img src={start} alt="" width={640} height={427} loading="lazy" decoding="async" />
              {end && (
                <img
                  className={styles.frameEnd}
                  data-frame-image
                  src={end}
                  alt=""
                  width={640}
                  height={427}
                  loading="lazy"
                  decoding="async"
                />
              )}
            </span>
          ) : (
            <span className={styles.poster} aria-hidden="true">
              {muscles[0] || category}
            </span>
          )}
          {category && <span className={styles.category}>{category}</span>}
          {end && (
            <span className={styles.frameRail} role="img" aria-label={t(($) => $.cardFrames)}>
              <span />
              <span />
            </span>
          )}
        </span>
        <span className={styles.cardBody}>
          <strong className={styles.cardName}>{item.name}</strong>
          <span className={styles.cardMeta}>
            <span className={styles.cardMuscle}>{muscles.join(' / ') || '—'}</span>
            <span className={styles.cardEquipment}>{equipment || '—'}</span>
          </span>
          {(item.provenance || item.origin === 'CUSTOM' || item.status === 'ARCHIVED') && (
            <span className={styles.badges}>
              {item.provenance && <small>{trainingText(($) => $.copied)}</small>}
              {item.status === 'ARCHIVED' ? (
                <small>{t(($) => $.archivedState)}</small>
              ) : (
                item.origin === 'CUSTOM' && <small>{t(($) => $.origins.CUSTOM)}</small>
              )}
            </span>
          )}
        </span>
      </Link>
      <div className={styles.cardActions}>
        {item.favorite && (
          <span className={styles.favoriteMark} role="img" aria-label={t(($) => $.favorited)}>
            <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M7 3.5h10v17l-5-3.8-5 3.8z" />
            </svg>
          </span>
        )}
        <ExerciseRowMenu item={item} returnTo={returnTo} className={styles.cardMenu} />
      </div>
    </li>
  )
}

export function ExerciseCardSkeleton() {
  return (
    <li className={styles.skeletonCard} aria-hidden="true">
      <span className={styles.skeletonStage}>
        <Skeleton shape="rectangle" />
      </span>
      <span className={styles.skeletonName}>
        <Skeleton />
      </span>
      <span className={styles.skeletonMeta}>
        <Skeleton />
      </span>
    </li>
  )
}
