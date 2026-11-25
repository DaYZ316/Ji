import {
  useEffect,
  useId,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
} from 'react'
import { useTranslation } from 'react-i18next'
import { useCircleHover } from '@/shared/layout/useCircleHover'
import type { MealType, Template } from '@/shared/nutrition/api'
import { compressImage, type CompressedImage } from '@/shared/nutrition/imageCompress'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { Button, ButtonLink } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { FloatingField } from '@/shared/ui/FloatingField'
import { ImageViewer } from '@/shared/ui/ImageViewer'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Switch } from '@/shared/ui/Switch'
import { TextButton } from '@/shared/ui/TextButton'
import { inferDefaultMealType } from './dateStrip'
import styles from './NutritionPage.module.css'

const MEAL_TYPES: MealType[] = ['BREAKFAST', 'LUNCH', 'DINNER', 'SNACK', 'POST_WORKOUT']

function reducedMotion() {
  return (
    typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function isEditableTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  return target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement
}

function CameraIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className ? `${styles.cameraIcon} ${className}` : styles.cameraIcon}
      viewBox="0 0 32 32"
      fill="currentColor"
      aria-hidden="true"
    >
      <g className={styles.cameraRig}>
        <path
          className={styles.cameraShutter}
          d="M6.2 9.1c0-1.05.75-1.9 1.7-1.9s1.7.85 1.7 1.9v1.1H6.2V9.1Z"
        />
        <path
          fillRule="evenodd"
          d="M2.6 13.6C2.6 11.4 4.3 9.8 6.5 9.8H9.4C10.6 9.8 11.2 9.1 11.8 7.8C12.4 6.6 13.1 6.1 14.3 6C15.4 5.9 16.6 5.9 17.7 6C18.9 6.1 19.6 6.6 20.2 7.8C20.8 9.1 21.4 9.8 22.6 9.8H25.5C27.7 9.8 29.4 11.4 29.4 13.6V23C29.4 25.2 27.7 26.8 25.5 26.8H6.5C4.3 26.8 2.6 25.2 2.6 23ZM16 12.9a5.4 5.4 0 1 0 0 10.8 5.4 5.4 0 1 0 0-10.8Z"
        />
        <g className={styles.cameraLensWrap}>
          <path
            className={styles.cameraLens}
            d="M19.1 18.3a3.1 3.1 0 1 1-6.2 0 3.1 3.1 0 0 1 6.2 0Z"
          />
        </g>
      </g>
      <path
        className={styles.cameraSpark}
        d="M26.2 1.3c.32 2.25 1.25 3.18 3.5 3.5-2.25.32-3.18 1.25-3.5 3.5-.32-2.25-1.25-3.18-3.5-3.5 2.25-.32 3.18-1.25 3.5-3.5Z"
      />
    </svg>
  )
}

