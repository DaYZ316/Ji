import {FloatingField} from '@/shared/ui/FloatingField'
import type {ErrorDescription} from '@/shared/api/errors'
import {FieldFeedback} from '@/shared/ui/FieldFeedback'
import {
  type FocusEvent,
  type InvalidEvent,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import {createPortal} from 'react-dom'
import {useTranslation} from 'react-i18next'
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
  return (
    <span aria-hidden="true">
      {[styles.credentialArrowCurrent, styles.credentialArrowIncoming].map((className) => (
        <svg key={className} className={className} viewBox="0 0 24 24" fill="none">
          <path d="M5 12h14m-6-6 6 6-6 6"/>
        </svg>
      ))}
    </span>
  )
}

export function ValidationHint({
                                 id,
                                 message,
                                 anchor,
                               }: {
  id: string
  message: string
  anchor: RefObject<HTMLInputElement | null> | HTMLInputElement
}) {
  const ref = useRef<HTMLParagraphElement>(null)
  const shape = useRef<SVGSVGElement>(null)
  const outline = useRef<SVGPathElement>(null)
  useLayoutEffect(() => {
    const bubble = ref.current
    const input = 'current' in anchor ? anchor.current : anchor
    if (!bubble || !input) return

    function position() {
      if (!bubble || !input) return
      const rect = input.getBoundingClientRect()
      const width = document.documentElement.clientWidth
      const height = window.innerHeight
      const left = Math.max(12, Math.min(rect.left, width - bubble.offsetWidth - 12))
      const below = rect.bottom + 12
      const placeBelow = below + bubble.offsetHeight <= height - 12
      const top = placeBelow ? below : Math.max(12, rect.top - bubble.offsetHeight - 12)
      const w = bubble.offsetWidth
      const h = bubble.offsetHeight
      const pointer = Math.max(24, Math.min(rect.left + rect.width / 2 - left, w - 24))
      const r = 12
      const a = pointer
      shape.current?.setAttribute('viewBox', `0 0 ${w} ${h + 6}`)
      outline.current?.setAttribute(
        'd',
        [
          `M ${r} 6 H ${a - 10}`,
          `C ${a - 6} 6 ${a - 3} 3 ${a - 1} 1`,
          `Q ${a} 0 ${a + 1} 1`,
          `C ${a + 3} 3 ${a + 6} 6 ${a + 10} 6`,
          `H ${w - r} Q ${w} 6 ${w} ${r + 6}`,
          `V ${h + 6 - r} Q ${w} ${h + 6} ${w - r} ${h + 6}`,
          `H ${r} Q 0 ${h + 6} 0 ${h + 6 - r}`,
          `V ${r + 6} Q 0 6 ${r} 6 Z`,
        ].join(' '),
      )
      bubble.style.setProperty('--validation-x', `${left}px`)
      bubble.style.setProperty('--validation-y', `${top}px`)
      bubble.style.setProperty('--validation-pointer-x', `${pointer}px`)
      bubble.setAttribute('data-side', placeBelow ? 'bottom' : 'top')
      bubble.setAttribute('data-positioned', 'true')
    }

    position()
    const observer = new ResizeObserver(position)
    observer.observe(input)
    observer.observe(bubble)
    window.addEventListener('resize', position)
    window.addEventListener('scroll', position, true)
    window.visualViewport?.addEventListener('resize', position)
    window.visualViewport?.addEventListener('scroll', position)
    return () => {
      observer.disconnect()
      window.removeEventListener('resize', position)
      window.removeEventListener('scroll', position, true)
      window.visualViewport?.removeEventListener('resize', position)
      window.visualViewport?.removeEventListener('scroll', position)
    }
  }, [anchor, message])
  if (typeof document === 'undefined') return null
  return createPortal(
    <p ref={ref} id={id} className={styles.credentialValidation} role="alert">
      <svg
        ref={shape}
        className={styles.validationShape}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path ref={outline}/>
      </svg>
      {message}
    </p>,
    document.body,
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
  const {t} = useTranslation('auth')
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
    setHint({field: input.name, reason})
    input.focus({preventScroll: true})
  }

  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    ;(step === 'password' ? password : username).current?.focus({preventScroll: true})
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
              onBlur={() => setHint(undefined)}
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
            onPointerEnter={highlightOrigin}
            onFocus={highlightFocus}
          >
            <CredentialArrow/>
          </button>
        </div>
        <span className={styles.credentialIdentity} aria-hidden={!passwordStep}>
          {usernameValue}
        </span>
      </div>
      <FieldFeedback name="username" error={serverFields.username}/>
      {!passwordStep && hint?.field === 'username' && (
        <ValidationHint
          id="username-validation"
          message={t(($) => $.validation[hint.reason])}
          anchor={username}
        />
      )}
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
                <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
                  <path d="M19 12H5m6-6-6 6 6 6"/>
                </svg>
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
                  onBlur={() => setHint(undefined)}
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
                  <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/>
                  <circle cx="12" cy="12" r="3"/>
                  {visible && <path d="m4 4 16 16"/>}
                </svg>
              </button>
            </div>
          </div>
          <FieldFeedback name="password" error={serverFields.password}/>
          {children}
          {passwordStep && hint?.field === 'password' && (
            <ValidationHint
              id="password-validation"
              message={t(($) => $.validation[hint.reason])}
              anchor={password}
            />
          )}
        </div>
      </div>
    </div>
  )
}
