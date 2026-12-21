import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router'
import { useTranslation } from 'react-i18next'
import {
  cancelAppUpdateDownload,
  dismissAppUpdate,
  formatUpdateBytes,
  installAppUpdate,
  isAndroidShellUpdateSupported,
  openUpdateExternalUrl,
  parseUpdateNotes,
  setSheetOpen,
  startAppUpdateDownload,
  useAppUpdate,
  type AppUpdateErrorCode,
  type AppUpdateState,
} from '@/shared/lib/appUpdate'
import { BottomSheet } from './BottomSheet'
import { Button } from './Button'
import { CloseIcon } from './CloseIcon'
import { TextButton } from './TextButton'
import { useToast } from './toast/toastContext'
import styles from './AppUpdateSheet.module.css'

const ACTIVE_WORKOUT_PREFIX = '/training/workouts/'

function resolveErrorKey(
  code: AppUpdateErrorCode,
):
  | 'network'
  | 'timeout'
  | 'rateLimited'
  | 'noAsset'
  | 'integrityFailed'
  | 'storage'
  | 'installFailed' {
  switch (code) {
    case 'timeout':
      return 'timeout'
    case 'rate_limited':
      return 'rateLimited'
    case 'no_asset':
      return 'noAsset'
    case 'integrity_failed':
      return 'integrityFailed'
    case 'storage':
      return 'storage'
    case 'install_failed':
      return 'installFailed'
    default:
      return 'network'
  }
}

function shouldShowForState(state: AppUpdateState): boolean {
  return (
    state.status === 'available' ||
    state.status === 'downloading' ||
    state.status === 'verifying' ||
    state.status === 'permission_required' ||
    state.status === 'ready_to_install' ||
    state.status === 'error'
  )
}

export function AppUpdateSheet() {
  const supported = isAndroidShellUpdateSupported()
  if (!supported) return null
  return <AppUpdateSheetInner />
}

