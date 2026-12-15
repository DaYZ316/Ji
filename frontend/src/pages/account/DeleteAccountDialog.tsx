import { type FormEvent, useCallback, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { ApiError, deleteAccount, describeError, exportAccountData } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import styles from './DeleteAccountDialog.module.css'

export type DeleteAccountDialogProps = {
  open: boolean
  username: string
  passwordEnabled: boolean
  onClose: () => void
  onDeleted: () => void
}

export function DeleteAccountDialog({
  open,
  username,
  passwordEnabled,
  onClose,
  onDeleted,
}: DeleteAccountDialogProps) {
  const { t } = useTranslation('account')
  const { t: feedbackText } = useTranslation('accountFeedback')
  const toast = useToast()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const [closing, setClosing] = useState(false)
  const [confirmUsername, setConfirmUsername] = useState('')
  const [password, setPassword] = useState('')
  const [exporting, setExporting] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [submitError, setSubmitError] = useState<ErrorDescription>()
  const fieldErrors = useFieldErrors(['confirmUsername', 'password'])
  useErrorNotification('delete-account', submitError)

  const busy = deleting || exporting

  const finishClose = useCallback(() => {
    setClosing(false)
    setConfirmUsername('')
    setPassword('')
    setSubmitError(undefined)
    fieldErrors.clear()
    onClose()
  }, [fieldErrors, onClose])

  const beginClose = useCallback(() => {
    if (deleting || closing) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      finishClose()
      return
    }
    setClosing(true)
  }, [closing, deleting, finishClose])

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

  if (typeof document === 'undefined' || !open) return null

  const usernameMatches = confirmUsername.trim().toLowerCase() === username.toLowerCase()
  const canSubmit = usernameMatches && (!passwordEnabled || password.length > 0) && !busy

  const scopeItems = t(($) => $.settings.deleteDialog.items, {
    returnObjects: true,
  }) as readonly string[]

  async function handleExport() {
    if (busy) return
    setExporting(true)
    setSubmitError(undefined)
    try {
      const filename = await exportAccountData()
      toast.show({
        id: 'account-exported',
        title: feedbackText(($) => $.accountExported, { filename }),
        tone: 'success',
      })
    } catch (error) {
      setSubmitError(describeError(error))
    } finally {
      setExporting(false)
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!canSubmit) return
    setSubmitError(undefined)
    fieldErrors.clear()
    setDeleting(true)
    try {
      await deleteAccount(confirmUsername.trim(), passwordEnabled ? password : undefined)
      onDeleted()
    } catch (error) {
      if (error instanceof ApiError && error.code === 'ACCOUNT_DELETE_CONFIRM_MISMATCH') {
        fieldErrors.set('confirmUsername', describeError(error))
      } else if (error instanceof ApiError && error.code === 'WRONG_PASSWORD') {
        fieldErrors.set('password', describeError(error))
      } else {
        setSubmitError(fieldErrors.accept(error))
      }
    } finally {
      setDeleting(false)
    }
  }

  return createPortal(
    <dialog
      ref={dialog}
      className={styles.dialog}
      data-closing={closing || undefined}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      onAnimationEnd={(event) => {
        if (event.target === dialog.current && closing) finishClose()
      }}
      onClick={(event) => {
        if (event.target === dialog.current) beginClose()
      }}
      onCancel={(event) => {
        event.preventDefault()
        beginClose()
      }}
    >
      <div className={styles.top}>
        <span className={styles.badge}>{t(($) => $.settings.deleteDialog.badge)}</span>
        <Button
          type="button"
          variant="ghost"
          shape="circle"
          size="sm"
          aria-label={t(($) => $.settings.deleteDialog.close)}
          disabled={deleting}
          onClick={beginClose}
        >
          <CloseIcon />
        </Button>
      </div>

      <h2 id={titleId} className={styles.title}>
        {t(($) => $.settings.deleteDialog.title)}
      </h2>
      <p id={descriptionId} className={styles.description}>
        {t(($) => $.settings.deleteDialog.description)}
      </p>

      <ul className={styles.scopeList}>
        {scopeItems.map((item, idx) => (
          <li key={idx}>{item}</li>
        ))}
      </ul>

      <div className={styles.exportBox}>
        <p>{t(($) => $.settings.deleteDialog.exportHint)}</p>
        <LoadingButton
          type="button"
          variant="secondary"
          size="sm"
          width="auto"
          busy={exporting}
          busyLabel={t(($) => $.settings.exporting)}
          disabled={busy}
          onClick={() => void handleExport()}
        >
          {t(($) => $.settings.exportAction)}
        </LoadingButton>
      </div>

      <form
        className={styles.form}
        onInvalidCapture={fieldErrors.onInvalid}
        onInputCapture={fieldErrors.onInput}
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className={styles.field}>
          <FloatingField label={t(($) => $.settings.deleteDialog.usernameLabel, { username })}>
            <input
              id="delete-confirm-username"
              type="text"
              {...fieldErrors.props('confirmUsername')}
              value={confirmUsername}
              onChange={(event) => {
                setConfirmUsername(event.target.value)
                fieldErrors.clear('confirmUsername')
              }}
              placeholder={t(($) => $.settings.deleteDialog.usernamePlaceholder, { username })}
              autoComplete="off"
              maxLength={32}
              required
              disabled={deleting}
            />
          </FloatingField>
          <FieldFeedback name="confirmUsername" error={fieldErrors.fields.confirmUsername} />
        </div>

        {passwordEnabled && (
          <div className={styles.field}>
            <FloatingField label={t(($) => $.settings.deleteDialog.passwordLabel)}>
              <input
                id="delete-confirm-password"
                type="password"
                {...fieldErrors.props('password')}
                value={password}
                onChange={(event) => {
                  setPassword(event.target.value)
                  fieldErrors.clear('password')
                }}
                placeholder={t(($) => $.settings.deleteDialog.passwordPlaceholder)}
                autoComplete="current-password"
                maxLength={128}
                required
                disabled={deleting}
              />
            </FloatingField>
            <FieldFeedback name="password" error={fieldErrors.fields.password} />
          </div>
        )}

        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            motion="rise"
            disabled={deleting}
            onClick={beginClose}
          >
            {t(($) => $.settings.deleteDialog.cancel)}
          </Button>
          <LoadingButton
            type="submit"
            variant="danger"
            width="auto"
            busy={deleting}
            busyLabel={t(($) => $.settings.deleteDialog.deleting)}
            disabled={!canSubmit}
          >
            {t(($) => $.settings.deleteDialog.confirm)}
          </LoadingButton>
        </div>
      </form>
    </dialog>,
    document.body,
  )
}
