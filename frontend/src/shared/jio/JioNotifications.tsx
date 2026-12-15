import {
  type FocusEvent,
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router'
import { useTranslation } from 'react-i18next'
import { workoutRoute } from '@/shared/training/currentWorkout'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { describeError } from '@/shared/api/client'
import { Button } from '@/shared/ui/Button'
import { CloseIcon } from '@/shared/ui/CloseIcon'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { LoadingRegion, Skeleton } from '@/shared/ui/Skeleton'
import { Pagination } from '@/shared/ui/Pagination'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { formatDate } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useJio } from './context'
import { useAiEdit } from './aiEdit/context'
import { JioIcon } from './JioIcon'
import { getNotices, type JioNotice, type NoticePage, readNotice } from './chatApi'
import { decrementUnread, setUnread, useUnread } from './unread'
import styles from './JioNotifications.module.css'

type NoticeCache = {
  userId: string
  pages: Record<number, NoticePage>
  totalPages: number
}

function HeaderSignalIcon() {
  return (
    <svg
      className={styles.headingIcon}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M10.5 4.5V4a1.5 1.5 0 0 1 3 0v.5" />
      <path d="M6.5 10.5a5.5 5.5 0 0 1 11 0v3.3c0 1.8 1.1 2.6 1.5 3.7H5c.4-1.1 1.5-1.9 1.5-3.7Z" />
      <path className={styles.headingIconAccent} d="M9.8 19.5a2.4 2.4 0 0 0 4.4 0" />
      <path
        className={styles.headingIconAccent}
        d="M3.5 8.5a9.5 9.5 0 0 0-1 4.2M20.5 8.5a9.5 9.5 0 0 1 1 4.2"
      />
    </svg>
  )
}

function NoticeOutcomeIcon({ outcome }: { outcome?: 'COMPLETED' | 'PARTIAL' | 'FAILED' }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {outcome === 'COMPLETED' ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m8.5 12.2 2.4 2.4 4.8-5.2" />
        </>
      ) : outcome === 'PARTIAL' ? (
        <>
          <path d="M12 3.5 21 19.5H3L12 3.5Z" />
          <path d="M12 9.5v4m0 3.2h.01" />
        </>
      ) : outcome === 'FAILED' ? (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="m9.2 9.2 5.6 5.6m0-5.6-5.6 5.6" />
        </>
      ) : (
        <>
          <circle cx="12" cy="12" r="9" />
          <path d="M12 11v5m0-8.5h.01" />
        </>
      )}
    </svg>
  )
}

function NoticeArrowIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4.5 11.5 11.5 4.5M5.5 4.5h6v6" />
    </svg>
  )
}

function NoticeCheckIcon() {
  return (
    <svg
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="m3.5 8.5 3 3 6-6.5" />
    </svg>
  )
}

function EmptyBellIcon() {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.1"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 6V5a2 2 0 0 1 4 0v1" />
      <path d="M8.5 13a7.5 7.5 0 0 1 15 0v4.5c0 2.5 1.5 3.5 2 5H6.5c.5-1.5 2-2.5 2-5Z" />
      <path d="M13 26a3.2 3.2 0 0 0 6 0" />
      <path className={styles.emptySlash} d="M6 26 26 6" />
    </svg>
  )
}

function isWithinOverlay(
  rootNode: HTMLDivElement | null,
  panelNode: HTMLElement | null,
  target: EventTarget | null,
) {
  if (!(target instanceof Node)) return false
  if (rootNode?.contains(target) || panelNode?.contains(target)) return true
  if (target instanceof Element) {
    return Boolean(target.closest('[data-scrollbar-overlay], [data-radix-popper-content-wrapper]'))
  }
  return false
}

