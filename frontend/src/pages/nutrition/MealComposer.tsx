import { useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { compressImage, type CompressedImage } from '@/shared/nutrition/imageCompress'
import styles from './NutritionPage.module.css'

export function MealComposer({
  aiEnabled,
  busy,
  hasTemplates,
  onParse,
  onManual,
  onOpenTemplates,
}: {
  aiEnabled: boolean
  busy: boolean
  hasTemplates: boolean
  onParse: (text: string, imageDataUrl?: string) => void
  onManual: () => void
  onOpenTemplates: () => void
}) {
  const { t } = useTranslation('nutrition')
  const [text, setText] = useState('')
  const [image, setImage] = useState<CompressedImage>()
  const [error, setError] = useState<string>()
  const fileInput = useRef<HTMLInputElement>(null)

  async function read(file: File | undefined) {
    if (!file) return
    try {
      const compressed = await compressImage(file)
      setImage(compressed)
      setError(undefined)
    } catch {
      setError(t(($) => $.composer.imageTooLarge))
    }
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
    onParse(text.trim(), image?.dataUrl)
  }

  function handleKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
      event.preventDefault()
      parse()
    }
  }

  return (
    <section className={styles.composer} aria-labelledby="nutrition-composer-title">
      <div className={styles.sectionHeading}>
        <div>
          <h2 id="nutrition-composer-title">{t(($) => $.composer.title)}</h2>
          <p className={styles.sectionNote}>{t(($) => $.composer.hint)}</p>
        </div>
        {aiEnabled && (
          <span className={styles.composerShortcut}>{t(($) => $.composer.shortcut)}</span>
        )}
      </div>

      <FloatingField label={t(($) => $.composer.title)}>
        <textarea
          value={text}
          maxLength={500}
          rows={2}
          placeholder={t(($) => $.composer.placeholder)}
          disabled={busy}
          aria-invalid={error ? true : undefined}
          onChange={(event) => {
            setText(event.target.value)
            if (error) setError(undefined)
          }}
          onPaste={paste}
          onKeyDown={handleKeyDown}
        />
      </FloatingField>

      {image && (
        <div className={styles.imagePreview}>
          <img src={image.dataUrl} alt={t(($) => $.composer.imageSelected)} />
          <span className={styles.imageCaption}>{t(($) => $.composer.imageSelected)}</span>
          <Button
            type="button"
            className={styles.iconButton}
            disabled={busy}
            aria-label={t(($) => $.composer.removeImage)}
            onClick={() => setImage(undefined)}
          >
            <CloseIcon />
          </Button>
        </div>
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
              className={styles.iconButton}
              disabled={busy}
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
            </Button>
          </Tooltip>
          {aiEnabled ? (
            <Button
              type="button"
              motion="drop"
              className={styles.raisedAction}
              disabled={busy}
              onClick={onManual}
            >
              <AddIcon />
              {t(($) => $.composer.manual)}
            </Button>
          ) : (
            <LoadingButton
              type="button"
              className={styles.raisedAction}
              busy={busy}
              busyLabel={t(($) => $.composer.parsing)}
              disabled={busy}
              onClick={parse}
            >
              {t(($) => $.composer.parse)}
            </LoadingButton>
          )}
          {hasTemplates && (
            <Button
              type="button"
              motion="rise"
              className={styles.raisedAction}
              disabled={busy}
              onClick={onOpenTemplates}
            >
              {t(($) => $.composer.templates)}
            </Button>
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
            disabled={busy}
            onClick={parse}
          >
            <ArrowButtonContent direction="right" label={t(($) => $.composer.parse)} />
          </LoadingButton>
        ) : (
          <Button type="button" motion="drop" disabled={busy} onClick={onManual}>
            <AddIcon />
            {t(($) => $.composer.manual)}
          </Button>
        )}
      </div>

      {!aiEnabled && <p className={styles.composerHint}>{t(($) => $.composer.aiUnavailable)}</p>}
    </section>
  )
}
