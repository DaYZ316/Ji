import { ErrorText } from '@/shared/ui/ErrorText'
import type { ErrorDescription } from '@/shared/api/errors'
import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { changePassword, describeError, logout } from '@/shared/api/client'
import { tierName } from '@/shared/account/labels'
import { date } from '@/shared/lib/date'
import { useAccountData } from './useAccountData'
import { LoadState } from './LoadState'
import { Shell } from '@/shared/layout/Shell'
import styles from './Account.module.css'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useTranslation } from 'react-i18next'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { ProfileEditor } from './ProfileEditor'
import { OAuthBindings } from './OAuthBindings'

export function AccountPage() {
  const { t } = useTranslation('common')
  const { t: accountText } = useTranslation('account')
  const { data, error } = useAccountData()
  const navigate = useNavigate()
  const toast = useToast()
  const [operation, setOperation] = useState<'profile' | 'password' | 'logout' | 'oauth' | null>(
    null,
  )
  const busy = operation !== null
  const [formError, setFormError] = useState<ErrorDescription>()
  const [logoutError, setLogoutError] = useState<ErrorDescription>()
  const fieldError = formError?.kind === 'local' && formError.key === 'passwordMismatch'
  useErrorNotification('password', fieldError ? undefined : formError, 'password')
  useErrorNotification('logout', logoutError, 'logout')
  async function password(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    toast.dismiss('password')
    setFormError(undefined)
    const values = new FormData(event.currentTarget)
    if (values.get('newPassword') !== values.get('confirmPassword')) {
      setFormError({ kind: 'local', key: 'passwordMismatch' })
      return
    }
    setOperation('password')
    try {
      await changePassword(
        values.get('currentPassword') as string,
        values.get('newPassword') as string,
      )
      await navigate('/login?passwordChanged=1', { replace: true })
    } catch (error) {
      setFormError(describeError(error))
    } finally {
      setOperation(null)
    }
  }
  async function exit() {
    if (busy) return
    toast.dismiss('logout')
    setOperation('logout')
    setLogoutError(undefined)
    try {
      await logout()
      await navigate('/login', { replace: true })
    } catch (error) {
      setLogoutError(describeError(error))
    } finally {
      setOperation(null)
    }
  }
  return (
    <Shell>
      <h1>个人中心</h1>
      <p className={styles.intro}>你的基本资料与账号安全。</p>
      <section className={styles.section} aria-labelledby="profile-title">
        <div className={styles.sectionTitle}>
          <h2 id="profile-title">基本资料</h2>
          <p>查看你的账号身份和会员等级。</p>
        </div>
        <div className={styles.panel}>
          {!data ? (
            <LoadState error={error} />
          ) : (
            <dl className={styles.details}>
              <dt>用户名</dt>
              <dd>{data.user.username}</dd>
              <dt>身份</dt>
              <dd>
                <span className="tag">{data.user.role === 'ADMIN' ? '管理员' : '用户'}</span>
              </dd>
              <dt>用户 UUID</dt>
              <dd className={styles.uuid}>{data.user.id}</dd>
              <dt>注册时间</dt>
              <dd className="numeric">{date(data.user.createdAt)}</dd>
              <dt>会员等级</dt>
              <dd>
                <span className="tag">{tierName[data.membership.tier]}</span>{' '}
                <Link to="/membership">查看会员</Link>
              </dd>
            </dl>
          )}
        </div>
      </section>
      {data && (
        <ProfileEditor
          username={data.user.username}
          disabled={busy}
          onBusyChange={(saving) => setOperation(saving ? 'profile' : null)}
        />
      )}
      {data && (
        <OAuthBindings
          username={data.user.username}
          passwordEnabled={data.user.passwordEnabled}
          disabled={busy}
          onBusyChange={(saving) => setOperation(saving ? 'oauth' : null)}
        />
      )}
      <section className={styles.section} aria-labelledby="security-title">
        <div className={styles.sectionTitle}>
          <h2 id="security-title">账号安全</h2>
          <p>
            {data?.user.passwordEnabled === false
              ? accountText(($) => $.oauth.passwordUnavailable)
              : '修改密码后，所有设备需要重新登录。'}
          </p>
        </div>
        <div className={styles.panel}>
          {data?.user.passwordEnabled !== false && (
            <>
              <h3>修改密码</h3>
              <form className={styles.form} onSubmit={(event) => void password(event)}>
                <div className={styles.field}>
                  <label htmlFor="current-password">原密码</label>
                  <input
                    id="current-password"
                    type="password"
                    name="currentPassword"
                    autoComplete="current-password"
                    required
                    maxLength={128}
                  />
                </div>
                <div className={styles.field}>
                  <label htmlFor="new-password">新密码</label>
                  <input
                    id="new-password"
                    type="password"
                    name="newPassword"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={64}
                    aria-describedby="new-password-help"
                  />
                  <small id="new-password-help" className={styles.help}>
                    8～64 个字符。
                  </small>
                </div>
                <div className={styles.field}>
                  <label htmlFor="confirm-new-password">确认新密码</label>
                  <input
                    id="confirm-new-password"
                    type="password"
                    name="confirmPassword"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    maxLength={64}
                    aria-invalid={fieldError}
                    aria-describedby={fieldError ? 'password-feedback' : undefined}
                  />
                </div>
                <div id="password-feedback" className={styles.feedback}>
                  {fieldError && (
                    <p role="alert">
                      <ErrorText error={formError} />
                    </p>
                  )}
                </div>
                <LoadingButton
                  busy={operation === 'password'}
                  disabled={busy}
                  busyLabel={t(($) => $.loading.changingPassword)}
                >
                  {t(($) => $.actions.changePassword)}
                </LoadingButton>
              </form>
            </>
          )}
          <div className={styles.exit}>
            <LoadingButton
              className="secondary"
              busy={operation === 'logout'}
              disabled={busy}
              busyLabel={t(($) => $.loading.signingOut)}
              onClick={() => void exit()}
            >
              {t(($) => $.actions.logout)}
            </LoadingButton>
          </div>
        </div>
      </section>
    </Shell>
  )
}
