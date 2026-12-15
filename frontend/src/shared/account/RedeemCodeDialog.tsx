import { type FormEvent, useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useTranslation } from 'react-i18next'
import { type PointRedemptionResult, redeemPointCode } from '@/shared/account/aiPlan'
import { type Membership, redeemMembershipCode, type Tier } from '@/shared/api/account'
import { ApiError, describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import styles from './RedeemCodeDialog.module.css'

export type RedeemCodeMode = 'membership' | 'points'

export type RedeemCodeDialogProps = {
  open: boolean
  initialMode?: RedeemCodeMode
  allowModeSwitch?: boolean
  suggestedTier?: Tier
  suggestedPackPoints?: number
  initialConfirmSwitch?: boolean
  onClose: () => void
  onRedeemed?: (membership: Membership) => void
  onPointsRedeemed?: (result: PointRedemptionResult) => void
}

function formatCodeInput(raw: string): string {
  const cleaned = raw
    .replace(/[^a-zA-Z0-9]/g, '')
    .toUpperCase()
    .slice(0, 16)
  const parts: string[] = []
  for (let i = 0; i < cleaned.length; i += 4) {
    parts.push(cleaned.slice(i, i + 4))
  }
  return parts.join('-')
}

export function RedeemCodeDialog({
  open,
  initialMode = 'membership',
  allowModeSwitch = true,
  suggestedTier,
  suggestedPackPoints,
  initialConfirmSwitch = false,
  onClose,
  onRedeemed,
  onPointsRedeemed,
}: RedeemCodeDialogProps) {
  const { t } = useTranslation('account')
  const locale = getLocale()
  const dialog = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const descriptionId = useId()
  const [closing, setClosing] = useState(false)
  const [mode, setMode] = useState<RedeemCodeMode>(initialMode)
  const [code, setCode] = useState('')
  const [needsSwitchConfirm, setNeedsSwitchConfirm] = useState(false)
  const [switchConfirmed, setSwitchConfirmed] = useState(initialConfirmSwitch)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<ErrorDescription>()
  const fieldErrors = useFieldErrors(['code'])
  useErrorNotification('redeem-membership', submitError)

  function finishClose() {
    setClosing(false)
    setCode('')
    setNeedsSwitchConfirm(false)
    setSwitchConfirmed(false)
    setSubmitError(undefined)
    fieldErrors.clear()
    onClose()
  }

  function beginClose() {
    if (submitting || closing) return
    const reduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      finishClose()
      return
    }
    setClosing(true)
  }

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

  const badgeLabel =
    mode === 'points'
      ? suggestedPackPoints
        ? t(($) => $.membership.redeemDialog.pointsPackBadge, {
            points: formatNumber(suggestedPackPoints, locale),
          })
        : t(($) => $.membership.redeemDialog.pointsBadge)
      : suggestedTier === 'MEMBER'
        ? 'Go'
        : suggestedTier === 'PREMIUM'
          ? 'Plus'
          : suggestedTier === 'DIRECT'
            ? 'Direct'
            : t(($) => $.membership.redeemDialog.badge)

  function handleModeChange(nextMode: string) {
    if (submitting) return
    setMode(nextMode as RedeemCodeMode)
    setNeedsSwitchConfirm(false)
    setSubmitError(undefined)
    fieldErrors.clear()
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting) return
    setSubmitError(undefined)
    fieldErrors.clear()
    setSubmitting(true)
    try {
      if (mode === 'points') {
        const result = await redeemPointCode(code.trim())
        onPointsRedeemed?.(result)
      } else {
        const membership = await redeemMembershipCode(code.trim(), switchConfirmed)
        onRedeemed?.(membership)
      }
    } catch (error) {
      if (
        mode === 'membership' &&
        error instanceof ApiError &&
        error.code === 'REDEMPTION_SWITCH_CONFIRM_REQUIRED'
      ) {
        setNeedsSwitchConfirm(true)
        setSwitchConfirmed(false)
      } else if (error instanceof ApiError && error.code === 'REDEMPTION_CODE_INVALID') {
        fieldErrors.set('code', describeError(error))
      } else {
        setSubmitError(fieldErrors.accept(error))
      }
    } finally {
      setSubmitting(false)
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
        <span className={styles.badge}>{badgeLabel}</span>
        <Button
          type="button"
          variant="ghost"
          shape="circle"
          size="sm"
          aria-label={t(($) => $.membership.redeemDialog.close)}
          disabled={submitting}
          onClick={beginClose}
        >
          <CloseIcon />
        </Button>
      </div>

      <h2 id={titleId} className={styles.title}>
        {mode === 'points'
          ? t(($) => $.membership.redeemDialog.pointsTitle)
          : t(($) => $.membership.redeemDialog.title)}
      </h2>
      <p id={descriptionId} className={styles.description}>
        {mode === 'points'
          ? t(($) => $.membership.redeemDialog.pointsDescription)
          : t(($) => $.membership.redeemDialog.description)}
      </p>

      {allowModeSwitch && (
        <div className={styles.modeSwitch}>
          <SegmentedControl
            label={t(($) => $.membership.redeemDialog.modeLabel)}
            value={mode}
            options={[
              { value: 'membership', label: t(($) => $.membership.redeemDialog.modeMembership) },
              { value: 'points', label: t(($) => $.membership.redeemDialog.modePoints) },
            ]}
            onChange={handleModeChange}
            variant="option"
          />
        </div>
      )}

      <form
        className={styles.form}
        onInvalidCapture={fieldErrors.onInvalid}
        onInputCapture={fieldErrors.onInput}
        onSubmit={(event) => void handleSubmit(event)}
      >
        <div className={styles.field}>
          <FloatingField
            label={
              mode === 'points'
                ? t(($) => $.membership.redeemDialog.pointsCodeLabel)
                : t(($) => $.membership.redeemDialog.codeLabel)
            }
          >
            <input
              id="membership-redeem-code"
              type="text"
              {...fieldErrors.props('code')}
              value={code}
              onChange={(event) => {
                setCode(formatCodeInput(event.target.value))
                fieldErrors.clear('code')
                setNeedsSwitchConfirm(false)
              }}
              placeholder={t(($) => $.membership.redeemDialog.codePlaceholder)}
              autoComplete="off"
              maxLength={24}
              required
              disabled={submitting}
            />
          </FloatingField>
          <FieldFeedback name="code" error={fieldErrors.fields.code} />
        </div>

        {mode === 'membership' && needsSwitchConfirm && (
          <div className={styles.switchBox}>
            <p>{t(($) => $.membership.redeemDialog.switchWarning)}</p>
            <label className={styles.switchCheck}>
              <input
                type="checkbox"
                checked={switchConfirmed}
                onChange={(event) => setSwitchConfirmed(event.target.checked)}
                disabled={submitting}
              />
              <span>{t(($) => $.membership.redeemDialog.switchConfirmLabel)}</span>
            </label>
          </div>
        )}

        <div className={styles.actions}>
          <Button
            type="button"
            variant="secondary"
            motion="rise"
            disabled={submitting}
            onClick={beginClose}
          >
            {t(($) => $.membership.redeemDialog.cancel)}
          </Button>
          <LoadingButton
            type="submit"
            variant="primary"
            width="auto"
            busy={submitting}
            busyLabel={t(($) => $.membership.redeemDialog.submitting)}
            disabled={
              submitting ||
              code.replace(/[^A-Z0-9]/g, '').length !== 16 ||
              (mode === 'membership' && needsSwitchConfirm && !switchConfirmed)
            }
          >
            {t(($) => $.membership.redeemDialog.confirm)}
          </LoadingButton>
        </div>
      </form>
    </dialog>,
    document.body,
  )
}
