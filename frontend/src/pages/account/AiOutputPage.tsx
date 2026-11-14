import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { PageHeader } from '@/shared/layout/PageHeader'
import { BackLink } from '@/shared/ui/BackLink'
import { LoadingState } from '@/shared/ui/LoadingState'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { useToast } from '@/shared/ui/toast/toastContext'
import { describeError } from '@/shared/api/client'
import {
  type AgentPreferences,
  type OutputPreferences,
  refreshAgentPreferences,
  saveOutputPreferences,
} from '@/shared/jio/outputPreferences'
import { usePageExitWarning } from '@/shared/lib/usePageExitWarning'
import styles from './AiOutputPage.module.css'

export function AiOutputPage() {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const [saved, setSaved] = useState<AgentPreferences>()
  const [draft, setDraft] = useState<OutputPreferences>()
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const formReveal = useReveal<HTMLFormElement>()
  const controller = useRef<AbortController>(undefined)
  const dirty = !!draft && JSON.stringify(draft) !== JSON.stringify(saved?.output)
  usePageExitWarning(
    dirty,
    t(($) => $.outputSettings.unsaved),
  )
  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    void refreshAgentPreferences(abort.signal)
      .then((value) => {
        if (!abort.signal.aborted) {
          setSaved(value)
          setDraft(value.output)
        }
      })
      .catch((failure: unknown) => {
        if (!abort.signal.aborted)
          toast.showError({ id: 'ai-output-load', error: describeError(failure) })
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoaded(true)
      })
    return () => abort.abort()
  }, [toast])

  async function save(event: FormEvent) {
    event.preventDefault()
    const signal = controller.current?.signal
    if (!draft || !saved || !signal || busy) return
    setBusy(true)
    try {
      const value = await saveOutputPreferences(draft, saved.version, signal)
      if (!signal.aborted) {
        setSaved(value)
        setDraft(value.output)
      }
    } catch (failure) {
      if (!signal.aborted) {
        toast.showError({ id: 'ai-output-save', error: describeError(failure) })
        try {
          const value = await refreshAgentPreferences(signal)
          if (!signal.aborted) setSaved(value)
        } catch {
          /* The original save error is already shown; keep the user's draft. */
        }
      }
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }

  const rows = [
    {
      key: 'expandReasoning',
      label: t(($) => $.outputSettings.reasoning),
      note: t(($) => $.outputSettings.reasoningNote),
    },
    {
      key: 'expandTools',
      label: t(($) => $.outputSettings.tools),
      note: t(($) => $.outputSettings.toolsNote),
    },
    {
      key: 'autoCollapse',
      label: t(($) => $.outputSettings.collapse),
      note: t(($) => $.outputSettings.collapseNote),
    },
  ] as const
  return (
    <Shell>
      <PageHeader
        back={<BackLink to="/account#ai" label={t(($) => $.outputSettings.back)} />}
        title={t(($) => $.outputSettings.title)}
        description={t(($) => $.outputSettings.intro)}
      />
      {!loaded ? (
        <LoadingState label={t(($) => $.outputSettings.loading)} layout="block" />
      ) : (
        draft && (
          <form
            ref={formReveal}
            className={styles.form}
            onSubmit={(event) => {
              void save(event)
            }}
          >
            <fieldset className={styles.fields} disabled={busy}>
              {rows.map(({ key, label, note }) => (
                <label key={key} className={styles.row}>
                  <span className={styles.copy}>
                    <strong>{label}</strong>
                    <span id={'output-' + key}>{note}</span>
                  </span>
                  <input
                    className={styles.switch}
                    type="checkbox"
                    role="switch"
                    checked={draft[key]}
                    aria-describedby={'output-' + key}
                    onChange={(event) => setDraft({ ...draft, [key]: event.currentTarget.checked })}
                  />
                </label>
              ))}
            </fieldset>
            <LoadingButton
              busy={busy}
              busyLabel={t(($) => $.outputSettings.saving)}
              disabled={!dirty}
            >
              {t(($) => $.outputSettings.save)}
            </LoadingButton>
          </form>
        )
      )}
    </Shell>
  )
}
