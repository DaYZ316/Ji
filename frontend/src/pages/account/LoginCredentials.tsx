import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { FloatingField } from '@/shared/ui/FloatingField'
import type { ErrorDescription } from '@/shared/api/errors'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { FieldMessage } from '@/shared/ui/FieldMessage'
import {
  type FocusEvent,
  type InvalidEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from 'react'
import { useTranslation } from 'react-i18next'
import styles from './Account.module.css'

function highlightOrigin(event: PointerEvent<HTMLButtonElement>) {
  const button = event.currentTarget
  const rect = button.getBoundingClientRect()
  button.style.setProperty('--credential-hover-x', `${event.clientX - rect.left}px`)
  button.style.setProperty('--credential-hover-y', `${event.clientY - rect.top}px`)
}

function highlightFocus(event: FocusEvent<HTMLButtonElement>) {
  if (!event.currentTarget.matches(':focus-visible')) return
  event.currentTarget.style.setProperty('--credential-hover-x', '50%')
  event.currentTarget.style.setProperty('--credential-hover-y', '50%')
}

function CredentialArrow() {
  return <ArrowIcon direction="right" />
}

export function ValidationHint({
  id,
  message,
  anchor,
}: {
  id: string
  message?: string
  anchor?: RefObject<HTMLInputElement | null> | HTMLInputElement
}) {
  return (
    <FieldMessage id={id} anchor={anchor} signal={message}>
      {message}
    </FieldMessage>
  )
}

export function LoginCredentials({
  mode = 'login',
  registrationValidationField,
  serverFields = {},
  children,
  step,
  usernameValue,
  onBack,
  busy,
}: {
  mode?: 'login' | 'register'
  serverFields?: Record<string, ErrorDescription>
  registrationValidationField?: string
  children?: ReactNode
  step: 'username' | 'password'
  usernameValue: string
  onBack: () => void
  busy: boolean
}) {
  const { t } = useTranslation('auth')
  const username = useRef<HTMLInputElement>(null)
  const password = useRef<HTMLInputElement>(null)
  const previousStep = useRef(step)
  const [visible, setVisible] = useState(false)
  const [hint, setHint] = useState<{
    field: string
    reason: 'usernameRequired' | 'passwordRequired' | 'loginUsernameFormat' | 'loginPasswordFormat'
  }>()
  const passwordStep = step === 'password'
  const register = mode === 'register'
  const usernameInvalid =
    !!serverFields.username ||
    (register ? registrationValidationField === 'username' : hint?.field === 'username')
  const passwordInvalid =
    !!serverFields.password ||
    (register ? registrationValidationField === 'password' : hint?.field === 'password')

  function showValidation(event: InvalidEvent<HTMLInputElement>) {
    event.preventDefault()
    const input = event.currentTarget
    const reason = input.validity.valueMissing
      ? input.name === 'username'
        ? 'usernameRequired'
        : 'passwordRequired'
      : input.name === 'username'
        ? 'loginUsernameFormat'
        : 'loginPasswordFormat'
    setHint({ field: input.name, reason })
  }

  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    ;(step === 'password' ? password : username).current?.focus({ preventScroll: true })
  }, [step])
  return (
    <div className={`${styles.field} ${styles.credentialFields}`} data-step={step}>
      <div className={styles.credentialViewport} data-step={step}>
        <div className={styles.usernameSlide} inert={passwordStep}>
          <FloatingField className={styles.credentialInput} label={t(($) => $.fields.username)}>
            <input
              ref={username}
              id="username"
              name="username"
              autoComplete="username"
              placeholder={
                register
                  ? t(($) => $.fields.registerUsernamePlaceholder)
                  : t(($) => $.fields.loginUsernamePlaceholder)
              }
              required={!passwordStep}
              pattern={register ? '[A-Za-z0-9_]{6,32}' : '[A-Za-z0-9_]{3,32}'}
              minLength={register ? 6 : 3}
              maxLength={32}
              aria-description={
                register ? t(($) => $.fields.registerUsernameDescription) : undefined
              }
              aria-label={t(($) => $.fields.username)}
              aria-invalid={usernameInvalid || undefined}
              aria-describedby={
                serverFields.username
                  ? 'field-error-username'
                  : usernameInvalid
                    ? register
                      ? 'registration-validation'
                      : 'username-validation'
                    : undefined
              }
              onInvalid={register ? undefined : showValidation}
              onInput={() => setHint(undefined)}
              onKeyDown={(event) => {
                if (event.key === 'Escape') setHint(undefined)
                if (
                  event.key === 'Tab' &&
                  !event.shiftKey &&
                  !event.ctrlKey &&
                  !event.altKey &&
                  !event.metaKey &&
                  !event.nativeEvent.isComposing &&
                  event.currentTarget.value.trim()
                ) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
              disabled={busy}
            />
          </FloatingField>
          <button
            type="submit"
            className={styles.credentialNext}
            aria-label={t(($) => $.fields.next)}
            disabled={busy}
            onPointerDown={highlightOrigin}
            onPointerEnter={highlightOrigin}
            onFocus={highlightFocus}
          >
            <CredentialArrow />
          </button>
        </div>
        <span className={styles.credentialIdentity} aria-hidden={!passwordStep}>
          {usernameValue}
        </span>
      </div>
      <FieldFeedback name="username" error={serverFields.username} />
      <ValidationHint
        id="username-validation"
        message={
          !passwordStep && hint?.field === 'username'
            ? t(($) => $.validation[hint.reason])
            : undefined
        }
        anchor={username}
      />
      <div className={styles.passwordReveal} inert={!passwordStep}>
        <div className={styles.passwordRevealContent}>
          <div className={styles.credentialViewport}>
            <div className={styles.passwordSlide}>
              <button
                type="button"
                className={styles.credentialPrevious}
                aria-label={t(($) => $.fields.editUsername)}
                onClick={() => {
                  setVisible(false)
                  setHint(undefined)
                  onBack()
                }}
                disabled={busy}
              >
                <ArrowIcon direction="left" />
              </button>
              <FloatingField className={styles.credentialInput} label={t(($) => $.fields.password)}>
                <input
                  ref={password}
                  id="password"
                  name="password"
                  type={visible ? 'text' : 'password'}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  placeholder={
                    register
                      ? t(($) => $.fields.registerPasswordPlaceholder)
                      : t(($) => $.fields.loginPasswordPlaceholder)
                  }
                  required={passwordStep}
                  minLength={register ? 8 : 1}
                  maxLength={register ? 64 : 128}
                  aria-label={t(($) => $.fields.password)}
                  aria-invalid={passwordInvalid || undefined}
                  aria-describedby={
                    serverFields.password
                      ? 'field-error-password'
                      : passwordInvalid
                        ? register
                          ? 'registration-validation'
                          : 'password-validation'
                        : undefined
                  }
                  onInvalid={register ? undefined : showValidation}
                  onInput={() => setHint(undefined)}
                  onKeyDown={(event) => {
                    if (event.key === 'Escape') setHint(undefined)
                  }}
                  disabled={busy || !passwordStep}
                />
              </FloatingField>
              <button
                type="button"
                className={styles.credentialEye}
                aria-label={
                  visible ? t(($) => $.fields.hidePassword) : t(($) => $.fields.showPassword)
                }
                aria-pressed={visible}
                onClick={() => setVisible(!visible)}
                disabled={busy}
              >
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z" />
                  <circle cx="12" cy="12" r="3" />
                  {visible && <path d="m4 4 16 16" />}
                </svg>
              </button>
            </div>
          </div>
          <FieldFeedback name="password" error={serverFields.password} />
          {children}
          <ValidationHint
            id="password-validation"
            message={
              passwordStep && hint?.field === 'password'
                ? t(($) => $.validation[hint.reason])
                : undefined
            }
            anchor={password}
          />
        </div>
      </div>
    </div>
  )
}
