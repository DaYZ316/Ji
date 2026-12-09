import { type ChangeEvent, useCallback, useRef, useState } from 'react'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { LocalizedText } from '@/shared/ui/LocalizedText'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { deleteAvatar, uploadAvatar } from './api'
import { AvatarCropDialog } from './AvatarCropDialog'
import { type AvatarFileError, loadAvatarImage, validateAvatarFile } from './avatarImage'

export function useAvatarUpload(onAvatarChange?: (avatarUrl: string | null) => void) {
  const { updateAvatar } = useCurrentUser()
  const toast = useToast()
  const fileInput = useRef<HTMLInputElement>(null)
  const pending = useRef(false)
  const [cropOpen, setCropOpen] = useState(false)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [uploading, setUploading] = useState(false)
  const [removing, setRemoving] = useState(false)
  const [apiError, setApiError] = useState<ErrorDescription>()

  useErrorNotification('avatar-api', apiError, 'save')

  const showLocalError = useCallback(
    (key: AvatarFileError | 'decodeFailed') => {
      toast.show({
        id: 'avatar-local',
        tone: 'error',
        title: <LocalizedText ns="account">{(text) => text(($) => $.avatar[key])}</LocalizedText>,
      })
    },
    [toast],
  )

  const openPicker = useCallback(() => {
    if (pending.current || uploading || removing) return
    fileInput.current?.click()
  }, [removing, uploading])

  const onFileChange = useCallback(
    async (event: ChangeEvent<HTMLInputElement>) => {
      const file = event.currentTarget.files?.[0]
      event.currentTarget.value = ''
      if (!file) return
      const validation = validateAvatarFile(file)
      if (validation) {
        showLocalError(validation)
        return
      }
      setApiError(undefined)
      toast.dismiss('avatar-local')
      try {
        const loaded = await loadAvatarImage(file)
        setImage(loaded)
        setCropOpen(true)
      } catch {
        showLocalError('decodeFailed')
      }
    },
    [showLocalError, toast],
  )

  const confirmUpload = useCallback(
    async (blob: Blob) => {
      if (pending.current) return
      pending.current = true
      setUploading(true)
      setApiError(undefined)
      toast.dismiss('avatar-local')
      try {
        const saved = await uploadAvatar(blob)
        updateAvatar(saved.avatarUrl)
        onAvatarChange?.(saved.avatarUrl)
        setCropOpen(false)
        toast.show({
          id: 'avatar-updated',
          tone: 'success',
          title: (
            <LocalizedText ns="accountFeedback">
              {(text) => text(($) => $.avatarUpdated)}
            </LocalizedText>
          ),
        })
      } catch (failure: unknown) {
        setApiError(describeError(failure))
      } finally {
        pending.current = false
        setUploading(false)
      }
    },
    [onAvatarChange, toast, updateAvatar],
  )

  const removeAvatar = useCallback(async () => {
    if (pending.current) return
    pending.current = true
    setRemoving(true)
    setApiError(undefined)
    toast.dismiss('avatar-local')
    try {
      const saved = await deleteAvatar()
      updateAvatar(saved.avatarUrl)
      onAvatarChange?.(saved.avatarUrl)
      toast.show({
        id: 'avatar-updated',
        tone: 'success',
        title: (
          <LocalizedText ns="accountFeedback">
            {(text) => text(($) => $.avatarRemoved)}
          </LocalizedText>
        ),
      })
    } catch (failure: unknown) {
      setApiError(describeError(failure))
    } finally {
      pending.current = false
      setRemoving(false)
    }
  }, [onAvatarChange, toast, updateAvatar])

  const host = (
    <>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        tabIndex={-1}
        aria-hidden="true"
        onChange={(event) => void onFileChange(event)}
      />
      <AvatarCropDialog
        open={cropOpen}
        image={image}
        busy={uploading}
        onReselect={openPicker}
        onCancel={() => {
          if (!uploading) setCropOpen(false)
        }}
        onConfirm={confirmUpload}
        onExportError={() => showLocalError('decodeFailed')}
      />
    </>
  )

  return {
    openPicker,
    removeAvatar,
    uploading,
    removing,
    busy: uploading || removing,
    host,
  }
}
