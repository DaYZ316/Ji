export interface JiNativeBridge {
  scheduleRestTimer(endAtEpochMs: number, exerciseName: string): void
  cancelRestTimer(): void
}

declare global {
  interface Window {
    JiNative?: JiNativeBridge
  }
}

export type RestNotificationPermission = NotificationPermission | 'unsupported'

export interface ScheduleRestNotificationOptions {
  onlyWhenHidden?: boolean
}

const MAX_DELIVERED_TAGS = 200
const MAX_TIMEOUT_MS = 2_147_483_647

let pendingTimerId: ReturnType<typeof setTimeout> | null = null
let activeNotification: Notification | null = null
const deliveredTags = new Set<string>()

function getWindow(): Window | undefined {
  return typeof window === 'undefined' ? undefined : window
}

function getDocument(): Document | undefined {
  return typeof document === 'undefined' ? undefined : document
}

type NotificationConstructor = typeof Notification

interface WindowWithNotification extends Window {
  Notification?: NotificationConstructor
}

function getNotificationApi(): NotificationConstructor | undefined {
  if (typeof Notification !== 'undefined') {
    return Notification
  }
  const win: WindowWithNotification | undefined = getWindow()
  return win?.Notification
}

function getJiNative(): JiNativeBridge | undefined {
  return getWindow()?.JiNative
}

function isTabHidden(): boolean {
  const doc = getDocument()
  if (!doc) {
    return true
  }
  return doc.hidden === true || doc.visibilityState === 'hidden'
}

function clearPendingWebTimer(): void {
  if (pendingTimerId !== null) {
    clearTimeout(pendingTimerId)
    pendingTimerId = null
  }
}

function rememberDeliveredTag(tag: string): void {
  if (deliveredTags.size >= MAX_DELIVERED_TAGS) {
    const oldest = deliveredTags.values().next().value
    if (oldest !== undefined) {
      deliveredTags.delete(oldest)
    }
  }
  deliveredTags.add(tag)
}

export function restNotificationTag(endAtEpochMs: number, tag?: string): string {
  if (tag && tag.trim()) {
    return tag.trim()
  }
  return `ji-rest-${Math.trunc(endAtEpochMs)}`
}

export async function requestRestNotificationPermission(): Promise<RestNotificationPermission> {
  if (getJiNative()) {
    return 'granted'
  }
  const NotificationApi = getNotificationApi()
  if (!NotificationApi) {
    return 'unsupported'
  }
  if (NotificationApi.permission !== 'default') {
    return NotificationApi.permission
  }
  if (typeof NotificationApi.requestPermission !== 'function') {
    return 'unsupported'
  }
  try {
    return await NotificationApi.requestPermission()
  } catch {
    return 'denied'
  }
}

function deliverRestNotification(
  endAtEpochMs: number,
  title: string,
  body: string,
  tag?: string,
): boolean {
  if (!Number.isFinite(endAtEpochMs)) {
    return false
  }
  const NotificationApi = getNotificationApi()
  if (!NotificationApi || NotificationApi.permission !== 'granted') {
    return false
  }
  const resolvedTag = restNotificationTag(endAtEpochMs, tag)
  if (deliveredTags.has(resolvedTag)) {
    return false
  }
  rememberDeliveredTag(resolvedTag)
  try {
    activeNotification = new NotificationApi(title, {
      body,
      tag: resolvedTag,
    })
    return true
  } catch {
    return false
  }
}

export function triggerRestNotification(
  endAtEpochMs: number,
  title: string,
  body: string,
  tag?: string,
): boolean {
  if (getJiNative()) {
    return false
  }
  return deliverRestNotification(endAtEpochMs, title, body, tag)
}

export function scheduleRestNotification(
  endAtEpochMs: number,
  title: string,
  body: string,
  exerciseName: string,
  options?: ScheduleRestNotificationOptions,
): void {
  clearPendingWebTimer()
  if (!Number.isFinite(endAtEpochMs) || endAtEpochMs <= Date.now()) {
    return
  }

  const nativeBridge = getJiNative()
  if (typeof nativeBridge?.scheduleRestTimer === 'function') {
    try {
      nativeBridge.scheduleRestTimer(endAtEpochMs, exerciseName)
      return
    } catch {
      // Android WebView 桥接已分离或不可用时回退到 Web Notification。
    }
  }

  const NotificationApi = getNotificationApi()
  if (!NotificationApi) {
    return
  }

  const onlyWhenHidden = options?.onlyWhenHidden ?? true
  const delayMs = Math.min(Math.max(0, endAtEpochMs - Date.now()), MAX_TIMEOUT_MS)
  pendingTimerId = setTimeout(() => {
    pendingTimerId = null
    if (onlyWhenHidden && !isTabHidden()) {
      return
    }
    deliverRestNotification(endAtEpochMs, title, body)
  }, delayMs)
}

export function cancelRestNotification(): void {
  clearPendingWebTimer()
  try {
    activeNotification?.close?.()
  } catch {
    // 忽略部分宿主环境中 Notification.close 抛出的异常。
  } finally {
    activeNotification = null
  }
  const nativeBridge = getJiNative()
  if (typeof nativeBridge?.cancelRestTimer === 'function') {
    try {
      nativeBridge.cancelRestTimer()
    } catch {
      // 忽略 Android WebView 桥接已分离或不可用时抛出的异常。
    }
  }
}
