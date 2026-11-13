import {
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react'
import { createPortal } from 'react-dom'
import * as Toast from '@radix-ui/react-toast'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { ErrorText } from '@/shared/ui/ErrorText'
import { type ToastApi, ToastContext } from './toastContext'
import { errorTone } from '@/shared/api/errors'
import { createToastStore } from './toastStore'
import styles from './Toast.module.css'

export function ToastProvider({ children }: { children: ReactNode }) {
  const viewport = useRef<HTMLOListElement>(null)
  const [viewportHost, setViewportHost] = useState<HTMLElement>(document.body)
  useLayoutEffect(() => {
    const element = viewport.current
    if (!element?.showPopover) return
    // Stay in the modal's accessible subtree, but position in the viewport's top layer.
    element.showPopover()
    return () => {
      if (element.matches(':popover-open')) element.hidePopover()
    }
  }, [viewportHost])
  useEffect(() => {
    function syncViewportHost() {
      setViewportHost(document.querySelector<HTMLDialogElement>('dialog[open]') ?? document.body)
    }

    syncViewportHost()
    document.addEventListener('toggle', syncViewportHost, true)
    return () => document.removeEventListener('toggle', syncViewportHost, true)
  }, [])
  const [store] = useState(createToastStore)
  const [loadingScreen, setLoadingScreen] = useState(() =>
    document.documentElement.hasAttribute('data-startup'),
  )
  const entries = useSyncExternalStore(store.subscribe, store.getSnapshot)
  const { t } = useTranslation('common')
  const api = useMemo<ToastApi>(
    () => ({
      show: store.show,
      update: store.update,
      dismiss: store.dismiss,
      clear: store.clear,
      showError: ({ id, context, error }) =>
        store.show({
          id,
          tone: errorTone(error),
          title: <ErrorText error={error} context={context} />,
        }),
    }),
    [store],
  )
  useEffect(() => {
    store.start()
    const syncLoadingScreen = () => {
      const loading = document.documentElement.hasAttribute('data-startup')
      setLoadingScreen(loading)
      if (loading) store.pause('loading-screen')
      else store.resume('loading-screen')
    }
    const observer = new MutationObserver(syncLoadingScreen)
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-startup'],
    })
    syncLoadingScreen()
    const blur = () => store.pause('window')
    const focus = () => store.resume('window')
    if (!document.hasFocus()) blur()
    window.addEventListener('blur', blur)
    window.addEventListener('focus', focus)
    return () => {
      observer.disconnect()
      window.removeEventListener('blur', blur)
      window.removeEventListener('focus', focus)
      store.stop()
    }
  }, [store])
  return (
    <ToastContext.Provider value={api}>
      <Toast.Provider label={t(($) => $.notifications.label)} swipeDirection="right">
        {children}
        {entries.slice(0, 3).map((entry) => (
          <Toast.Root
            key={entry.id}
            open={entry.open}
            duration={Infinity}
            type="background"
            className={styles.toast}
            lang={getLocale()}
            onOpenChange={(open) => {
              if (!open) store.dismiss(entry.id)
            }}
            onPause={() => store.pause('interaction')}
            onResume={() => store.resume('interaction')}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget && !entry.open)
                store.finish(entry.id, entry.revision)
            }}
          >
            <svg
              className={styles.icon}
              data-tone={entry.tone}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              {entry.tone === 'success' ? (
                <>
                  <circle cx="12" cy="12" r="9" />
                  <path d="m8 12 3 3 5-6" />
                </>
              ) : entry.tone === 'warning' ? (
                <>
                  <path d="m12 3 10 18H2L12 3Z" />
                  <path d="M12 9v4m0 4h.01" />
                </>
              ) : (
                <>
                  <circle cx="12" cy="12" r="9" />
                  <path d={entry.tone === 'error' ? 'm9 9 6 6m0-6-6 6' : 'M12 11v6m0-10h.01'} />
                </>
              )}
            </svg>
            <div className={styles.content}>
              <Toast.Title className={styles.title}>{entry.title}</Toast.Title>
              {entry.description && (
                <Toast.Description className={styles.description}>
                  {entry.description}
                </Toast.Description>
              )}
            </div>
          </Toast.Root>
        ))}
        {createPortal(
          <Toast.Viewport
            ref={viewport}
            popover="manual"
            inert={loadingScreen}
            aria-hidden={loadingScreen || undefined}
            className={styles.viewport}
            label={t(($) => $.notifications.region)}
            onPointerMove={() => store.pause('pointer')}
            onPointerLeave={() => store.resume('pointer')}
            onFocusCapture={() => store.pause('focus')}
            onBlurCapture={(event) => {
              if (!event.currentTarget.contains(event.relatedTarget)) store.resume('focus')
            }}
          />,
          viewportHost,
        )}
      </Toast.Provider>
    </ToastContext.Provider>
  )
}
