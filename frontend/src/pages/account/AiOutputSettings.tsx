import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DisclosureLabel } from '@/shared/ui/DisclosureLabel'
import disclosureStyles from '@/shared/ui/DisclosureLabel.module.css'
import { LoadingState } from '@/shared/ui/LoadingState'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { useToast } from '@/shared/ui/toast/toastContext'
import { describeError } from '@/shared/api/client'
import {
  type AgentPreferences,
  type OutputPreferences,
  refreshAgentPreferences,
  saveOutputPreferences,
} from '@/shared/jio/outputPreferences'
import { usePageExitWarning } from '@/shared/lib/usePageExitWarning'
import styles from './AiOutputSettings.module.css'

export function AiOutputSettings() {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const [saved, setSaved] = useState<AgentPreferences>()
  const [draft, setDraft] = useState<OutputPreferences>()
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [open, setOpen] = useState(false)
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
    <section className={styles.disclosure}>
      <button
        type="button"
        className={disclosureStyles.trigger}
        aria-expanded={open}
        aria-controls="ai-output-options"
        onClick={() => setOpen(!open)}
      >
        <DisclosureLabel>{t(($) => $.outputSettings.entry)}</DisclosureLabel>
      </button>
      <div
        className={styles.reveal}
        data-open={open || undefined}
        id="ai-output-options"
        inert={!open}
      >
        <div className={styles.revealBody}>
          <p className={styles.intro}>{t(($) => $.outputSettings.intro)}</p>
          {!loaded ? (
            <LoadingState label={t(($) => $.outputSettings.loading)} layout="block" />
          ) : (
            draft && (
              <form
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
                        onChange={(event) =>
                          setDraft({ ...draft, [key]: event.currentTarget.checked })
                        }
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
        </div>
      </div>
    </section>
  )
}
