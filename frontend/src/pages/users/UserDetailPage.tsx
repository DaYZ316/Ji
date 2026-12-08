import { FloatingField } from '@/shared/ui/FloatingField'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useParams } from 'react-router'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import type { Tier } from '@/shared/api/account'
import { statusName, tierName } from '@/shared/account/labels'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { date } from '@/shared/lib/date'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { BackLink } from '@/shared/ui/BackLink'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { PULL_REFRESH_EVENT } from '@/shared/lib/pageRefresh'
import { AdminOnly } from './AdminOnly'
import { changeUserMembership, changeUserStatus, getUserDetail, type UserDetail } from './api'
import styles from './UsersPage.module.css'

const tiers: readonly Tier[] = ['FREE', 'MEMBER', 'PREMIUM', 'DIRECT']

export function UserDetailPage() {
  const { id = '' } = useParams()
  return (
    <Shell>
      <AdminOnly>
        <Detail key={id} id={id} />
      </AdminOnly>
    </Shell>
  )
}

function Detail({ id }: { id: string }) {
  const { t } = useTranslation('users')
  const toast = useToast()
  const panelReveal = useReveal<HTMLElement>()
  const [data, setData] = useState<UserDetail>()
  const [error, setError] = useState<ErrorDescription>()
  const [editing, setEditing] = useState(false)
  const [reason, setReason] = useState('')
  const fieldErrors = useFieldErrors(['reason'])
  const reasonError = fieldErrors.fields.reason
  const [saving, setSaving] = useState(false)
  const [tier, setTier] = useState<Tier>()
  const [savingTier, setSavingTier] = useState(false)
  const [refreshRev, setRefreshRev] = useState(0)
  const busyRef = useRef(false)
  const serverTierRef = useRef<Tier | undefined>(undefined)
  const pending = useRef(false)
  const tierPending = useRef(false)
  const request = useRef<AbortController | null>(null)
  const tierRequest = useRef<AbortController | null>(null)
  useErrorNotification('user-detail', error)
  useStartupTask('user-detail', !!data || !!error)
  useEffect(() => {
    busyRef.current = editing || saving || savingTier
  }, [editing, saving, savingTier])
  useEffect(() => {
    const onRefresh = () => {
      if (!busyRef.current) setRefreshRev((value) => value + 1)
    }
    window.addEventListener(PULL_REFRESH_EVENT, onRefresh)
    return () => window.removeEventListener(PULL_REFRESH_EVENT, onRefresh)
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    getUserDetail(id, controller.signal)
      .then((value) => {
        if (!controller.signal.aborted) {
          const previousServerTier = serverTierRef.current
          serverTierRef.current = value.membership.tier
          setData(value)
          setError(undefined)
          setTier((current) =>
            current === undefined || current === previousServerTier
              ? value.membership.tier
              : current,
          )
        }
      })
      .catch((failure: unknown) => {
        if (!controller.signal.aborted) setError(describeError(failure))
      })
    return () => {
      controller.abort()
      request.current?.abort()
      tierRequest.current?.abort()
    }
  }, [id, refreshRev])

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!data || pending.current) return
    pending.current = true
    setSaving(true)
    setError(undefined)
    fieldErrors.clear()
    toast.dismiss('user-detail')
    const controller = new AbortController()
    request.current = controller
    try {
      const result = await changeUserStatus(
        id,
        data.user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE',
        reason.trim(),
        controller.signal,
      )
      if (controller.signal.aborted) return
      setData(result)
      setEditing(false)
      setReason('')
      toast.show({
        id: 'user-status-saved',
        tone: 'success',
        title: (
          <LocalizedText ns="usersFeedback">
            {(text) =>
              result.user.status === 'ACTIVE' ? text(($) => $.enabled) : text(($) => $.disabled)
            }
          </LocalizedText>
        ),
      })
    } catch (failure) {
      if (controller.signal.aborted) return
      setError(fieldErrors.accept(failure))
    } finally {
      pending.current = false
      if (!controller.signal.aborted) setSaving(false)
    }
  }

  async function saveMembership() {
    if (!data || !tier || tier === data.membership.tier || tierPending.current) return
    tierPending.current = true
    setSavingTier(true)
    setError(undefined)
    toast.dismiss('user-detail')
    const controller = new AbortController()
    tierRequest.current = controller
    try {
      const result = await changeUserMembership(id, tier, controller.signal)
      if (controller.signal.aborted) return
      setData(result)
      setTier(result.membership.tier)
      toast.show({
        id: 'user-membership-saved',
        tone: 'success',
        title: (
          <LocalizedText ns="usersFeedback">
            {(text) => text(($) => $.membershipSaved)}
          </LocalizedText>
        ),
      })
    } catch (failure) {
      if (!controller.signal.aborted) setError(describeError(failure))
    } finally {
      tierPending.current = false
      if (!controller.signal.aborted) setSavingTier(false)
    }
  }

  const user = data?.user
  const change = user?.latestStatusChange
  return (
    <>
      <PageHeader
        back={<BackLink to="/users" label={t(($) => $.back)} />}
        title={t(($) => $.detailTitle)}
      />
      {!data || !user ? (
        !error && <ContentSkeleton label={t(($) => $.loading)} />
      ) : (
        <>
          <section ref={panelReveal} className={styles.detailPanel}>
            <h2>{user.nickname || user.username}</h2>
            <dl className={styles.details}>
              <dt>{t(($) => $.username)}</dt>
              <dd>{user.username}</dd>
              <dt>UUID</dt>
              <dd>{user.id}</dd>
              <dt>{t(($) => $.nickname)}</dt>
              <dd>{user.nickname || t(($) => $.notSet)}</dd>
              <dt>{t(($) => $.role)}</dt>
              <dd>{t(($) => $.roles[user.role])}</dd>
              <dt>{t(($) => $.status)}</dt>
              <dd>{t(($) => $.statuses[user.status])}</dd>
              <dt>{t(($) => $.createdAt)}</dt>
              <dd>{date(user.createdAt)}</dd>
              <dt>{t(($) => $.tier)}</dt>
              <dd>{tierName(data.membership.tier)}</dd>
              <dt>{t(($) => $.subscription)}</dt>
              <dd>{statusName(data.membership.status)}</dd>
              <dt>{t(($) => $.expiresAt)}</dt>
              <dd>
                {data.membership.expiresAt
                  ? date(data.membership.expiresAt)
                  : data.membership.status === 'NONE'
                    ? '—'
                    : t(($) => $.noExpiry)}
              </dd>
            </dl>
          </section>
          <section ref={panelReveal} className={styles.detailPanel}>
            <h2>{t(($) => $.latestChange)}</h2>
            {!change ? (
              <p>{t(($) => $.noChanges)}</p>
            ) : (
              <dl className={styles.details}>
                <dt>{t(($) => $.actor)}</dt>
                <dd>
                  {change.actorUsername}
                  <small>{change.actorId}</small>
                </dd>
                <dt>{t(($) => $.changedAt)}</dt>
                <dd>{date(change.createdAt)}</dd>
                <dt>{t(($) => $.transition)}</dt>
                <dd>
                  {t(($) => $.statuses[change.previousStatus])} →{' '}
                  {t(($) => $.statuses[change.status])}
                </dd>
                <dt>{t(($) => $.reason)}</dt>
                <dd>{change.reason}</dd>
              </dl>
            )}
          </section>
          <section ref={panelReveal} className={styles.detailPanel}>
            <h2>{t(($) => $.membershipChange)}</h2>
            <p>{t(($) => $.membershipChangeNote)}</p>
            <div className={styles.membershipForm}>
              <SegmentedControl
                label={t(($) => $.membershipChange)}
                value={tier ?? data.membership.tier}
                options={tiers.map((value) => ({ value, label: tierName(value) }))}
                onChange={(value) => setTier(value as Tier)}
                variant="option"
              />
              {tier === 'FREE' && data.membership.tier !== 'FREE' && (
                <p className={styles.membershipNote}>{t(($) => $.membershipFreeNote)}</p>
              )}
              {tier === 'DIRECT' && data.membership.tier !== 'DIRECT' && (
                <p className={styles.membershipNote}>{t(($) => $.membershipDirectNote)}</p>
              )}
              <div className={styles.actions}>
                <LoadingButton
                  type="button"
                  width="auto"
                  busy={savingTier}
                  disabled={saving || savingTier || !tier || tier === data.membership.tier}
                  busyLabel={t(($) => $.membershipSaving)}
                  onClick={() => void saveMembership()}
                >
                  {t(($) => $.membershipSave)}
                </LoadingButton>
              </div>
            </div>
          </section>
          <section ref={panelReveal} className={styles.detailPanel}>
            {user.role === 'ADMIN' ? (
              <p>{t(($) => $.protected)}</p>
            ) : (
              <>
                <h2>{user.status === 'ACTIVE' ? t(($) => $.disable) : t(($) => $.enable)}</h2>
                <p>
                  {user.status === 'ACTIVE'
                    ? t(($) => $.disableImpact, { username: user.username })
                    : t(($) => $.enableImpact, { username: user.username })}
                </p>
                {!editing ? (
                  <Button variant="secondary" motion="rise" onClick={() => setEditing(true)}>
                    {user.status === 'ACTIVE' ? t(($) => $.disable) : t(($) => $.enable)}
                  </Button>
                ) : (
                  <form
                    className={styles.statusForm}
                    onInputCapture={fieldErrors.onInput}
                    onInvalidCapture={fieldErrors.onInvalid}
                    onSubmit={(event) => void submit(event)}
                  >
                    <FloatingField label={t(($) => $.reason)}>
                      <textarea
                        id="status-reason"
                        name="reason"
                        required
                        maxLength={200}
                        rows={3}
                        disabled={saving}
                        value={reason}
                        onChange={(event) => setReason(event.target.value)}
                        aria-invalid={!!reasonError}
                        aria-describedby={reasonError ? 'field-error-reason' : undefined}
                        placeholder={t(($) => $.reasonHelp)}
                      />
                    </FloatingField>
                    <FieldFeedback name="reason" error={reasonError} />
                    <div className={styles.actions}>
                      <LoadingButton
                        busy={saving}
                        disabled={saving || !reason.trim()}
                        busyLabel={t(($) => $.saving)}
                      >
                        {t(($) => $.confirm)}
                      </LoadingButton>
                      <Button
                        variant="secondary"
                        motion="rise"
                        disabled={saving}
                        onClick={() => {
                          setEditing(false)
                          setReason('')
                          fieldErrors.clear()
                          setError(undefined)
                        }}
                      >
                        {t(($) => $.cancel)}
                      </Button>
                    </div>
                  </form>
                )}
              </>
            )}
          </section>
        </>
      )}
    </>
  )
}