function AppUpdateSheetInner() {
  const { t } = useTranslation('common')
  const { pathname } = useLocation()
  const toast = useToast()
  const { state, sheetOpen } = useAppUpdate()
  const previousStatusRef = useRef<AppUpdateState['status']>('idle')

  const inActiveWorkout = pathname.startsWith(ACTIVE_WORKOUT_PREFIX)

  useEffect(() => {
    if (!state) return
    const prevStatus = previousStatusRef.current
    previousStatusRef.current = state.status

    if (prevStatus === 'checking' && state.manual) {
      if (state.status === 'up_to_date') {
        toast.show({
          id: 'app-update-status',
          title: t(($) => $.appUpdate.upToDateToast, { version: state.currentVersion }),
          tone: 'info',
        })
      } else if (state.status === 'error') {
        const errorKey = resolveErrorKey(state.errorCode)
        toast.show({
          id: 'app-update-status',
          title: t(($) => $.appUpdate.errors[errorKey]),
          tone: 'error',
        })
      }
    }
  }, [state, t, toast])

  if (!state) return null

  const autoOpenAllowed = state.promptVisible && (state.manual || !inActiveWorkout)
  const open = shouldShowForState(state) && (sheetOpen || autoOpenAllowed)
  const busy = state.status === 'downloading' || state.status === 'verifying'
  const notes = parseUpdateNotes(state.releaseNotes)
  const totalBytes = state.totalBytes || state.apkSize
  const errorKey = resolveErrorKey(state.errorCode)

  const title =
    state.status === 'downloading'
      ? t(($) => $.appUpdate.titleDownloading)
      : state.status === 'verifying'
        ? t(($) => $.appUpdate.titleVerifying)
        : state.status === 'permission_required'
          ? t(($) => $.appUpdate.titlePermission)
          : state.status === 'ready_to_install'
            ? t(($) => $.appUpdate.titleReady)
            : state.status === 'error'
              ? t(($) => $.appUpdate.titleError)
              : t(($) => $.appUpdate.titleAvailable)

  function handleDismiss(ignoreVersion: boolean) {
    if (busy) return
    setSheetOpen(false)
    dismissAppUpdate(ignoreVersion)
  }

  const header = (
    <div className={styles.header}>
      <h2 id="app-update-sheet-title" className={styles.title}>
        {title}
      </h2>
      {!busy && (
        <button
          type="button"
          className={styles.closeButton}
          aria-label={t(($) => $.appUpdate.close)}
          onClick={() => handleDismiss(false)}
        >
          <CloseIcon />
        </button>
      )}
    </div>
  )

  return (
    <BottomSheet
      open={open}
      onClose={() => handleDismiss(false)}
      ariaLabelledBy="app-update-sheet-title"
      header={header}
      bodyClassName={styles.body}
    >
      <div className={styles.versionRow}>
        <div className={styles.versionPair}>
          <span className={styles.currentBadge}>v{state.currentVersion}</span>
          <svg
            className={styles.arrow}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 12h14" />
            <path d="m13 6 6 6-6 6" />
          </svg>
          {state.latestVersion && (
            <span className={styles.latestBadge}>v{state.latestVersion}</span>
          )}
        </div>
        {state.apkSize > 0 && (
          <span className={styles.sizeLabel}>{formatUpdateBytes(state.apkSize)}</span>
        )}
      </div>

      {state.status === 'permission_required' && (
        <p className={styles.notice}>{t(($) => $.appUpdate.permissionNote)}</p>
      )}

      {state.status === 'error' && (
        <p className={styles.errorNotice} role="alert">
          {t(($) => $.appUpdate.errors[errorKey])}
        </p>
      )}

      {notes.length > 0 && state.status !== 'downloading' && state.status !== 'verifying' && (
        <div className={styles.notesCard}>
          <p className={styles.notesHeading}>{t(($) => $.appUpdate.changelogTitle)}</p>
          <ul className={styles.notesList}>
            {notes.map((line, index) => (
              <li key={index}>{line}</li>
            ))}
          </ul>
        </div>
      )}

      {(state.status === 'downloading' || state.status === 'verifying') && (
        <div className={styles.progressSection}>
          <div className={styles.progressMeta}>
            <span className={styles.progressLabel}>
              {state.status === 'verifying'
                ? t(($) => $.appUpdate.verifyingLabel)
                : t(($) => $.appUpdate.downloadingLabel)}
            </span>
            <span className={styles.progressNumbers}>
              {state.progress}%
              {totalBytes > 0
                ? ` · ${formatUpdateBytes(state.downloadedBytes)} / ${formatUpdateBytes(totalBytes)}`
                : ''}
            </span>
          </div>
          <progress
            className={styles.progress}
            max={100}
            value={state.progress}
            aria-label={t(($) => $.appUpdate.downloadingLabel)}
          />
        </div>
      )}

      <div className={styles.actions}>
        {state.status === 'available' && (
          <>
            <Button variant="accent" width="full" onClick={startAppUpdateDownload}>
              {t(($) => $.appUpdate.updateNow)}
            </Button>
            <div className={styles.secondaryActions}>
              <TextButton onClick={() => handleDismiss(false)}>
                {t(($) => $.appUpdate.later)}
              </TextButton>
              <TextButton onClick={() => handleDismiss(true)}>
                {t(($) => $.appUpdate.ignoreVersion)}
              </TextButton>
            </div>
          </>
        )}

        {(state.status === 'downloading' || state.status === 'verifying') && (
          <Button
            variant="secondary"
            width="full"
            disabled={state.status === 'verifying'}
            onClick={cancelAppUpdateDownload}
          >
            {t(($) => $.appUpdate.cancelDownload)}
          </Button>
        )}

        {state.status === 'permission_required' && (
          <>
            <Button variant="accent" width="full" onClick={installAppUpdate}>
              {t(($) => $.appUpdate.grantAndInstall)}
            </Button>
            <div className={styles.secondaryActions}>
              <TextButton onClick={() => handleDismiss(false)}>
                {t(($) => $.appUpdate.later)}
              </TextButton>
            </div>
          </>
        )}

        {state.status === 'ready_to_install' && (
          <>
            <Button variant="accent" width="full" onClick={installAppUpdate}>
              {t(($) => $.appUpdate.installNow)}
            </Button>
            <div className={styles.secondaryActions}>
              <TextButton onClick={() => handleDismiss(false)}>
                {t(($) => $.appUpdate.later)}
              </TextButton>
            </div>
          </>
        )}

        {state.status === 'error' && (
          <>
            <Button variant="accent" width="full" onClick={startAppUpdateDownload}>
              {t(($) => $.appUpdate.retry)}
            </Button>
            <div className={styles.secondaryActions}>
              <TextButton onClick={() => openUpdateExternalUrl(state.releasePageUrl)}>
                {t(($) => $.appUpdate.downloadInBrowser)}
              </TextButton>
              <TextButton onClick={() => handleDismiss(false)}>
                {t(($) => $.appUpdate.later)}
              </TextButton>
            </div>
          </>
        )}
      </div>
    </BottomSheet>
  )
}
