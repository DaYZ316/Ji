export interface JiNativeBridge {
  scheduleRestTimer(endAtEpochMs: number, exerciseName: string): void
  scheduleRestTimerV2?(endAtEpochMs: number, exerciseName: string, optionsJson: string): void
  handlesRestAudioNatively?(): boolean
  isRestAlertActive?(): boolean
  cancelRestTimer(): void
  stopRestAlert?(): void
  setWorkoutForeground?(foreground: boolean): void
  setForegroundAlertActive?(active: boolean): void
  vibratePattern?(patternCsv: string): void
  cancelVibration?(): void
}

declare global {
  interface Window {
    JiNative?: JiNativeBridge
  }
}

export type RestNotificationPermission = NotificationPermission | 'unsupported'

export interface RestAlertScheduleConfig {
  soundEnabled?: boolean
  preset?: string
  volume?: number
  vibrationEnabled?: boolean
  restEndEnabled?: boolean
  countdownEnabled?: boolean
  targetSeconds?: number
  alertMode?: string
  alertDurationSeconds?: number
}

export interface ScheduleRestNotificationOptions {
  onlyWhenHidden?: boolean
  alert?: RestAlertScheduleConfig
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

export function hasNativeRestBridge(): boolean {
  const bridge = getJiNative()
  return Boolean(
    bridge &&
    (typeof bridge.scheduleRestTimerV2 === 'function' ||
      typeof bridge.scheduleRestTimer === 'function'),
  )
}

export function handlesRestAudioNatively(): boolean {
  const bridge = getJiNative()
  if (typeof bridge?.handlesRestAudioNatively !== 'function') {
    return false
  }
  try {
    return bridge.handlesRestAudioNatively() === true
  } catch {
    return false
  }
}

export function isNativeRestAlertActive(): boolean {
  const bridge = getJiNative()
  if (typeof bridge?.isRestAlertActive !== 'function') {
    return false
  }
  try {
    return bridge.isRestAlertActive() === true
  } catch {
    return false
  }
}

export function stopNativeRestAlert(): void {
  const bridge = getJiNative()
  if (typeof bridge?.stopRestAlert === 'function') {
    try {
      bridge.stopRestAlert()
    } catch {
      // 忽略 Android WebView 桥接已分离或不可用时抛出的异常。
    }
  }
}

export function setNativeWorkoutForeground(foreground: boolean): void {
  const bridge = getJiNative()
  if (typeof bridge?.setWorkoutForeground === 'function') {
    try {
      bridge.setWorkoutForeground(foreground)
    } catch {
      // 忽略 Android WebView 桥接已分离或不可用时抛出的异常。
    }
  }
}

export function setNativeForegroundAlertActive(active: boolean): void {
  const bridge = getJiNative()
  if (typeof bridge?.setForegroundAlertActive === 'function') {
    try {
      bridge.setForegroundAlertActive(active)
    } catch {
      // 忽略 Android WebView 桥接已分离或不可用时抛出的异常。
    }
  }
}

export function triggerNativeVibration(pattern: number | number[]): boolean {
  const bridge = getJiNative()
  if (typeof bridge?.vibratePattern !== 'function') {
    return false
  }
  const steps = Array.isArray(pattern) ? pattern : [pattern]
  const sanitized = steps
    .map((value) => (Number.isFinite(value) ? Math.max(0, Math.round(value)) : 0))
    .filter((value) => value > 0)
  if (sanitized.length === 0) {
    return false
  }
  const csv = `0,${sanitized.join(',')}`
  try {
    bridge.vibratePattern(csv)
    return true
  } catch {
    return false
  }
}

export function cancelNativeVibration(): void {
  const bridge = getJiNative()
  if (typeof bridge?.cancelVibration === 'function') {
    try {
      bridge.cancelVibration()
    } catch {
      // 忽略 Android WebView 桥接已分离或不可用时抛出的异常。
    }
  }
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
  alert?: RestAlertScheduleConfig,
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
  const requireInteraction = alert?.alertMode !== undefined && alert.alertMode !== 'ONCE'
  const silent = alert?.soundEnabled === false
  try {
    activeNotification = new NotificationApi(title, {
      body,
      tag: resolvedTag,
      ...(requireInteraction ? { requireInteraction: true } : {}),
      ...(silent ? { silent: true } : {}),
    })
    return true
  } catch {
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
  const alert = options?.alert
  if (
    alert &&
    ((alert.soundEnabled === false && alert.vibrationEnabled === false) ||
      (alert.restEndEnabled === false && alert.countdownEnabled === false))
  ) {
    cancelRestNotification()
    return
  }
  if (!Number.isFinite(endAtEpochMs) || endAtEpochMs <= Date.now()) {
    return
  }

  const nativeBridge = getJiNative()
  if (typeof nativeBridge?.scheduleRestTimerV2 === 'function') {
    try {
      nativeBridge.scheduleRestTimerV2(
        endAtEpochMs,
        exerciseName,
        JSON.stringify({
          soundEnabled: alert?.soundEnabled ?? true,
          preset: alert?.preset ?? 'CHIME',
          volume: alert?.volume ?? 75,
          vibrationEnabled: alert?.vibrationEnabled ?? true,
          restEndEnabled: alert?.restEndEnabled ?? true,
          countdownEnabled: alert?.countdownEnabled ?? false,
          targetSeconds: alert?.targetSeconds ?? 0,
          alertMode: alert?.alertMode ?? 'ONCE',
          alertDurationSeconds: alert?.alertDurationSeconds ?? 15,
        }),
      )
      return
    } catch {
      // V2 桥接异常时回退到旧版桥接或 Web Notification。
    }
  }
  if (typeof nativeBridge?.scheduleRestTimer === 'function') {
    try {
      nativeBridge.scheduleRestTimer(endAtEpochMs, exerciseName)
      return
    } catch {
      // Android WebView 桥接已分离或不可用时回退到 Web Notification。
    }
  }

  if (alert?.restEndEnabled === false) {
    return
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
    deliverRestNotification(endAtEpochMs, title, body, undefined, alert)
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
