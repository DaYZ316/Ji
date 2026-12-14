import {
  type FormEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { type AiPlan, syncAiPlanCache } from '@/shared/account/aiPlan'
import { describeError, requestJson } from '@/shared/api/client'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { useJio } from '@/shared/jio/context'
import { Button } from '@/shared/ui/Button'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { useToast } from '@/shared/ui/toast/toastContext'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import {
  AI_CHANNELS_REFRESH_EVENT,
  type AiChannelSelection,
  type AiChannelsSnapshot,
  readAiChannels,
  subscribeAiChannels,
  updateAiChannelSelection,
  writeAiChannels,
} from '@/shared/jio/aiChannels'
import { submitOnEnter } from './submitOnEnter'
import { JioQuotaIndicator } from './JioQuotaIndicator'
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
  options?: ReactNode
  actions?: ReactNode
  onChange: (value: string) => void
  onSubmit: (event: FormEvent<HTMLFormElement>) => void
}) {
  const { t } = useTranslation('jio')
  const toast = useToast()
  const { user } = useCurrentUser()
  const { plan, close } = useJio()
  const userId = user?.id ?? ''
  const settings = useSyncExternalStore(subscribeAiChannels, () => readAiChannels(userId))
  const [settledUser, setSettledUser] = useState('')
  const [switching, setSwitching] = useState(false)
  const changing = useRef(false)
  const controller = useRef<AbortController>(undefined)
  const revision = useRef(0)
  useEffect(() => {
    if (!userId) return
    const abort = new AbortController()
    controller.current = abort
    const refresh = () => {
      if (document.hidden || changing.current) return
      const request = ++revision.current
      void requestJson<AiChannelsSnapshot & { plan?: AiPlan }>('/api/v1/ai/settings', {
        signal: abort.signal,
      })
        .then((next) => {
          if (!abort.signal.aborted && request === revision.current) {
            writeAiChannels(userId, next)
            if (next.plan) syncAiPlanCache(next.plan)
          }
        })
        .catch((failure: unknown) => {
          if (!abort.signal.aborted && request === revision.current && !readAiChannels(userId))
            toast.showError({ id: 'jio-channels', error: describeError(failure) })
        })
        .finally(() => {
          if (!abort.signal.aborted && request === revision.current) setSettledUser(userId)
        })
    }
    refresh()
    window.addEventListener('focus', refresh)
    window.addEventListener(AI_CHANNELS_REFRESH_EVENT, refresh)
    return () => {
      abort.abort()
      window.removeEventListener('focus', refresh)
      window.removeEventListener(AI_CHANNELS_REFRESH_EVENT, refresh)
    }
  }, [toast, userId])

  const officialAllowed = plan ? plan.officialEnabled : true
  const channel = settings
    ? settings.selection.source === 'BYOK'
      ? (settings.selection.connectionId ?? '')
      : officialAllowed
        ? 'BUILTIN'
        : ''
    : ''
  const selectedConnection =
    channel && channel !== 'BUILTIN'
      ? settings?.connections.find((connection) => connection.id === channel)
      : undefined
  const officialLabel = t(($) => $.channelBuiltin)
  const directMissingConnection = Boolean(
    settings && !officialAllowed && settings.connections.length === 0,
  )
  const selectedModel =
    channel === 'BUILTIN'
      ? officialLabel
      : directMissingConnection
        ? t(($) => $.channelDirectMissing)
        : selectedConnection?.model
  const channelLoading = Boolean(userId) && !settings && settledUser !== userId
  const channelBusy = channelLoading || switching
  const channelLabel = channelBusy ? '' : (selectedModel ?? t(($) => $.channelUnavailable))
  async function chooseChannel(value: string) {
    const signal = controller.current?.signal
    if (
      !userId ||
      !settings ||
      !signal ||
      disabled ||
      busy ||
      stopping ||
      changing.current ||
      value === channel
    )
      return
    const selection: AiChannelSelection =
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
      if (!signal.aborted) updateAiChannelSelection(userId, selection)
    } catch (failure) {
      if (!signal.aborted)
        toast.showError({ id: 'jio-channel-switch', error: describeError(failure) })
    } finally {
      changing.current = false
      if (!signal.aborted) {
        setSwitching(false)
        setSettledUser(userId)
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
        <div className={styles.options}>
          {options}
          <div className={styles.channelGroup}>
            {settings && !switching && (
              <JioQuotaIndicator
                userId={userId}
                source={
                  !officialAllowed && settings.selection.source === 'BUILTIN'
                    ? 'BYOK'
                    : settings.selection.source
                }
                connection={selectedConnection}
                disabled={disabled || busy || !!stopping}
              />
            )}
            {directMissingConnection ? (
              <Link
                className={styles.channelSetupLink}
                to="/account/ai/connections/new"
                onClick={(event: MouseEvent<HTMLAnchorElement>) => {
                  if (
                    !event.defaultPrevented &&
                    event.button === 0 &&
                    !event.metaKey &&
                    !event.ctrlKey &&
                    !event.shiftKey &&
                    !event.altKey
                  ) {
                    close()
                  }
                }}
              >
                {t(($) => $.channelDirectMissing)} · {t(($) => $.channelDirectSetup)}
              </Link>
            ) : (
              <SearchSelect
                className={styles.channel}
                popupClassName={styles.channelMenu}
                selectedLabel={channelLabel}
                aria-label={t(($) => $.channel)}
                value={switching ? '' : (channel ?? '')}
                loading={channelBusy}
                loadingStyle="shimmer"
                loadingLabel={switching ? t(($) => $.channelSwitching) : t(($) => $.channelLoading)}
                disabled={disabled || busy || !!stopping || switching || !settings}
                onChange={(event) => void chooseChannel(event.target.value)}
              >
                {(!settings || switching) && <option value="" disabled />}
                {settings && (
                  <>
                    {officialAllowed && (
                      <option value="BUILTIN" disabled={!settings.builtin.enabled}>
                        {officialLabel}
                      </option>
                    )}
                    {settings.connections.map((connection) => (
                      <option
                        key={connection.id}
                        value={connection.id}
                        disabled={!connection.keySaved}
                      >
                        {connection.name + ' · ' + connection.model}
                      </option>
                    ))}
                  </>
                )}
              </SearchSelect>
            )}
          </div>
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
            <LoadingButton
              type="submit"
              className={styles.action}
              variant="primary"
              size="sm"
              shape="circle"
              busy={busy}
              busyLabel={t(($) => $.sending)}
              disabled={!canSend || switching}
              aria-label={busy ? t(($) => $.sending) : t(($) => $.send)}
            >
              <JioActionIcon name="send" />
            </LoadingButton>
          )}
        </div>
      </div>
    </form>
  )
}
