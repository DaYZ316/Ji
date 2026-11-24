import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import type { MealType, Template } from '@/shared/nutrition/api'
import { compressImage, type CompressedImage } from '@/shared/nutrition/imageCompress'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { TextButton } from '@/shared/ui/TextButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { inferDefaultMealType } from './dateStrip'
import styles from './NutritionPage.module.css'

const MEAL_TYPES: MealType[] = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'POST_WORKOUT']

function reducedMotion() {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export function MealComposer({
  aiEnabled,
  busy,
  templates,
  loggingTemplateId,
  onParse,
  onCancelParse,
  onManual,
  onQuickLogTemplate,
  onOpenTemplates,
}: {
  aiEnabled: boolean
  busy: boolean
  templates: readonly Template[]
  loggingTemplateId: string | null
  onParse: (text: string, imageDataUrl?: string, mealTypeHint?: MealType) => void
  onCancelParse: () => void
  onManual: (mealTypeHint?: MealType) => void
  onQuickLogTemplate: (template: Template, mealType: MealType) => void
  onOpenTemplates: () => void
}) {
  const { t } = useTranslation('nutrition')
  const [text, setText] = useState('')
  const [mealHint, setMealHint] = useState<MealType | undefined>()
  const [image, setImage] = useState<CompressedImage>()
  const [imageOpen, setImageOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string>()
  const fileInput = useRef<HTMLInputElement>(null)
  const dragDepth = useRef(0)
  const imageClearTimer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(
    () => () => {
      if (imageClearTimer.current !== undefined) {
        clearTimeout(imageClearTimer.current)
      }
    },
    [],
  )

  function clearScheduledImageReset() {
    if (imageClearTimer.current !== undefined) {
      clearTimeout(imageClearTimer.current)
      imageClearTimer.current = undefined
    }
  }

  async function read(file: File | undefined) {
    if (!file) return
    try {
      const compressed = await compressImage(file)
      clearScheduledImageReset()
      setImage(compressed)
      setImageOpen(true)
      setError(undefined)
    } catch {
      setError(t(($) => $.composer.imageTooLarge))
    }
  }

  function removeImage() {
    clearScheduledImageReset()
    if (reducedMotion()) {
      setImageOpen(false)
      setImage(undefined)
      return
    }
    setImageOpen(false)
    imageClearTimer.current = setTimeout(() => {
      imageClearTimer.current = undefined
      setImage(undefined)
    }, 260)
  }

  function paste(event: ClipboardEvent<HTMLTextAreaElement>) {
    const file = Array.from(event.clipboardData.files).find((item) =>
      item.type.startsWith('image/'),
    )
    if (file) {
      event.preventDefault()
      void read(file)
    }
  }

  function hasFileTransfer(event: DragEvent<HTMLElement>) {
    return Array.from(event.dataTransfer.types).includes('Files')
  }

  function handleDragEnter(event: DragEvent<HTMLElement>) {
    if (busy || !hasFileTransfer(event)) return
    event.preventDefault()
    dragDepth.current += 1
    setDragging(true)
  }

  function handleDragOver(event: DragEvent<HTMLElement>) {
    if (busy || !hasFileTransfer(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  function handleDragLeave(event: DragEvent<HTMLElement>) {
    if (!hasFileTransfer(event)) return
    event.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLElement>) {
    dragDepth.current = 0
    setDragging(false)
    if (busy || !hasFileTransfer(event)) return
    event.preventDefault()
    const files = Array.from(event.dataTransfer.files)
    const file = files.find((item) => item.type.startsWith('image/')) ?? files[0]
    void read(file)
  }

  function parse() {
    if (text.length > 500) {
      setError(t(($) => $.composer.textTooLong))
      return
    }
    if (!text.trim() && !image) {
      setError(t(($) => $.composer.empty))
      return
    }
    setError(undefined)
    onParse(text.trim(), image?.dataUrl, mealHint)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      parse()
    }
  }

  const activeMealType = mealHint ?? inferDefaultMealType()
  const matchedTemplates = templates
    .filter((item) => item.defaultMealType === activeMealType)
    .sort((a, b) => b.useCount - a.useCount)
    .slice(0, 4)
  const actionDisabled = busy || loggingTemplateId !== null

  return (
    <section
      className={styles.composer}
      data-dragging={dragging || undefined}
      aria-labelledby="nutrition-composer-title"
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className={styles.sectionHeading}>
        <div className={styles.headingWithAccent}>
          <h2 id="nutrition-composer-title">{t(($) => $.composer.title)}</h2>
          <p className={styles.sectionNote}>{t(($) => $.composer.hint)}</p>
        </div>
        {aiEnabled && (
          <div className={styles.composerHeaderMeta}>
            <span className={styles.composerShortcut}>{t(($) => $.composer.shortcut)}</span>
            <TextButton
              size="sm"
              tone="muted"
              disabled={actionDisabled}
              onClick={() => onManual(mealHint)}
            >
              {t(($) => $.composer.manual)}
            </TextButton>
          </div>
        )}
      </div>

      <div className={styles.composerFieldWrap}>
        <FloatingField label={t(($) => $.composer.title)}>
          <textarea
            value={text}
            maxLength={500}
            rows={3}
            placeholder={t(($) => $.composer.placeholder)}
            disabled={actionDisabled}
            aria-invalid={error ? true : undefined}
            onChange={(event) => {
              setText(event.target.value)
              if (error) setError(undefined)
            }}
            onPaste={paste}
            onKeyDown={handleKeyDown}
          />
        </FloatingField>
        {dragging && (
          <div className={styles.dropOverlay} aria-hidden="true">
            <span>{t(($) => $.composer.dropPrompt)}</span>
          </div>
        )}
      </div>

      <div className={styles.composerMealHintRow}>
        <span className={styles.composerHintLabel}>{t(($) => $.composer.mealTypeOptional)}</span>
        <div
          className={styles.compactPillGroup}
          role="group"
          aria-label={t(($) => $.composer.mealTypeOptional)}
        >
          {MEAL_TYPES.map((type) => {
            const active = mealHint === type
            return (
              <button
                key={type}
                type="button"
                className={styles.compactPill}
                aria-pressed={active}
                disabled={actionDisabled}
                onClick={() => setMealHint(active ? undefined : type)}
              >
                {t(($) => $.mealTypes[type])}
              </button>
            )
          })}
        </div>
      </div>

      {templates.length > 0 && (
        <div className={styles.composerQuickTemplates}>
          <div className={styles.composerQuickHeader}>
            <span className={styles.composerHintLabel}>
              {t(($) => $.composer.quickTemplates, {
                meal: t(($) => $.mealTypes[activeMealType]),
              })}
            </span>
            <TextButton
              size="sm"
              tone="muted"
              disabled={actionDisabled}
              onClick={onOpenTemplates}
            >
              {t(($) => $.composer.viewAllTemplates)}
            </TextButton>
          </div>
          {matchedTemplates.length > 0 ? (
            <div className={styles.composerQuickList}>
              {matchedTemplates.map((template) => {
                const isLogging = loggingTemplateId === template.id
                return (
                  <LoadingButton
                    key={template.id}
                    type="button"
                    variant="secondary"
                    size="sm"
                    width="compact"
                    motion="rise"
                    className={styles.raisedAction}
                    busy={isLogging}
                    busyLabel={t(($) => $.templates.logging)}
                    disabled={actionDisabled}
                    onClick={() => onQuickLogTemplate(template, activeMealType)}
                  >
                    <AddIcon />
                    <span>{template.name}</span>
                    <span className={styles.quickTemplateKcal}>
                      {t(($) => $.composer.quickTemplateKcal, {
                        calories: Math.round(template.totals.caloriesKcal),
                      })}
                    </span>
                  </LoadingButton>
                )
              })}
            </div>
          ) : (
            <p className={styles.composerQuickEmpty}>
              {t(($) => $.composer.quickTemplatesEmpty, {
                meal: t(($) => $.mealTypes[activeMealType]),
              })}
            </p>
          )}
        </div>
      )}

      {image && (
        <div
          className={styles.collapsibleSlot}
          data-open={imageOpen ? 'true' : undefined}
          aria-hidden={!imageOpen || undefined}
          inert={!imageOpen || undefined}
        >
          <div className={styles.collapsibleInner}>
            <div className={styles.imagePreview}>
              <img src={image.dataUrl} alt={t(($) => $.composer.imageSelected)} />
              <span className={styles.imageCaption}>{t(($) => $.composer.imageSelected)}</span>
              <Button
                type="button"
                variant="secondary"
                shape="circle"
                disabled={busy}
                aria-label={t(($) => $.composer.removeImage)}
                onClick={removeImage}
              >
                <CloseIcon />
              </Button>
            </div>
          </div>
        </div>
      )}

      <div
        className={styles.collapsibleSlot}
        data-open={busy ? 'true' : undefined}
        aria-hidden={!busy || undefined}
        inert={!busy || undefined}
      >
        <div className={styles.collapsibleInner}>
          <div className={styles.parsingStatus}>
            <span className={styles.parsingTrack} aria-hidden="true" />
            <div className={styles.parsingBar}>
              <span className={styles.parsingCopy}>{t(($) => $.composer.parsing)}</span>
              <TextButton onClick={onCancelParse}>{t(($) => $.composer.cancelParse)}</TextButton>
            </div>
          </div>
        </div>
      </div>

      {text.length > 250 && (
        <p className={styles.charCounter}>
          {t(($) => $.composer.charCount, { count: text.length })}
        </p>
      )}

      {error && (
        <p className={styles.composerError} role="alert">
          {error}
        </p>
      )}

      <div className={styles.composerFooter}>
        <div className={styles.composerTools}>
          <Tooltip content={t(($) => $.composer.photo)}>
            <Button
              type="button"
              variant="secondary"
              width="compact"
              motion="rise"
              className={styles.raisedAction}
              disabled={actionDisabled}
              aria-label={t(($) => $.composer.photo)}
              onClick={() => fileInput.current?.click()}
            >
              <svg
                className={styles.photoIcon}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M4 8.5A2.5 2.5 0 0 1 6.5 6h2l1.2-1.8a1.5 1.5 0 0 1 1.25-.7h2.1a1.5 1.5 0 0 1 1.25.7L15.5 6h2A2.5 2.5 0 0 1 20 8.5v9A2.5 2.5 0 0 1 17.5 20h-11A2.5 2.5 0 0 1 4 17.5v-9Z" />
                <circle cx="12" cy="13" r="3.2" />
              </svg>
              <span>{t(($) => $.composer.photoShort)}</span>
            </Button>
          </Tooltip>
          {!aiEnabled && (
            <LoadingButton
              type="button"
              variant="secondary"
              motion="rise"
              className={styles.raisedAction}
              busy={busy}
              busyLabel={t(($) => $.composer.parsing)}
              disabled={actionDisabled}
              onClick={parse}
            >
              {t(($) => $.composer.parse)}
            </LoadingButton>
          )}
          <input
            ref={fileInput}
            className={styles.srOnly}
            type="file"
            accept="image/*"
            tabIndex={-1}
            onChange={(event) => {
              void read(event.target.files?.[0])
              event.target.value = ''
            }}
          />
        </div>

        {aiEnabled ? (
          <LoadingButton
            type="button"
            busy={busy}
            busyLabel={t(($) => $.composer.parsing)}
            disabled={actionDisabled}
            onClick={parse}
          >
            <ArrowButtonContent direction="right" label={t(($) => $.composer.parse)} />
          </LoadingButton>
        ) : (
          <Button
            type="button"
            motion="drop"
            disabled={actionDisabled}
            onClick={() => onManual(mealHint)}
          >
            <AddIcon />
            {t(($) => $.composer.manual)}
          </Button>
        )}
      </div>

      {!aiEnabled && <p className={styles.composerHint}>{t(($) => $.composer.aiUnavailable)}</p>}
    </section>
  )
}
