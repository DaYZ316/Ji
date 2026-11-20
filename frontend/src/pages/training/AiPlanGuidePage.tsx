import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useJio } from '@/shared/jio/context'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { BackLink } from '@/shared/ui/BackLink'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { TextButton } from '@/shared/ui/TextButton'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useToast } from '@/shared/ui/toast/toastContext'
import { PlanningRequirementsForm, type PlanningSubmission } from './PlanningRequirementsForm'
import { updateTrainingProfile } from './planningApi'
import { usePageExitWarning } from './usePageExitWarning'
import styles from './AiPlanGuidePage.module.css'

export function AiPlanGuidePage() {
  const { t } = useTranslation('training')
  const { t: common } = useTranslation('common')
  const jio = useJio()
  const navigate = useNavigate()
  const toast = useToast()
  const [dirty, setDirty] = useState(false)
  const [pending, setPending] = useState<PlanningSubmission>()
  const [syncOpen, setSyncOpen] = useState(false)
  const [syncing, setSyncing] = useState(false)
  const [syncError, setSyncError] = useState<ErrorDescription>()
  useErrorNotification('ai-plan-profile-sync', syncError, 'save')
  usePageExitWarning(
    dirty,
    t(($) => $.ai.guide.leaveWarning),
  )
  const dialog = useRef<HTMLDialogElement>(null)
  const request = useRef<AbortController | null>(null)

  useEffect(() => () => request.current?.abort(), [])

  useEffect(() => {
    const node = dialog.current
    if (!node) return
    if (!syncOpen) {
      if (node.open) node.close()
      return
    }
    const previousOverflow = document.documentElement.style.overflow
    document.documentElement.style.overflow = 'hidden'
    node.showModal()
    return () => {
      if (node.open) node.close()
      document.documentElement.style.overflow = previousOverflow
    }
  }, [syncOpen])

  function send(message: string) {
    jio.startTask(message, {})
    void navigate('/training', { replace: true })
  }

  function submit(submission: PlanningSubmission) {
    if (!submission.changes.length) {
      send(submission.message)
      return
    }
    setSyncError(undefined)
    setPending(submission)
    setSyncOpen(true)
  }

  function cancelSync() {
    if (syncing) return
    setSyncOpen(false)
  }

  function sendOnlyThisTime() {
    if (!pending || syncing) return
    setSyncOpen(false)
    send(pending.message)
  }

  async function syncAndSend() {
    if (!pending || syncing) return
    const controller = new AbortController()
    request.current = controller
    setSyncing(true)
    setSyncError(undefined)
    try {
      await updateTrainingProfile(pending.update, controller.signal)
      if (controller.signal.aborted) return
      toast.show({
        id: 'ai-plan-profile-synced',
        tone: 'success',
        title: (
          <LocalizedText ns="training">
            {(translate) => translate(($) => $.ai.guide.synced)}
          </LocalizedText>
        ),
      })
      setSyncOpen(false)
      send(pending.message)
    } catch (failure) {
      if (!controller.signal.aborted) setSyncError(describeError(failure))
    } finally {
      if (request.current === controller) request.current = null
      if (!controller.signal.aborted) setSyncing(false)
    }
  }

  return (
    <Shell wide hideMobileNavigation>
      <PageHeader
        back={<BackLink to="/training" label={t(($) => $.back)} />}
        title={t(($) => $.ai.guide.title)}
        description={t(($) => $.ai.guide.description)}
      />
      <PlanningRequirementsForm
        busy={syncing}
        disabled={syncing}
        submitDisabled={syncing}
        onSubmit={submit}
        onDirtyChange={setDirty}
      />
      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby="ai-plan-sync-title"
        aria-describedby="ai-plan-sync-description"
        onCancel={(event) => {
          event.preventDefault()
          cancelSync()
        }}
      >
        <h2 id="ai-plan-sync-title">{t(($) => $.ai.guide.syncTitle)}</h2>
        <p id="ai-plan-sync-description">{t(($) => $.ai.guide.syncDescription)}</p>
        <dl className={styles.changes}>
          {pending?.changes.map((change) => (
            <div key={change.field} className={styles.change}>
              <dt>{change.label}</dt>
              <dd>
                <span className={styles.changeBefore}>{change.before}</span>
                <ArrowIcon direction="right" className={styles.changeArrow} />
                <span className={styles.changeAfter}>{change.after}</span>
              </dd>
            </div>
          ))}
        </dl>
        <div className={styles.dialogActions}>
          <TextButton type="button" autoFocus disabled={syncing} onClick={cancelSync}>
            {common(($) => $.picker.cancel)}
          </TextButton>
          <div className={styles.dialogButtons}>
            <Button
              type="button"
              className="secondary"
              disabled={syncing}
              onClick={sendOnlyThisTime}
            >
              {t(($) => $.ai.guide.syncOnly)}
            </Button>
            <LoadingButton
              type="button"
              busy={syncing}
              busyLabel={t(($) => $.ai.guide.syncing)}
              onClick={() => void syncAndSend()}
            >
              {t(($) => $.ai.guide.syncConfirm)}
            </LoadingButton>
          </div>
        </div>
      </dialog>
    </Shell>
  )
}
