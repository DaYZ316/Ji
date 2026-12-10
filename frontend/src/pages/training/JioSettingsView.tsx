import { useEffect, useId, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError } from '@/shared/api/client'
import { AiPermissionsPanel } from '@/shared/jio/AiPermissionsPanel'
import {
  type OutputPreferences,
  refreshAgentPreferences,
  saveOutputPreferences,
  useAgentPreferences,
} from '@/shared/jio/outputPreferences'
import { usePageExitWarning } from '@/shared/lib/usePageExitWarning'
import { LoadingState } from '@/shared/ui/LoadingState'
import { Switch } from '@/shared/ui/Switch'
import { useToast } from '@/shared/ui/toast/toastContext'
import styles from './JioSettingsView.module.css'

export function JioSettingsView({ active }: { active: boolean }) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const outputHeadingId = useId()
  const permissionHeadingId = useId()
  const saveController = useRef<AbortController>(undefined)
  const pending = useRef(false)
  const saved = useAgentPreferences()
  const [optimistic, setOptimistic] = useState<OutputPreferences>()
  const [busy, setBusy] = useState(false)
  const [loaded, setLoaded] = useState(() => saved !== undefined)
  const hasSavedRef = useRef(saved !== undefined)
  const shown = optimistic ?? saved?.output

  useEffect(() => {
    hasSavedRef.current = saved !== undefined
  }, [saved])

  usePageExitWarning(
    busy,
    t(($) => $.outputSettings.saving),
  )

  useEffect(() => {
    const abort = new AbortController()
    saveController.current = abort
    return () => abort.abort()
  }, [])

  useEffect(() => {
    if (!active) return
    const abort = new AbortController()
    void refreshAgentPreferences(abort.signal)
      .catch((failure: unknown) => {
        if (!abort.signal.aborted && !hasSavedRef.current) {
          toast.showError({ id: 'ai-output-load', error: describeError(failure) })
        }
      })
      .finally(() => {
        if (!abort.signal.aborted) setLoaded(true)
      })
    return () => abort.abort()
  }, [active, toast])

  async function saveOutput(key: keyof OutputPreferences, checked: boolean) {
    const signal = saveController.current?.signal
    if (!shown || !saved || !signal || signal.aborted || pending.current) return
    pending.current = true
    const next = { ...shown, [key]: checked }
    setOptimistic(next)
    setBusy(true)
    try {
      await saveOutputPreferences(next, saved.version, signal)
      if (!signal.aborted) setOptimistic(undefined)
    } catch (failure) {
      if (!signal.aborted) {
        toast.showError({ id: 'ai-output-save', error: describeError(failure) })
        setOptimistic(undefined)
        try {
          await refreshAgentPreferences(signal)
        } catch {
          /* 已提示保存失败，读取失败时保持最后确认的设置。 */
        }
      }
    } finally {
      pending.current = false
      if (!signal.aborted) setBusy(false)
    }
  }

  const outputRows = [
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
    <div className={styles.page} aria-label={t(($) => $.settingsTitle)}>
      <section className={styles.section} aria-labelledby={outputHeadingId}>
        <header className={styles.sectionHeader}>
          <h3 id={outputHeadingId} className={styles.sectionTitle}>
            {t(($) => $.outputSettings.entry)}
          </h3>
          <p className={styles.sectionIntro}>{t(($) => $.outputSettings.intro)}</p>
        </header>
        {!shown && !loaded ? (
          <div className={styles.loading}>
            <LoadingState label={t(($) => $.outputSettings.loading)} layout="block" />
          </div>
        ) : (
          shown && (
            <fieldset
              className={styles.outputFields}
              disabled={busy}
              aria-label={t(($) => $.outputSettings.entry)}
              aria-busy={busy}
            >
              {outputRows.map(({ key, label, note }) => (
                <div key={key} className={styles.outputRow}>
                  <span className={styles.outputCopy}>
                    <label htmlFor={`jio-settings-output-${key}`}>{label}</label>
                    <span id={`jio-settings-output-note-${key}`}>{note}</span>
                  </span>
                  <Switch
                    id={`jio-settings-output-${key}`}
                    checked={shown[key]}
                    disabled={busy}
                    aria-busy={busy}
                    aria-describedby={`jio-settings-output-note-${key}`}
                    onCheckedChange={(checked) => void saveOutput(key, checked)}
                  />
                </div>
              ))}
            </fieldset>
          )
        )}
      </section>

      <section className={styles.section} aria-labelledby={permissionHeadingId}>
        <header className={styles.sectionHeader}>
          <h3 id={permissionHeadingId} className={styles.sectionTitle}>
            {t(($) => $.permissions.title)}
          </h3>
          <p className={styles.sectionIntro}>{t(($) => $.permissions.intro)}</p>
        </header>
        <AiPermissionsPanel compact idPrefix="jio-side" />
      </section>
    </div>
  )
}