export function MealComposer({
  aiEnabled,
  freeTrialRemaining,
  freeTrialLimit,
  busy,
  parseStage,
  autoLog,
  onAutoLogChange,
  date,
  today,
  templates,
  loggingTemplateId,
  onParse,
  onCancelParse,
  onManual,
  onQuickLogTemplate,
  onOpenTemplates,
}: {
  aiEnabled: boolean
  freeTrialRemaining?: number
  freeTrialLimit?: number
  busy: boolean
  parseStage: 'idle' | 'parsing' | 'saving'
  autoLog: boolean
  onAutoLogChange: (next: boolean) => void
  date: string
  today: string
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
  const [photoNote, setPhotoNote] = useState('')
  const [textModeOpen, setTextModeOpen] = useState(false)
  const [tipsOpen, setTipsOpen] = useState(false)
  const [mealHint, setMealHint] = useState<MealType | undefined>()
  const [image, setImage] = useState<CompressedImage>()
  const [imageOpen, setImageOpen] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState<string>()
  const cameraBadgeHover = useCircleHover(dragging)
  const composerRef = useRef<HTMLElement>(null)
  const captureInput = useRef<HTMLInputElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const textAreaRef = useRef<HTMLTextAreaElement>(null)
  const imageViewerRef = useRef<HTMLDialogElement>(null)
  const dragDepth = useRef(0)
  const imageClearTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const autoLogSwitchId = useId()
  const autoLogDescId = useId()

  useEffect(
    () => () => {
      if (imageClearTimer.current !== undefined) {
        clearTimeout(imageClearTimer.current)
      }
    },
    [],
  )

  useEffect(() => {
    if (!aiEnabled) return
    const handleWindowPaste = (event: globalThis.ClipboardEvent) => {
      if (busy || loggingTemplateId !== null || event.defaultPrevented) return
      const target = event.target
      const insideComposer = target instanceof Node && composerRef.current?.contains(target)
      if (!insideComposer && isEditableTarget(target)) return
      const file = Array.from(event.clipboardData?.files ?? []).find((item) =>
        item.type.startsWith('image/'),
      )
      if (!file) return
      event.preventDefault()
      void readImage(file)
    }
    window.addEventListener('paste', handleWindowPaste)
    return () => window.removeEventListener('paste', handleWindowPaste)
  })

  function clearScheduledImageReset() {
    if (imageClearTimer.current !== undefined) {
      clearTimeout(imageClearTimer.current)
      imageClearTimer.current = undefined
    }
  }

  async function readImage(file: File | undefined) {
    if (!file) return
    try {
      const compressed = await compressImage(file)
      clearScheduledImageReset()
      setImage(compressed)
      setImageOpen(true)
      setTextModeOpen(false)
      setError(undefined)
    } catch {
      setError(t(($) => $.composer.imageTooLarge))
    }
  }

  function removeImage() {
    clearScheduledImageReset()
    setPhotoNote('')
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

  function handlePaste(event: ClipboardEvent<HTMLElement>) {
    if (!aiEnabled || busy || loggingTemplateId !== null) return
    const file = Array.from(event.clipboardData.files).find((item) =>
      item.type.startsWith('image/'),
    )
    if (file) {
      event.preventDefault()
      void readImage(file)
    }
  }

  function hasFileTransfer(event: DragEvent<HTMLElement>) {
    return aiEnabled && Array.from(event.dataTransfer.types).includes('Files')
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
    void readImage(file)
  }

  function parsePhoto() {
    if (!image) {
      setError(t(($) => $.composer.empty))
      return
    }
    if (photoNote.length > 200) {
      setError(t(($) => $.composer.textTooLong))
      return
    }
    setError(undefined)
    onParse(photoNote.trim(), image.dataUrl, mealHint)
  }

  function parseText() {
    if (text.length > 500) {
      setError(t(($) => $.composer.textTooLong))
      return
    }
    if (!text.trim()) {
      setError(t(($) => $.composer.emptyText))
      return
    }
    setError(undefined)
    onParse(text.trim(), undefined, mealHint)
  }

  function handleTextKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      parseText()
    }
  }

  function toggleTextMode() {
    const next = !textModeOpen
    setTextModeOpen(next)
    setError(undefined)
    if (next) {
      requestAnimationFrame(() => textAreaRef.current?.focus())
    }
  }

  const activeMealType = mealHint ?? inferDefaultMealType()
  const matchedTemplates = templates
    .filter((item) => item.defaultMealType === activeMealType)
    .sort((a, b) => b.useCount - a.useCount)
    .slice(0, 4)
  const actionDisabled = busy || loggingTemplateId !== null
  const primaryActionLabel = autoLog
    ? t(($) => $.composer.parsePhotoDirect)
    : t(($) => $.composer.parsePhotoReview)
  const textActionLabel = autoLog
    ? t(($) => $.composer.parseTextDirect)
    : t(($) => $.composer.parseTextReview)
  const photoTipItems = [
    { short: t(($) => $.composer.tipLightingShort), full: t(($) => $.composer.tipLighting) },
    { short: t(($) => $.composer.tipAngleShort), full: t(($) => $.composer.tipAngle) },
    { short: t(($) => $.composer.tipScaleShort), full: t(($) => $.composer.tipScale) },
    { short: t(($) => $.composer.tipScreenshotShort), full: t(($) => $.composer.tipScreenshot) },
  ]

  return (
    <section
      ref={composerRef}
      className={styles.composer}
      data-dragging={dragging || undefined}
      aria-labelledby="nutrition-composer-title"
      onPaste={handlePaste}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <div className={styles.sectionHeading}>
        <div className={styles.headingWithAccent}>
          <h2 id="nutrition-composer-title">{t(($) => $.composer.title)}</h2>
          {aiEnabled &&
            freeTrialLimit !== undefined &&
            freeTrialLimit > 0 &&
            freeTrialRemaining !== undefined && (
              <span className={styles.freeTrialBadge}>
                {t(($) => $.composer.freeTrialBadge, {
                  remaining: freeTrialRemaining,
                  limit: freeTrialLimit,
                })}
              </span>
            )}
        </div>
        {aiEnabled && (
          <TextButton
            size="sm"
            tone="muted"
            disabled={actionDisabled}
            onClick={() => onManual(mealHint)}
          >
            {t(($) => $.composer.manual)}
          </TextButton>
        )}
      </div>

      {aiEnabled ? (
        <>
          <div
            className={styles.photoStage}
            data-has-image={imageOpen || undefined}
            data-dragging={dragging || undefined}
          >
            {!image ? (
              <div className={styles.photoStageEmpty}>
                <div className={styles.viewfinderFrame}>
                  <button
                    {...cameraBadgeHover}
                    type="button"
                    className={styles.photoStageBadgeButton}
                    disabled={actionDisabled}
                    aria-label={t(($) => $.composer.photo)}
                    onClick={() => {
                      if (window.matchMedia('(pointer: coarse)').matches) {
                        captureInput.current?.click()
                      } else {
                        fileInput.current?.click()
                      }
                    }}
                  >
                    <CameraIcon />
                  </button>
                  <div className={styles.photoStageCopy}>
                    <p className={styles.photoStageTitle}>{t(($) => $.composer.photoStageTitle)}</p>
                    <p className={styles.photoStageSubtitle}>
                      {t(($) => $.composer.photoStageSubtitle)}
                    </p>
                  </div>

                  <div className={styles.photoStageActions}>
                    <Button
                      type="button"
                      variant="primary"
                      width="auto"
                      className={`${styles.desktopOnlyAction} ${styles.photoActionButton}`}
                      disabled={actionDisabled}
                      onClick={() => fileInput.current?.click()}
                    >
                      <CameraIcon className={styles.photoIcon} />
                      <span>{t(($) => $.composer.photo)}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      width="auto"
                      className={`${styles.touchOnlyAction} ${styles.photoActionButton}`}
                      disabled={actionDisabled}
                      onClick={() => captureInput.current?.click()}
                    >
                      <CameraIcon className={styles.photoIcon} />
                      <span>{t(($) => $.composer.takePhoto)}</span>
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      width="compact"
                      motion="rise"
                      className={`${styles.raisedAction} ${styles.touchOnlyAction}`}
                      disabled={actionDisabled}
                      onClick={() => fileInput.current?.click()}
                    >
                      {t(($) => $.composer.chooseFromAlbum)}
                    </Button>
                  </div>
                </div>

                <div className={styles.photoTipsStrip}>
                  <div className={styles.photoTipsBar}>
                    <div className={styles.photoTipsBrief}>
                      {photoTipItems.map((item) => (
                        <span key={item.short} className={styles.photoTipChip}>
                          {item.short}
                        </span>
                      ))}
                    </div>
                    <TextButton
                      size="sm"
                      tone="muted"
                      aria-expanded={tipsOpen}
                      onClick={() => setTipsOpen((open) => !open)}
                    >
                      {tipsOpen
                        ? t(($) => $.composer.photoTipsCollapse)
                        : t(($) => $.composer.photoTipsExpand)}
                    </TextButton>
                  </div>

                  <div
                    className={styles.collapsibleSlot}
                    data-open={tipsOpen ? 'true' : undefined}
                    aria-hidden={!tipsOpen || undefined}
                    inert={!tipsOpen || undefined}
                  >
                    <div className={styles.collapsibleInner}>
                      <div className={styles.photoTipsDetail}>
                        <ul className={styles.photoTipsList}>
                          {photoTipItems.map((item) => (
                            <li key={item.full}>{item.full}</li>
                          ))}
                        </ul>
                        <span className={styles.photoPrivacyNote}>
                          {t(($) => $.composer.photoPrivacy)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div
                className={styles.collapsibleSlot}
                data-open={imageOpen ? 'true' : undefined}
                aria-hidden={!imageOpen || undefined}
                inert={!imageOpen || undefined}
              >
                <div className={styles.collapsibleInner}>
                  <div className={styles.photoReadyBody}>
                    <div className={styles.photoPreviewFrame}>
                      <button
                        type="button"
                        className={styles.photoPreviewTrigger}
                        aria-label={t(($) => $.composer.zoomImage)}
                        onClick={() => imageViewerRef.current?.showModal()}
                      >
                        <img src={image.dataUrl} alt={t(($) => $.composer.imageSelected)} />
                      </button>
                      <div className={styles.photoFrameControls}>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          width="compact"
                          motion="rise"
                          className={styles.photoFramePill}
                          disabled={actionDisabled}
                          onClick={() => fileInput.current?.click()}
                        >
                          {t(($) => $.composer.replacePhoto)}
                        </Button>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          shape="circle"
                          className={styles.photoFramePill}
                          disabled={actionDisabled}
                          aria-label={t(($) => $.composer.removeImage)}
                          onClick={removeImage}
                        >
                          <CloseIcon />
                        </Button>
                      </div>
                    </div>

                    <p className={styles.photoReadyPrivacy}>{t(($) => $.composer.imageSelected)}</p>

                    <FloatingField label={t(($) => $.composer.photoNoteLabel)}>
                      <input
                        value={photoNote}
                        maxLength={200}
                        disabled={actionDisabled}
                        placeholder={t(($) => $.composer.photoNotePlaceholder)}
                        onChange={(event) => {
                          setPhotoNote(event.target.value)
                          if (error) setError(undefined)
                        }}
                      />
                    </FloatingField>

                    <LoadingButton
                      type="button"
                      width="full"
                      busy={busy}
                      busyLabel={
                        parseStage === 'saving'
                          ? t(($) => $.composer.savingDirect)
                          : t(($) => $.composer.parsing)
                      }
                      disabled={actionDisabled}
                      onClick={parsePhoto}
                    >
                      <ArrowButtonContent direction="right" label={primaryActionLabel} />
                    </LoadingButton>
                  </div>
                </div>
              </div>
            )}

            {dragging && (
              <div className={styles.dropOverlay} aria-hidden="true">
                <span>{t(($) => $.composer.dropPrompt)}</span>
              </div>
            )}

            <input
              ref={captureInput}
              className={styles.srOnly}
              type="file"
              accept="image/*"
              capture="environment"
              tabIndex={-1}
              onChange={(event) => {
                void readImage(event.target.files?.[0])
                event.target.value = ''
              }}
            />
            <input
              ref={fileInput}
              className={styles.srOnly}
              type="file"
              accept="image/*"
              tabIndex={-1}
              onChange={(event) => {
                void readImage(event.target.files?.[0])
                event.target.value = ''
              }}
            />
            {image && (
              <ImageViewer
                ref={imageViewerRef}
                src={image.dataUrl}
                alt={t(($) => $.composer.imageSelected)}
                closeLabel={t(($) => $.composer.closeZoom)}
                contained
              />
            )}
          </div>

          <div className={styles.composerControlsBar}>
            <div className={styles.composerModeSwitch}>
              <Switch
                id={autoLogSwitchId}
                aria-describedby={autoLogDescId}
                checked={autoLog}
                disabled={actionDisabled}
                onCheckedChange={onAutoLogChange}
              />
              <div className={styles.composerModeCopy}>
                <label htmlFor={autoLogSwitchId}>{t(($) => $.composer.autoLogLabel)}</label>
                <p id={autoLogDescId} className={styles.composerModeHint}>
                  {autoLog
                    ? date !== today
                      ? t(($) => $.composer.autoLogOnDateHint, { date })
                      : t(($) => $.composer.autoLogOnHint)
                    : t(($) => $.composer.autoLogOffHint)}
                </p>
              </div>
            </div>

            {!image && (
              <Button
                type="button"
                variant={textModeOpen ? 'accent' : 'secondary'}
                size="sm"
                width="compact"
                motion="rise"
                className={`${styles.raisedAction} ${styles.textFallbackButton}`}
                aria-expanded={textModeOpen}
                disabled={actionDisabled}
                onClick={toggleTextMode}
              >
                <svg
                  className={`${styles.photoIcon} ${styles.textFallbackIcon}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path className={styles.textLineTop} d="M4 7h16" pathLength={100} />
                  <path className={styles.textLineMid} d="M4 12h16" pathLength={100} />
                  <path className={styles.textLineBottom} d="M4 17h16" pathLength={100} />
                  <path className={styles.textCursor} d="M17.2 14.4v5.2" />
                </svg>
                <span>
                  {textModeOpen
                    ? t(($) => $.composer.hideTextFallback)
                    : t(($) => $.composer.useTextFallback)}
                </span>
              </Button>
            )}
          </div>

          {!image && (
            <div
              className={styles.collapsibleSlot}
              data-open={textModeOpen ? 'true' : undefined}
              aria-hidden={!textModeOpen || undefined}
              inert={!textModeOpen || undefined}
            >
              <div className={styles.collapsibleInner}>
                <div className={styles.textFallbackPanel}>
                  <FloatingField label={t(($) => $.composer.textLabel)}>
                    <textarea
                      ref={textAreaRef}
                      value={text}
                      maxLength={500}
                      rows={3}
                      placeholder={t(($) => $.composer.placeholder)}
                      disabled={actionDisabled || !textModeOpen}
                      aria-invalid={error ? true : undefined}
                      onChange={(event) => {
                        setText(event.target.value)
                        if (error) setError(undefined)
                      }}
                      onKeyDown={handleTextKeyDown}
                    />
                  </FloatingField>

                  {text.length > 250 && (
                    <p className={styles.charCounter}>
                      {t(($) => $.composer.charCount, { count: text.length })}
                    </p>
                  )}

                  <div className={styles.textFallbackFooter}>
                    <span className={styles.composerShortcut}>{t(($) => $.composer.shortcut)}</span>
                    <LoadingButton
                      type="button"
                      width="auto"
                      busy={busy}
                      busyLabel={
                        parseStage === 'saving'
                          ? t(($) => $.composer.savingDirect)
                          : t(($) => $.composer.parsing)
                      }
                      disabled={actionDisabled || !textModeOpen}
                      onClick={parseText}
                    >
                      <ArrowButtonContent direction="right" label={textActionLabel} />
                    </LoadingButton>
                  </div>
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
                  <span className={styles.parsingCopy}>
                    {parseStage === 'saving'
                      ? t(($) => $.composer.savingDirect)
                      : t(($) => $.composer.parsing)}
                  </span>
                  {parseStage === 'parsing' && (
                    <TextButton onClick={onCancelParse}>
                      {t(($) => $.composer.cancelParse)}
                    </TextButton>
                  )}
                </div>
              </div>
            </div>
          </div>

          {error && (
            <p className={styles.composerError} role="alert">
              {error}
            </p>
          )}
        </>
      ) : (
        <div className={styles.freeStage}>
          <div className={styles.freeStageCopy}>
            <p className={styles.photoStageTitle}>{t(($) => $.composer.freeStageTitle)}</p>
            <p className={styles.photoStageSubtitle}>{t(($) => $.composer.freeManualHint)}</p>
          </div>
          <Button
            type="button"
            variant="primary"
            width="auto"
            motion="drop"
            disabled={actionDisabled}
            onClick={() => onManual(mealHint)}
          >
            <AddIcon />
            {t(($) => $.composer.manual)}
          </Button>
        </div>
      )}

      <div className={styles.composerQuickZone}>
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
                      <span className={styles.quickTemplateName}>{template.name}</span>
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
      </div>

      {!aiEnabled && (
        <div className={styles.memberBanner}>
          <div className={styles.memberBannerLead}>
            <span className={styles.memberBannerIcon} aria-hidden="true">
              <CameraIcon />
            </span>
            <div className={styles.memberBannerCopy}>
              <span className={styles.memberBannerTitle}>{t(($) => $.composer.memberTitle)}</span>
              <p className={styles.memberBannerText}>{t(($) => $.composer.aiUnavailable)}</p>
            </div>
          </div>
          <ButtonLink
            variant="secondary"
            size="sm"
            width="compact"
            motion="rise"
            className={styles.raisedAction}
            to="/membership"
          >
            {t(($) => $.composer.viewMembership)}
          </ButtonLink>
        </div>
      )}
    </section>
  )
}
