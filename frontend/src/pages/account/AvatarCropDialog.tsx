import { useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import {
  AVATAR_CROP_VIEWPORT,
  clampCropOffset,
  computeCoverScale,
  drawCropPreview,
  exportCroppedAvatar,
  MAX_AVATAR_ZOOM,
  MIN_AVATAR_ZOOM,
} from './avatarImage'
import styles from './AvatarCropDialog.module.css'

export interface AvatarCropDialogProps {
  open: boolean
  image: HTMLImageElement | null
  busy: boolean
  onReselect: () => void
  onCancel: () => void
  onConfirm: (blob: Blob) => Promise<void>
  onExportError?: () => void
}

const KEYBOARD_STEP = 10

function pointerDistance(points: Map<number, { x: number; y: number }>) {
  if (points.size < 2) return null
  const [first, second] = [...points.values()]
  return Math.hypot(second.x - first.x, second.y - first.y)
}

export function AvatarCropDialog({
  open,
  image,
  busy,
  onReselect,
  onCancel,
  onConfirm,
  onExportError,
}: AvatarCropDialogProps) {
  const { t } = useTranslation('account')
  const { t: commonText } = useTranslation('common')
  const dialog = useRef<HTMLDialogElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const titleId = useId()
  const hintId = useId()
  const [cropState, setCropState] = useState<{
    image: HTMLImageElement | null
    zoom: number
    offset: { x: number; y: number }
  }>({ image: null, zoom: MIN_AVATAR_ZOOM, offset: { x: 0, y: 0 } })
  const zoom = cropState.image === image ? cropState.zoom : MIN_AVATAR_ZOOM
  const offset = cropState.image === image ? cropState.offset : { x: 0, y: 0 }
  const [dragging, setDragging] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [themeTick, setThemeTick] = useState(0)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const pinchStart = useRef<{ distance: number; zoom: number } | null>(null)
  const pending = busy || exporting

  const clampOffset = useCallback(
    (nextX: number, nextY: number, nextZoom: number) => {
      if (!image) return { x: 0, y: 0 }
      const scale =
        computeCoverScale(image.naturalWidth, image.naturalHeight, AVATAR_CROP_VIEWPORT) * nextZoom
      return clampCropOffset(
        nextX,
        nextY,
        image.naturalWidth,
        image.naturalHeight,
        scale,
        AVATAR_CROP_VIEWPORT,
      )
    },
    [image],
  )

  const applyZoom = useCallback(
    (targetZoom: number) => {
      const clampedZoom = Math.max(MIN_AVATAR_ZOOM, Math.min(MAX_AVATAR_ZOOM, targetZoom))
      setCropState((previous) => {
        const previousZoom = previous.image === image ? previous.zoom : MIN_AVATAR_ZOOM
        const previousOffset = previous.image === image ? previous.offset : { x: 0, y: 0 }
        const ratio = previousZoom > 0 ? clampedZoom / previousZoom : 1
        return {
          image,
          zoom: clampedZoom,
          offset: clampOffset(previousOffset.x * ratio, previousOffset.y * ratio, clampedZoom),
        }
      })
    },
    [clampOffset, image],
  )

  const moveOffset = useCallback(
    (dx: number, dy: number) => {
      setCropState((previous) => {
        const currentZoom = previous.image === image ? previous.zoom : MIN_AVATAR_ZOOM
        const currentOffset = previous.image === image ? previous.offset : { x: 0, y: 0 }
        return {
          image,
          zoom: currentZoom,
          offset: clampOffset(currentOffset.x + dx, currentOffset.y + dy, currentZoom),
        }
      })
    },
    [clampOffset, image],
  )

  useEffect(() => {
    pointers.current.clear()
    pinchStart.current = null
  }, [image])

  useEffect(() => {
    const node = dialog.current
    if (!node || !open) return
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      node.close()
      document.documentElement.style.overflow = previousOverflow
      if (trigger?.isConnected) trigger.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return
    const observer = new MutationObserver(() => setThemeTick((count) => count + 1))
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    })
    return () => observer.disconnect()
  }, [])

  useEffect(() => {
    const target = canvas.current
    if (!target || !image) return
    const rootStyle = getComputedStyle(document.documentElement)
    const maskColor = rootStyle.getPropertyValue('--backdrop').trim() || 'rgb(15 17 21 / 42%)'
    const ringColor = rootStyle.getPropertyValue('--border-strong').trim() || 'currentColor'
    drawCropPreview(
      target,
      image,
      zoom,
      offset.x,
      offset.y,
      AVATAR_CROP_VIEWPORT,
      maskColor,
      ringColor,
    )
  }, [image, offset.x, offset.y, themeTick, zoom])

  async function confirmCrop() {
    if (!image || pending) return
    setExporting(true)
    let blob: Blob
    try {
      blob = await exportCroppedAvatar(image, zoom, offset.x, offset.y, AVATAR_CROP_VIEWPORT)
    } catch {
      setExporting(false)
      onExportError?.()
      return
    }
    try {
      await onConfirm(blob)
    } finally {
      setExporting(false)
    }
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      aria-labelledby={titleId}
      aria-describedby={hintId}
      onClick={(event) => {
        if (event.target === dialog.current && !pending) onCancel()
      }}
      onCancel={(event) => {
        event.preventDefault()
        if (!pending) onCancel()
      }}
    >
      <div className={styles.heading}>
        <div>
          <h2 id={titleId}>{t(($) => $.avatar.dialogTitle)}</h2>
          <p id={hintId}>{t(($) => $.avatar.dialogHint)}</p>
        </div>
        <Button
          type="button"
          variant="ghost"
          shape="circle"
          size="sm"
          disabled={pending}
          aria-label={commonText(($) => $.picker.cancel)}
          onClick={onCancel}
        >
          <CloseIcon />
        </Button>
      </div>
      <div className={styles.body}>
        <div
          className={styles.stage}
          tabIndex={0}
          role="application"
          aria-label={t(($) => $.avatar.dialogHint)}
          data-dragging={dragging}
          onPointerDown={(event) => {
            if (pending || !image) return
            event.currentTarget.setPointerCapture(event.pointerId)
            pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
            setDragging(true)
            const dist = pointerDistance(pointers.current)
            if (dist !== null) {
              pinchStart.current = { distance: dist, zoom }
            }
          }}
          onPointerMove={(event) => {
            if (pending || !image || !pointers.current.has(event.pointerId)) return
            const previous = pointers.current.get(event.pointerId)!
            const nextPoint = { x: event.clientX, y: event.clientY }
            pointers.current.set(event.pointerId, nextPoint)
            if (pointers.current.size >= 2) {
              const dist = pointerDistance(pointers.current)
              if (dist !== null && pinchStart.current && pinchStart.current.distance > 0) {
                applyZoom(pinchStart.current.zoom * (dist / pinchStart.current.distance))
              }
              return
            }
            const dx = nextPoint.x - previous.x
            const dy = nextPoint.y - previous.y
            moveOffset(dx, dy)
          }}
          onPointerUp={(event) => {
            pointers.current.delete(event.pointerId)
            if (pointers.current.size < 2) pinchStart.current = null
            if (pointers.current.size === 0) setDragging(false)
          }}
          onPointerCancel={(event) => {
            pointers.current.delete(event.pointerId)
            if (pointers.current.size < 2) pinchStart.current = null
            if (pointers.current.size === 0) setDragging(false)
          }}
          onWheel={(event) => {
            if (pending || !image) return
            event.preventDefault()
            const delta = event.deltaY < 0 ? 0.12 : -0.12
            applyZoom(zoom + delta)
          }}
          onKeyDown={(event) => {
            if (pending || !image) return
            if (event.key === 'ArrowLeft') {
              event.preventDefault()
              moveOffset(-KEYBOARD_STEP, 0)
            } else if (event.key === 'ArrowRight') {
              event.preventDefault()
              moveOffset(KEYBOARD_STEP, 0)
            } else if (event.key === 'ArrowUp') {
              event.preventDefault()
              moveOffset(0, -KEYBOARD_STEP)
            } else if (event.key === 'ArrowDown') {
              event.preventDefault()
              moveOffset(0, KEYBOARD_STEP)
            } else if (event.key === '+' || event.key === '=') {
              event.preventDefault()
              applyZoom(zoom + 0.15)
            } else if (event.key === '-') {
              event.preventDefault()
              applyZoom(zoom - 0.15)
            }
          }}
        >
          <canvas ref={canvas} className={styles.canvas} />
        </div>
        <div className={styles.zoomRow}>
          <button
            type="button"
            className={styles.zoomButton}
            disabled={pending || zoom <= MIN_AVATAR_ZOOM}
            aria-label={t(($) => $.avatar.zoomOut)}
            onClick={() => applyZoom(zoom - 0.2)}
          >
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path d="M3.5 8h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
            </svg>
          </button>
          <input
            type="range"
            className={styles.zoomSlider}
            min={MIN_AVATAR_ZOOM}
            max={MAX_AVATAR_ZOOM}
            step="0.01"
            value={zoom}
            disabled={pending}
            aria-label={t(($) => $.avatar.zoomLabel)}
            onChange={(event) => applyZoom(Number(event.currentTarget.value))}
          />
          <button
            type="button"
            className={styles.zoomButton}
            disabled={pending || zoom >= MAX_AVATAR_ZOOM}
            aria-label={t(($) => $.avatar.zoomIn)}
            onClick={() => applyZoom(zoom + 0.2)}
          >
            <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
              <path
                d="M8 3.5v9M3.5 8h9"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </div>
      <div className={styles.actions}>
        <Button
          type="button"
          variant="outline"
          size="sm"
          disabled={pending}
          data-touch-hover-immediate=""
          onClick={onReselect}
        >
          {t(($) => $.avatar.reselect)}
        </Button>
        <div className={styles.primaryActions}>
          <Button
            type="button"
            variant="secondary"
            motion="rise"
            disabled={pending}
            onClick={onCancel}
          >
            {commonText(($) => $.picker.cancel)}
          </Button>
          <LoadingButton
            type="button"
            variant="primary"
            busy={pending}
            busyLabel={t(($) => $.avatar.saving)}
            disabled={pending || !image}
            onClick={() => void confirmCrop()}
          >
            {t(($) => $.avatar.save)}
          </LoadingButton>
        </div>
      </div>
    </dialog>,
    document.body,
  )
}
