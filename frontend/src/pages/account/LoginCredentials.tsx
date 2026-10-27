import { useEffect, useRef, useState, type PointerEvent, type FocusEvent } from 'react'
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

function CredentialArrow({ back = false }: { back?: boolean }) {
  return (
    <span aria-hidden="true">
      {[styles.credentialArrowCurrent, styles.credentialArrowIncoming].map((className) => (
        <svg key={className} className={className} viewBox="0 0 24 24" fill="none">
          <path d={back ? 'M19 12H5m6-6-6 6 6 6' : 'M5 12h14m-6-6 6 6-6 6'} />
        </svg>
      ))}
    </span>
  )
}

export function LoginCredentials({
  step,
  onBack,
  busy,
}: {
  step: 'username' | 'password'
  onBack: () => void
  busy: boolean
}) {
  const username = useRef<HTMLInputElement>(null)
  const password = useRef<HTMLInputElement>(null)
  const previousStep = useRef(step)
  const [visible, setVisible] = useState(false)
  const passwordStep = step === 'password'
  useEffect(() => {
    if (previousStep.current === step) return
    previousStep.current = step
    ;(step === 'password' ? password : username).current?.focus({ preventScroll: true })
  }, [step])
  return (
    <div className={styles.field}>
      <label htmlFor={step} aria-live="polite">
        {passwordStep ? '密码' : '用户名'}
      </label>
      <div className={styles.credentialViewport} data-step={step}>
        <div className={styles.usernameSlide} inert={passwordStep}>
          <input
            ref={username}
            id="username"
            name="username"
            autoComplete="username"
            placeholder="输入用户名"
            required={!passwordStep}
            pattern="[A-Za-z0-9_]{3,32}"
            minLength={3}
            maxLength={32}
            aria-label="用户名"
            disabled={busy}
          />
          <button
            type="submit"
            aria-label="下一步，输入密码"
            disabled={busy}
            onPointerEnter={highlightOrigin}
            onFocus={highlightFocus}
          >
            <CredentialArrow />
          </button>
        </div>
        <div className={styles.passwordSlide} inert={!passwordStep}>
          <button
            type="button"
            className={styles.credentialPrevious}
            aria-label="返回修改用户名"
            onPointerEnter={highlightOrigin}
            onFocus={highlightFocus}
            onClick={() => {
              setVisible(false)
              onBack()
            }}
            disabled={busy}
          >
            <CredentialArrow back />
          </button>
          <input
            ref={password}
            id="password"
            name="password"
            type={visible ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="输入密码"
            required={passwordStep}
            minLength={1}
            maxLength={128}
            aria-label="密码"
            disabled={busy}
          />
          <button
            type="button"
            onPointerEnter={highlightOrigin}
            onFocus={highlightFocus}
            aria-label={visible ? '隐藏密码' : '显示密码'}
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
    </div>
  )
}
