import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { DisclosureLabel } from '@/shared/ui/DisclosureLabel'
import disclosureStyles from '@/shared/ui/DisclosureLabel.module.css'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Switch } from '@/shared/ui/Switch'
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
  const pending = useRef(false)
  usePageExitWarning(
    busy,
    t(($) => $.outputSettings.saving),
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

  async function save(key: keyof OutputPreferences, checked: boolean) {
    const signal = controller.current?.signal
    if (!draft || !saved || !signal || signal.aborted || pending.current) return
    pending.current = true
    const next = { ...draft, [key]: checked }
    setDraft(next)
    setBusy(true)
    try {
      const value = await saveOutputPreferences(next, saved.version, signal)
      if (!signal.aborted) {
        setSaved(value)
        setDraft(value.output)
      }
    } catch (failure) {
      if (!signal.aborted) {
        toast.showError({ id: 'ai-output-save', error: describeError(failure) })
        setDraft(saved.output)
        try {
          const value = await refreshAgentPreferences(signal)
          if (!signal.aborted) {
            setSaved(value)
            setDraft(value.output)
          }
        } catch {
          /* 已提示保存失败，读取失败时保持最后确认的设置。 */
        }
      }
    } finally {
      pending.current = false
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
              <fieldset
                className={styles.fields}
                disabled={busy}
                aria-label={t(($) => $.outputSettings.entry)}
                aria-busy={busy}
              >
                {rows.map(({ key, label, note }) => (
                  <div key={key} className={styles.row}>
                    <span className={styles.copy}>
                      <label htmlFor={'output-switch-' + key}>{label}</label>
                      <span id={'output-' + key}>{note}</span>
                    </span>
                    <Switch
                      id={'output-switch-' + key}
                      checked={draft[key]}
                      disabled={busy}
                      aria-busy={busy}
                      aria-describedby={'output-' + key}
                      onCheckedChange={(checked) => void save(key, checked)}
                    />
                  </div>
                ))}
              </fieldset>
            )
          )}
        </div>
      </div>
    </section>
  )
}