export function JioNotifications() {
  const { user } = useCurrentUser()
  const { t } = useTranslation('jio')
  const navigate = useNavigate()
  const jio = useJio()
  const aiEdit = useAiEdit()
  const toast = useToast()
  const [open, setOpen] = useState(false)
  if (jio.open && open) setOpen(false)
  const unread = useUnread()
  const [page, setPage] = useState(0)
  const [pageDir, setPageDir] = useState<'next' | 'prev' | null>(null)
  const [cache, setCache] = useState<NoticeCache>()
  const [failed, setFailed] = useState<{ userId: string; page: number } | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const [readingIds, setReadingIds] = useState<string[]>([])
  const [discardConfirmId, setDiscardConfirmId] = useState<string | null>(null)
  const [portalHost, setPortalHost] = useState<HTMLElement | null>(null)

  const root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLElement>(null)
  const body = useRef<HTMLDivElement>(null)
  const prevUnreadRef = useRef(unread)
  const focusFirstOnOpenRef = useRef(false)
  const hasCachedRef = useRef(false)

  const setRootNode = useCallback((node: HTMLDivElement | null) => {
    root.current = node
    setPortalHost(node?.closest('header') ?? null)
  }, [])

  const currentData = user && cache?.userId === user.id ? cache.pages[page] : undefined
  const totalPages = user && cache?.userId === user.id ? cache.totalPages : 0
  const hasFailed = Boolean(user && failed?.userId === user.id && failed.page === page)
  const pending = !currentData && !hasFailed

  useEffect(() => {
    hasCachedRef.current = Boolean(currentData)
  }, [currentData])

  const openPanel = useCallback((focusFirst = false) => {
    focusFirstOnOpenRef.current = focusFirst
    setPage(0)
    setPageDir(null)
    setFailed(null)
    setOpen(true)
  }, [])

  const closePanel = useCallback(() => {
    focusFirstOnOpenRef.current = false
    setOpen(false)
  }, [])

  // Trigger a single damped chime when unread count rises while the panel is closed.
  useEffect(() => {
    const button = trigger.current
    if (!open && unread > prevUnreadRef.current && button) {
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
        delete button.dataset.chime
        void button.offsetWidth
        button.dataset.chime = 'true'
      }
    } else if (open && button) {
      delete button.dataset.chime
    }
    prevUnreadRef.current = unread
  }, [unread, open])

  // Load notices with stale-while-revalidate caching and authoritative unread sync.
  useEffect(() => {
    if (!user || !open) return
    const abort = new AbortController()
    let request = 0
    const load = async () => {
      const id = ++request
      if (hasCachedRef.current) setRefreshing(true)
      try {
        const next = await getNotices(page, abort.signal)
        if (!abort.signal.aborted && id === request) {
          setFailed(null)
          setCache((old) => ({
            userId: user.id,
            pages: { ...(old?.userId === user.id ? old.pages : undefined), [page]: next },
            totalPages: next.totalPages,
          }))
          setUnread(next.unread)
        }
      } catch (failure) {
        if (!abort.signal.aborted && id === request) {
          setFailed((old) => (hasCachedRef.current ? old : { userId: user.id, page }))
          toast.showError({ id: 'jio-notices', error: describeError(failure) })
        }
      } finally {
        if (!abort.signal.aborted && id === request) setRefreshing(false)
      }
    }
    const refresh = () => {
      void load()
    }
    void load()
    window.addEventListener('ji:jio-notifications', refresh)
    return () => {
      abort.abort()
      setRefreshing(false)
      window.removeEventListener('ji:jio-notifications', refresh)
    }
  }, [user, open, page, toast])

  // Anchor the panel transform-origin directly to the bell center.
  useLayoutEffect(() => {
    if (!open || !portalHost) return
    const rootNode = root.current
    const button = trigger.current
    const tray = panel.current
    if (!button || !tray) return

    const syncOrigin = () => {
      const width = tray.offsetWidth
      if (!width) return
      const buttonRect = button.getBoundingClientRect()
      const offsetParent = tray.offsetParent
      const trayLeft =
        offsetParent instanceof HTMLElement
          ? offsetParent.getBoundingClientRect().left + offsetParent.clientLeft + tray.offsetLeft
          : tray.offsetLeft
      const originX = Math.max(
        24,
        Math.min(buttonRect.left + buttonRect.width / 2 - trayLeft, width - 24),
      )
      tray.style.setProperty('--notice-origin-x', `${originX}px`)
    }

    syncOrigin()
    const observer = new ResizeObserver(syncOrigin)
    observer.observe(button)
    observer.observe(tray)
    const onRootTransitionEnd = (event: TransitionEvent) => {
      if (event.target === rootNode && event.propertyName === 'translate') syncOrigin()
    }
    rootNode?.addEventListener('transitionend', onRootTransitionEnd)
    window.addEventListener('resize', syncOrigin)
    return () => {
      observer.disconnect()
      rootNode?.removeEventListener('transitionend', onRootTransitionEnd)
      window.removeEventListener('resize', syncOrigin)
    }
  }, [open, portalHost])

  // Reset scroll position to top when paging.
  useEffect(() => {
    if (!open) return
    body.current?.scrollTo({ top: 0 })
  }, [open, page])

  // Move focus to the first notification row when opened via ArrowDown on the trigger.
  useEffect(() => {
    if (!open || !focusFirstOnOpenRef.current || pending) return
    const first = panel.current?.querySelector<HTMLElement>('[data-notice-focus]')
    if (first) {
      focusFirstOnOpenRef.current = false
      first.focus({ preventScroll: true })
    }
  }, [open, pending, currentData])

  // Dismiss on outside pointerdown (ignoring GlobalScrollbar overlays and Radix Tooltips) or Escape.
  useEffect(() => {
    if (!open || discardConfirmId) return
    const outside = (event: PointerEvent) => {
      if (!isWithinOverlay(root.current, panel.current, event.target)) closePanel()
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      event.stopPropagation()
      closePanel()
      trigger.current?.focus({ preventScroll: true })
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [open, discardConfirmId, closePanel])

  const patchReadState = useCallback((userId: string, noticeId: string, readAt: string | null) => {
    setCache((old) => {
      if (!old || old.userId !== userId) return old
      let changed = false
      const nextPages: Record<number, NoticePage> = {}
      for (const [key, pageData] of Object.entries(old.pages)) {
        const pageIndex = Number(key)
        const hasTarget = pageData.items.some((item) => item.id === noticeId)
        if (!hasTarget) {
          nextPages[pageIndex] = pageData
          continue
        }
        changed = true
        nextPages[pageIndex] = {
          ...pageData,
          items: pageData.items.map((item) => (item.id === noticeId ? { ...item, readAt } : item)),
        }
      }
      return changed ? { ...old, pages: nextPages } : old
    })
  }, [])

  const markAsRead = useCallback(
    async (notice: JioNotice) => {
      if (!user || notice.readAt || readingIds.includes(notice.id)) return
      const previousUnread = unread
      const optimisticReadAt = new Date().toISOString()
      setReadingIds((old) => (old.includes(notice.id) ? old : [...old, notice.id]))
      patchReadState(user.id, notice.id, optimisticReadAt)
      decrementUnread()
      try {
        await readNotice(notice.id)
      } catch (failure: unknown) {
        patchReadState(user.id, notice.id, null)
        setUnread(previousUnread)
        toast.showError({
          id: 'jio-read-notice',
          error: describeError(failure),
        })
      } finally {
        setReadingIds((old) => old.filter((id) => id !== notice.id))
      }
    },
    [user, readingIds, unread, patchReadState, toast],
  )

  const openNotice = useCallback(
    (notice: JioNotice) => {
      if (notice.content.kind === 'WORKOUT_REPORT' && notice.content.workoutId) {
        if (!notice.readAt) void markAsRead(notice)
        closePanel()
        void navigate(`${workoutRoute(notice.content.workoutId)}#ai-report`)
        return
      }
      if (notice.content.kind === 'MEAL_LOG') {
        if (!notice.readAt) void markAsRead(notice)
        closePanel()
        const target = notice.content.mealDate
          ? '/nutrition?date=' + encodeURIComponent(notice.content.mealDate)
          : '/nutrition'
        void navigate(target)
        return
      }
      if (!notice.taskId) return
      if (!notice.readAt) void markAsRead(notice)
      jio.openTask(notice.taskId)
      closePanel()
    },
    [markAsRead, jio, closePanel, navigate],
  )

  const handleRootBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!open) return
    if (!isWithinOverlay(event.currentTarget, panel.current, event.relatedTarget)) closePanel()
  }

  const handlePanelKeyDown = (event: ReactKeyboardEvent<HTMLElement>) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
    const items = [...event.currentTarget.querySelectorAll<HTMLElement>('[data-notice-focus]')]
    if (!items.length) return
    event.preventDefault()
    const index = items.findIndex((item) => item === document.activeElement)
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? items.length - 1
          : index === -1
            ? event.key === 'ArrowDown'
              ? 0
              : items.length - 1
            : (index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length
    items[next]?.focus({ preventScroll: false })
  }

  if (!user) return null
  const names = t(($) => $.toolNames, { returnObjects: true }) as Record<string, string>
  const pendingEdits = aiEdit.pendingEdits
  const badgeText = unread > 99 ? '99+' : unread > 0 ? String(unread) : ''
  const totalCount = (currentData?.totalElements ?? 0) + pendingEdits.length
  const totalBadgeText = totalCount > 99 ? '99+' : String(totalCount)

  const panelNode = (
    <section
      ref={panel}
      className={styles.panel}
      id="jio-notifications"
      aria-label={t(($) => $.notifications)}
      hidden={!open}
      inert={!open || jio.open}
      onKeyDown={handlePanelKeyDown}
    >
      <header className={styles.heading}>
        <div className={styles.headingMain}>
          <HeaderSignalIcon />
          <h2>{t(($) => $.notifications)}</h2>
        </div>
        <div className={styles.headingActions}>
          {unread > 0 ? (
            <span
              className={styles.unreadPill}
              aria-label={t(($) => $.unreadCount, { count: unread })}
            >
              <span className={styles.unreadFigure}>{badgeText}</span>
              <span className={styles.unreadLabel}>{t(($) => $.unreadShort)}</span>
            </span>
          ) : (
            totalCount > 0 && (
              <span className={styles.totalPill} aria-hidden="true">
                <span className={styles.unreadFigure}>{totalBadgeText}</span>
              </span>
            )
          )}
          <Button
            variant="ghost"
            shape="circle"
            size="sm"
            className={styles.closeButton}
            aria-label={t(($) => $.closeNotifications)}
            onClick={() => {
              closePanel()
              trigger.current?.focus({ preventScroll: true })
            }}
          >
            <CloseIcon />
          </Button>
        </div>
      </header>
      <div ref={body} className={styles.body}>
        {pendingEdits.length > 0 && (
          <section
            className={styles.pendingEditsSection}
            aria-label={t(($) => $.aiEdit.pendingSection)}
          >
            <div className={styles.pendingEditsHeader}>
              <span>{t(($) => $.aiEdit.pendingSection)}</span>
              <span className={styles.pendingEditsCount}>{pendingEdits.length}</span>
            </div>
            <ol className={styles.list}>
              {pendingEdits.map((edit) => {
                const editTitleId = 'jio-edit-notice-title-' + edit.id
                const editSummaryId = 'jio-edit-notice-summary-' + edit.id
                const targetTypeLabel = t(($) => $.aiEdit.targets[edit.targetType])
                const editOutcome =
                  edit.status === 'READY'
                    ? 'COMPLETED'
                    : edit.status === 'FAILED'
                      ? 'FAILED'
                      : 'INFO'
                const editTitle = edit.targetName
                  ? t(($) => $.aiEdit.noticeTitle, {
                      type: targetTypeLabel,
                      name: edit.targetName,
                    })
                  : targetTypeLabel
                const editSummary =
                  edit.status === 'GENERATING'
                    ? t(($) => $.aiEdit.noticeGenerating)
                    : edit.status === 'FAILED'
                      ? t(($) => $.aiEdit.noticeFailed)
                      : edit.summary || t(($) => $.aiEdit.noticeReady)

                return (
                  <li
                    className={styles.item}
                    key={edit.id}
                    data-unread={edit.status !== 'GENERATING' || undefined}
                    data-outcome={editOutcome}
                    data-clickable="true"
                  >
                    <button
                      type="button"
                      className={styles.itemOpen}
                      data-notice-focus=""
                      aria-labelledby={editTitleId}
                      aria-describedby={editSummaryId}
                      onClick={() => {
                        closePanel()
                        aiEdit.openProposal(edit.id, trigger.current)
                      }}
                    />
                    <div className={styles.itemHeading}>
                      <span className={styles.outcome} aria-hidden="true">
                        {edit.status === 'GENERATING' ? (
                          <JioIcon state="thinking" className={styles.editPendingIcon} />
                        ) : (
                          <NoticeOutcomeIcon
                            outcome={edit.status === 'READY' ? 'COMPLETED' : 'FAILED'}
                          />
                        )}
                      </span>
                      <p className={styles.title} id={editTitleId}>
                        {editTitle}
                      </p>
                      <div className={styles.itemMeta}>
                        <time className={styles.time} dateTime={edit.updatedAt}>
                          {formatDate(edit.updatedAt, getLocale(), {
                            month: 'numeric',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: 'numeric',
                          })}
                        </time>
                        <span className={styles.arrow} aria-hidden="true">
                          <NoticeArrowIcon />
                        </span>
                      </div>
                    </div>
                    <p className={styles.summary} id={editSummaryId}>
                      {editSummary}
                    </p>
                    <div className={styles.itemFooter}>
                      <div className={styles.itemFooterMain}>
                        <span className={styles.chips}>
                          <span className={styles.chip}>{targetTypeLabel}</span>
                          {edit.status === 'READY' && edit.diffs.length > 0 && (
                            <span className={styles.chip}>
                              {t(($) => $.aiEdit.diffCountChip, { count: edit.diffs.length })}
                            </span>
                          )}
                        </span>
                      </div>
                      {edit.status !== 'READY' && (
                        <span className={styles.editOpenAction}>
                          {t(($) => $.aiEdit.reviewAction)}
                        </span>
                      )}
                    </div>
                    {edit.status === 'READY' && (
                      <div
                        className={styles.editNoticeActions}
                        onClick={(event) => event.stopPropagation()}
                      >
                        <LoadingButton
                          type="button"
                          variant="secondary"
                          size="sm"
                          width="compact"
                          busy={aiEdit.discarding && aiEdit.busyProposalId === edit.id}
                          busyLabel={t(($) => $.aiEdit.discarding)}
                          disabled={aiEdit.confirming || aiEdit.discarding}
                          onClick={() => setDiscardConfirmId(edit.id)}
                        >
                          {t(($) => $.aiEdit.discard)}
                        </LoadingButton>
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          width="compact"
                          disabled={
                            aiEdit.confirming ||
                            aiEdit.discarding ||
                            edit.turnCount >= edit.maxTurns
                          }
                          onClick={() => {
                            closePanel()
                            aiEdit.openProposal(edit.id, trigger.current, { adjust: true })
                          }}
                        >
                          {t(($) => $.aiEdit.adjustRetry)}
                        </Button>
                        <LoadingButton
                          type="button"
                          variant="primary"
                          size="sm"
                          width="compact"
                          busy={aiEdit.confirming && aiEdit.busyProposalId === edit.id}
                          busyLabel={t(($) => $.aiEdit.confirming)}
                          disabled={aiEdit.confirming || aiEdit.discarding}
                          onClick={() => void aiEdit.confirmProposal(edit.id)}
                        >
                          {t(($) => $.aiEdit.confirm)}
                        </LoadingButton>
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          </section>
        )}
        <LoadingRegion
          pending={pending}
          refreshing={refreshing}
          label={t(($) => $.loadingNotices)}
          fallback={
            <ol className={styles.list} aria-hidden="true">
              {[0, 1, 2].map((item) => (
                <li className={styles.item} key={item}>
                  <div className={styles.itemHeading}>
                    <span className={styles.skeletonIcon}>
                      <Skeleton shape="circle" />
                    </span>
                    <div className={styles.skeletonTitle}>
                      <Skeleton />
                    </div>
                    <div className={styles.skeletonTime}>
                      <Skeleton />
                    </div>
                  </div>
                  <div className={styles.skeletonSummary}>
                    <Skeleton />
                    <Skeleton />
                  </div>
                </li>
              ))}
            </ol>
          }
        >
          {((!currentData && hasFailed) || (currentData && !currentData.items.length)) &&
          pendingEdits.length === 0 ? (
            <div className={styles.empty}>
              <EmptyBellIcon />
              <p>{t(($) => $.noNotifications)}</p>
            </div>
          ) : currentData && currentData.items.length > 0 ? (
            <ol className={styles.list} key={page} data-page-dir={pageDir || undefined}>
              {currentData.items.map((notice) => {
                const separator = getLocale() === 'zh-CN' ? '、' : ', '
                const completedList = notice.content.completed.map(
                  (name) => names[name] ?? t(($) => $.applied),
                )
                const visibleChips = completedList.slice(0, 2)
                const extraCount = Math.max(0, completedList.length - 2)
                const completedTooltip = completedList.join(separator)
                const isWorkoutReport =
                  notice.content.kind === 'WORKOUT_REPORT' && Boolean(notice.content.workoutId)
                const isMealLog = notice.content.kind === 'MEAL_LOG'
                const canOpen = Boolean(notice.taskId || isWorkoutReport || isMealLog)
                const knownOutcome =
                  notice.outcome === 'COMPLETED' ||
                  notice.outcome === 'PARTIAL' ||
                  notice.outcome === 'FAILED'
                const reportName = notice.content.workoutName ?? ''
                const mealTitle = notice.content.mealTitle ?? ''
                const mealCalories = notice.content.caloriesKcal ?? 0
                const mealDate = notice.content.mealDate ?? ''
                const title = isWorkoutReport
                  ? notice.outcome === 'COMPLETED'
                    ? t(($) => $.workoutReportNotice.completedTitle)
                    : t(($) => $.workoutReportNotice.failedTitle)
                  : isMealLog
                    ? notice.outcome === 'COMPLETED'
                      ? t(($) => $.mealLogNotice.completedTitle)
                      : t(($) => $.mealLogNotice.failedTitle)
                    : knownOutcome
                      ? t(($) => $.noticeTitles[notice.outcome])
                      : notice.content.title
                const summary = isWorkoutReport
                  ? notice.outcome === 'COMPLETED'
                    ? t(($) => $.workoutReportNotice.completedSummary, { name: reportName })
                    : notice.content.failureCode === 'AI_QUOTA_EXCEEDED'
                      ? t(($) => $.workoutReportNotice.quotaFailedSummary, { name: reportName })
                      : t(($) => $.workoutReportNotice.failedSummary, { name: reportName })
                  : isMealLog
                    ? notice.outcome === 'COMPLETED'
                      ? t(($) => $.mealLogNotice.completedSummary, {
                          title: mealTitle,
                          calories: mealCalories,
                        })
                      : notice.content.failureCode === 'AI_QUOTA_EXCEEDED'
                        ? t(($) => $.mealLogNotice.quotaFailedSummary, { date: mealDate })
                        : t(($) => $.mealLogNotice.failedSummary, { date: mealDate })
                    : !knownOutcome
                      ? notice.content.summary
                      : notice.outcome === 'COMPLETED'
                        ? t(($) => $.noticeSummaries.completed)
                        : notice.content.completed.length === 0
                          ? t(($) => $.noticeSummaries.noneCompleted)
                          : notice.content.remaining.length === 0
                            ? t(($) => $.noticeSummaries.replyIncomplete)
                            : t(($) => $.noticeSummaries.partial)
                const isReading = readingIds.includes(notice.id)
                const titleId = 'jio-notice-title-' + notice.id
                const summaryId = 'jio-notice-summary-' + notice.id
                const showTitleTooltip = title.length > 16
                const showChipsTooltip = extraCount > 0 || completedTooltip.length > 14

                const titleElement = (
                  <p
                    className={styles.title}
                    id={titleId}
                    tabIndex={canOpen ? undefined : 0}
                    data-notice-focus={canOpen ? undefined : ''}
                  >
                    {title}
                  </p>
                )

                const chipsElement = (
                  <span className={styles.chips} tabIndex={showChipsTooltip ? 0 : undefined}>
                    {visibleChips.map((chipLabel, index) => (
                      <span className={styles.chip} key={`${chipLabel}-${index}`}>
                        {chipLabel}
                      </span>
                    ))}
                    {extraCount > 0 && <span className={styles.chipExtra}>+{extraCount}</span>}
                  </span>
                )

                return (
                  <li
                    className={styles.item}
                    key={notice.id}
                    data-unread={!notice.readAt || undefined}
                    data-outcome={knownOutcome ? notice.outcome : 'INFO'}
                    data-clickable={canOpen || undefined}
                  >
                    {canOpen && (
                      <button
                        type="button"
                        className={styles.itemOpen}
                        data-notice-focus=""
                        aria-labelledby={titleId}
                        aria-describedby={summaryId}
                        onClick={() => openNotice(notice)}
                      />
                    )}
                    <div className={styles.itemHeading}>
                      <span className={styles.outcome} aria-hidden="true">
                        <NoticeOutcomeIcon outcome={knownOutcome ? notice.outcome : undefined} />
                      </span>
                      {showTitleTooltip ? (
                        <Tooltip content={title}>{titleElement}</Tooltip>
                      ) : (
                        titleElement
                      )}
                      <div className={styles.itemMeta}>
                        <time className={styles.time} dateTime={notice.createdAt}>
                          {formatDate(notice.createdAt, getLocale(), {
                            month: 'numeric',
                            day: 'numeric',
                            hour: 'numeric',
                            minute: 'numeric',
                          })}
                        </time>
                        {canOpen && (
                          <span className={styles.arrow} aria-hidden="true">
                            <NoticeArrowIcon />
                          </span>
                        )}
                      </div>
                    </div>
                    <p className={styles.summary} id={summaryId}>
                      {summary}
                    </p>
                    {(completedList.length > 0 ||
                      (!notice.taskId && !isWorkoutReport) ||
                      !notice.readAt) && (
                      <div className={styles.itemFooter}>
                        {(completedList.length > 0 || (!notice.taskId && !isWorkoutReport)) && (
                          <div className={styles.itemFooterMain}>
                            {completedList.length > 0 &&
                              (showChipsTooltip ? (
                                <Tooltip content={completedTooltip}>{chipsElement}</Tooltip>
                              ) : (
                                chipsElement
                              ))}
                            {!notice.taskId && !isWorkoutReport && (
                              <span className={styles.deleted}>
                                {t(($) => $.deletedConversation)}
                              </span>
                            )}
                          </div>
                        )}
                        {!notice.readAt && (
                          <Button
                            variant="secondary"
                            size="sm"
                            width="compact"
                            className={styles.readAction}
                            disabled={isReading}
                            aria-busy={isReading || undefined}
                            onClick={(event) => {
                              event.stopPropagation()
                              void markAsRead(notice)
                            }}
                          >
                            <NoticeCheckIcon />
                            <span>{t(($) => $.read)}</span>
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                )
              })}
            </ol>
          ) : null}
        </LoadingRegion>
      </div>
      {totalPages > 1 && (
        <Pagination
          className={styles.pages}
          page={page}
          totalPages={totalPages}
          onPageChange={(nextPage) => {
            setPageDir(nextPage > page ? 'next' : 'prev')
            setPage(nextPage)
          }}
          disabled={pending}
          label={t(($) => $.notifications)}
        />
      )}
    </section>
  )

  return (
    <div
      className={styles.root}
      ref={setRootNode}
      inert={jio.open}
      aria-hidden={jio.open || undefined}
      onBlur={handleRootBlur}
    >
      <Button
        ref={trigger}
        variant="secondary"
        shape="circle"
        className={styles.trigger}
        aria-label={unread ? t(($) => $.unreadCount, { count: unread }) : t(($) => $.notifications)}
        aria-expanded={open}
        aria-controls={portalHost ? 'jio-notifications' : undefined}
        data-unread={unread > 0 || undefined}
        onClick={() => {
          if (open) closePanel()
          else openPanel(false)
        }}
        onKeyDown={(event) => {
          if (!open && event.key === 'ArrowDown') {
            event.preventDefault()
            openPanel(true)
          }
        }}
      >
        <svg
          className={styles.icon}
          viewBox="0 0 32 32"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <g className={styles.waves}>
            <path d="M5 10a13 13 0 0 0-1.5 6M27 10a13 13 0 0 1 1.5 6" />
          </g>
          <g
            className={styles.bell}
            onAnimationEnd={() => {
              if (trigger.current) delete trigger.current.dataset.chime
            }}
          >
            <path d="M14 6V5a2 2 0 0 1 4 0v1" />
            <path d="M8.5 13a7.5 7.5 0 0 1 15 0v4.5c0 2.5 1.5 3.5 2 5H6.5c.5-1.5 2-2.5 2-5Z" />
            <path className={styles.clapper} d="M13 26a3.2 3.2 0 0 0 6 0" />
          </g>
        </svg>
        <span className={styles.badge} aria-hidden="true">
          {badgeText}
        </span>
      </Button>
      {portalHost && createPortal(panelNode, portalHost)}
      <ConfirmDialog
        open={Boolean(discardConfirmId)}
        title={t(($) => $.aiEdit.discardConfirmTitle)}
        description={t(($) => $.aiEdit.discardConfirmDescription)}
        confirmLabel={t(($) => $.aiEdit.discard)}
        busyLabel={t(($) => $.aiEdit.discarding)}
        intent="danger"
        busy={aiEdit.discarding}
        onCancel={() => {
          if (!aiEdit.discarding) setDiscardConfirmId(null)
        }}
        onConfirm={() => {
          if (!discardConfirmId || aiEdit.discarding) return
          void aiEdit.discardProposal(discardConfirmId).finally(() => setDiscardConfirmId(null))
        }}
      />
    </div>
  )
}
