import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { describeError, requestJson } from '@/shared/api/client'
import { Button } from '@/shared/ui/Button'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { useToast } from '@/shared/ui/toast/toastContext'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import type { PlanningSettings } from './planningApi'
import { submitOnEnter } from './submitOnEnter'
import styles from './JioComposer.module.css'

// Sidebar message box shared by the empty state and an open conversation.
export function JioComposer({
  id,
  value,
  disabled,
  canSend,
  busy = false,
  stopping,
  options,
  actions,
  onChange,
  onSubmit,
}: {
  id: string
  value: string
  disabled: boolean
  canSend: boolean
  busy?: boolean
  stopping?: { disabled: boolean; onStop: () => void }
  options: ReactNode
  actions?: ReactNode
  onChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const [settings, setSettings] = useState<PlanningSettings>()
  const [loadingChannels, setLoadingChannels] = useState(true)
  const [switching, setSwitching] = useState(false)
  const changing = useRef(false)
  const controller = useRef<AbortController>(undefined)
  const revision = useRef(0)
  useEffect(() => {
    const abort = new AbortController()
    controller.current = abort
    const refresh = () => {
      if (document.hidden || changing.current) return
      const request = ++revision.current
      void requestJson<PlanningSettings>('/api/v1/ai/settings', { signal: abort.signal })
        .then((next) => {
          if (!abort.signal.aborted && request === revision.current) setSettings(next)
        })
        .catch((failure: unknown) => {
          if (!abort.signal.aborted && request === revision.current)
            toast.showError({ id: 'jio-channels', error: describeError(failure) })
        })
        .finally(() => {
          if (!abort.signal.aborted && request === revision.current) setLoadingChannels(false)
        })
    }
    refresh()
    window.addEventListener('focus', refresh)
    return () => {
      abort.abort()
      window.removeEventListener('focus', refresh)
    }
  }, [toast])

  const channel = settings
    ? settings.selection.source === 'BYOK'
      ? settings.selection.connectionId
      : 'BUILTIN'
    : ''
  const selectedModel =
    channel === 'BUILTIN'
      ? settings?.builtin.model || t(($) => $.channelBuiltin)
      : settings?.connections.find((connection) => connection.id === channel)?.model
  const channelLoading = loadingChannels && !settings
  const channelLabel = switching
    ? t(($) => $.channelSwitching)
    : settings
      ? selectedModel
      : channelLoading
        ? ''
        : t(($) => $.channelUnavailable)
  async function chooseChannel(value: string) {
    const signal = controller.current?.signal
    if (
      !settings ||
      !signal ||
      disabled ||
      busy ||
      stopping ||
      changing.current ||
      value === channel
    )
      return
    const selection: PlanningSettings['selection'] =
      value === 'BUILTIN'
        ? { source: 'BUILTIN', connectionId: null }
        : { source: 'BYOK', connectionId: value }
    changing.current = true
    ++revision.current
    setSwitching(true)
    try {
      await requestJson('/api/v1/ai/selection', {
        method: 'PUT',
        signal,
        body: JSON.stringify(selection),
      })
      if (!signal.aborted) setSettings({ ...settings, selection })
    } catch (failure) {
      if (!signal.aborted)
        toast.showError({ id: 'jio-channel-switch', error: describeError(failure) })
    } finally {
      changing.current = false
      if (!signal.aborted) {
        setSwitching(false)
        setLoadingChannels(false)
      }
    }
  }

  return (
    <form
      className={styles.composer}
      data-disabled={disabled || undefined}
      onSubmit={(event) => {
        if (changing.current) event.preventDefault()
        else onSubmit(event)
      }}
    >
      <label className={styles.label} htmlFor={id}>
        {t(($) => $.message)}
      </label>
      <textarea
        id={id}
        rows={1}
        maxLength={4000}
        value={value}
        placeholder={t(($) => $.placeholder)}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={submitOnEnter}
      />
      <div className={styles.controls}>
        <div className={styles.options} aria-busy={switching}>
          {options}
          <SearchSelect
            className={styles.channel}
            popupClassName={styles.channelMenu}
            selectedLabel={channelLabel}
            aria-label={t(($) => $.channel)}
            value={switching ? '' : (channel ?? '')}
            loading={channelLoading}
            loadingLabel={t(($) => $.channelLoading)}
            disabled={disabled || busy || !!stopping || switching || !settings}
            onChange={(event) => void chooseChannel(event.target.value)}
          >
            {(!settings || switching) && <option value="" disabled />}
            {settings && (
              <>
                <option value="BUILTIN" disabled={!settings.builtin.enabled}>
                  {settings.builtin.name || t(($) => $.channelBuiltin)}
                  {settings.builtin.model ? ' · ' + settings.builtin.model : ''}
                </option>
                {settings.connections.map((connection) => (
                  <option key={connection.id} value={connection.id} disabled={!connection.keySaved}>
                    {connection.name + ' · ' + connection.model}
                  </option>
                ))}
              </>
            )}
          </SearchSelect>
        </div>
        <div className={styles.actions}>
          {actions}
          {stopping ? (
            <Button
              className={styles.action}
              variant="primary"
              size="sm"
              shape="circle"
              disabled={stopping.disabled}
              aria-label={t(($) => $.stop)}
              onClick={stopping.onStop}
            >
              <JioActionIcon name="stop" />
            </Button>
          ) : (
            <Button
              type="submit"
              className={styles.action}
              variant="primary"
              size="sm"
              shape="circle"
              disabled={!canSend || busy || switching}
              aria-busy={busy}
              aria-label={busy ? t(($) => $.sending) : t(($) => $.send)}
            >
              {busy ? (
                <span className={styles.loadingDot} aria-hidden="true" />
              ) : (
                <JioActionIcon name="send" />
              )}
            </Button>
          )}
        </div>
      </div>
    </form>
  )
}
