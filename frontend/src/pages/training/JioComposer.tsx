import {
  type ClipboardEvent,
  type DragEvent,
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
import { type AiPlan, announceAiPlanRefresh, syncAiPlanCache } from '@/shared/account/aiPlan'
import { describeError, requestJson } from '@/shared/api/client'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { useJio } from '@/shared/jio/context'
import { compressImage } from '@/shared/media/imageCompress'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { ImageViewer } from '@/shared/ui/ImageViewer'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useToast } from '@/shared/ui/toast/toastContext'
import { JioActionIcon } from '@/shared/jio/JioActionIcon'
import {
  AI_CHANNELS_REFRESH_EVENT,
  type AiChannelSelection,
  type AiChannelsSnapshot,
  isActiveChannelVisionSupported,
  readAiChannels,
  subscribeAiChannels,
  updateAiChannelSelection,
  writeAiChannels,
} from '@/shared/jio/aiChannels'
import { submitOnEnter } from './submitOnEnter'
import { JioQuotaIndicator } from './JioQuotaIndicator'
import styles from './JioComposer.module.css'

export type ComposerImage = {
  id: string
  dataUrl: string
  width: number
  height: number
}

const MAX_COMPOSER_IMAGES = 4

// Sidebar message box shared by the empty state and an open conversation.
export function JioComposer({
  id,
  value,
  disabled,
  canSend,
  busy = false,
  stopping,
  images = [],
  options,
  actions,
  onChange,
  onAddImages,
  onRemoveImage,
  onClearImages,
  onSubmit,
}: {
  id: string
  value: string
  disabled: boolean
  canSend: boolean
  busy?: boolean
  stopping?: { disabled: boolean; onStop: () => void }
  images?: readonly ComposerImage[]
  options?: ReactNode
  actions?: ReactNode
  onChange: (value: string) => void
  onAddImages?: (images: readonly ComposerImage[]) => void
  onRemoveImage?: (id: string) => void
  onClearImages?: () => void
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
  const [compressing, setCompressing] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [preview, setPreview] = useState<string>()
  const changing = useRef(false)
  const dragDepth = useRef(0)
  const fileInput = useRef<HTMLInputElement>(null)
  const viewerRef = useRef<HTMLDialogElement>(null)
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
  const visionSupported = isActiveChannelVisionSupported(settings, plan)
  const canUploadImages = Boolean(onAddImages) && visionSupported

  useEffect(() => {
    if (!visionSupported && images.length > 0) {
      onClearImages?.()
    }
  }, [images.length, onClearImages, visionSupported])

  useEffect(() => {
    if (preview) {
      viewerRef.current?.showModal()
    }
  }, [preview])

  async function addFiles(rawFiles: File[]) {
    if (!canUploadImages || disabled || busy || !!stopping || compressing) return
    const imageFiles = rawFiles.filter((file) => file.type.startsWith('image/'))
    if (imageFiles.length === 0) return
    const remaining = MAX_COMPOSER_IMAGES - images.length
    if (remaining <= 0) {
      toast.show({
        id: 'jio-image-limit',
        tone: 'warning',
        title: t(($) => $.imageLimitReached, { max: MAX_COMPOSER_IMAGES }),
      })
      return
    }
    if (imageFiles.length > remaining) {
      toast.show({
        id: 'jio-image-limit',
        tone: 'warning',
        title: t(($) => $.imageLimitReached, { max: MAX_COMPOSER_IMAGES }),
      })
    }
    const batch = imageFiles.slice(0, remaining)
    setCompressing(true)
    const added: ComposerImage[] = []
    let failed = false
    try {
      for (const file of batch) {
        try {
          const compressed = await compressImage(file)
          added.push({
            id: crypto.randomUUID(),
            dataUrl: compressed.dataUrl,
            width: compressed.width,
            height: compressed.height,
          })
        } catch {
          failed = true
        }
      }
      if (added.length > 0) {
        onAddImages?.(added)
      }
      if (failed) {
        toast.show({
          id: 'jio-image-error',
          tone: 'warning',
          title: t(($) => $.imageTooLarge),
        })
      }
    } finally {
      setCompressing(false)
    }
  }

  function handlePaste(event: ClipboardEvent<HTMLFormElement>) {
    if (!canUploadImages || disabled || busy || !!stopping) return
    const files = Array.from(event.clipboardData.files).filter((item) =>
      item.type.startsWith('image/'),
    )
    if (files.length === 0) return
    event.preventDefault()
    void addFiles(files)
  }

  function hasFileTransfer(event: DragEvent<HTMLFormElement>) {
    return (
      canUploadImages &&
      !disabled &&
      !busy &&
      !stopping &&
      Array.from(event.dataTransfer.types).includes('Files')
    )
  }

  function handleDragEnter(event: DragEvent<HTMLFormElement>) {
    if (!hasFileTransfer(event)) return
    event.preventDefault()
    dragDepth.current += 1
    setDragging(true)
  }

  function handleDragOver(event: DragEvent<HTMLFormElement>) {
    if (!hasFileTransfer(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
  }

  function handleDragLeave(event: DragEvent<HTMLFormElement>) {
    if (!dragging) return
    event.preventDefault()
    dragDepth.current = Math.max(0, dragDepth.current - 1)
    if (dragDepth.current === 0) setDragging(false)
  }

  function handleDrop(event: DragEvent<HTMLFormElement>) {
    dragDepth.current = 0
    setDragging(false)
    if (!hasFileTransfer(event)) return
    event.preventDefault()
    void addFiles(Array.from(event.dataTransfer.files))
  }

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
      if (!signal.aborted) {
        updateAiChannelSelection(userId, selection)
        announceAiPlanRefresh()
        if (images.length > 0 && !isActiveChannelVisionSupported(settings, plan, selection)) {
          onClearImages?.()
          toast.show({
            id: 'jio-vision-cleared',
            tone: 'warning',
            title: t(($) => $.imageClearedOnSwitch),
          })
        }
      }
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
      data-dragging={dragging || undefined}
      onPaste={handlePaste}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onSubmit={(event) => {
        if (changing.current || compressing) event.preventDefault()
        else onSubmit(event)
      }}
    >
      {images.length > 0 && (
        <div className={styles.attachments} role="list" aria-label={t(($) => $.attachedImages)}>
          {images.map((item, index) => (
            <div key={item.id} className={styles.attachment} role="listitem">
              <button
                type="button"
                className={styles.attachmentPreview}
                aria-label={t(($) => $.previewImage, { index: index + 1 })}
                onClick={() => setPreview(item.dataUrl)}
              >
                <img src={item.dataUrl} alt={t(($) => $.previewImage, { index: index + 1 })} />
              </button>
              {onRemoveImage && (
                <button
                  type="button"
                  className={styles.attachmentRemove}
                  disabled={disabled || busy}
                  aria-label={t(($) => $.removeImage)}
                  onClick={() => onRemoveImage(item.id)}
                >
                  <CloseIcon />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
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
          {canUploadImages && (
            <>
              <input
                ref={fileInput}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/*"
                multiple
                className={styles.fileInput}
                tabIndex={-1}
                aria-hidden="true"
                onChange={(event) => {
                  const picked = Array.from(event.target.files ?? [])
                  event.target.value = ''
                  void addFiles(picked)
                }}
              />
              <Tooltip content={t(($) => $.attachImage)}>
                <Button
                  type="button"
                  className={styles.attachButton}
                  variant="secondary"
                  size="sm"
                  shape="circle"
                  disabled={
                    disabled ||
                    busy ||
                    !!stopping ||
                    compressing ||
                    images.length >= MAX_COMPOSER_IMAGES
                  }
                  aria-label={t(($) => $.attachImage)}
                  onClick={() => fileInput.current?.click()}
                >
                  <JioActionIcon name="image" />
                </Button>
              </Tooltip>
            </>
          )}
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
              disabled={!canSend || switching || compressing}
              aria-label={busy ? t(($) => $.sending) : t(($) => $.send)}
            >
              <JioActionIcon name="send" />
            </LoadingButton>
          )}
        </div>
      </div>
      {preview && (
        <ImageViewer
          ref={viewerRef}
          src={preview}
          alt={t(($) => $.attachedImages)}
          closeLabel={t(($) => $.closeImage)}
          onClose={() => setPreview(undefined)}
          contained
        />
      )}
    </form>
  )
}
