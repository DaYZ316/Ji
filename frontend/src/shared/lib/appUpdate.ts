import { useSyncExternalStore } from 'react'

export type AppUpdateStatus =
  | 'idle'
  | 'checking'
  | 'up_to_date'
  | 'available'
  | 'downloading'
  | 'verifying'
  | 'permission_required'
  | 'ready_to_install'
  | 'error'

export type AppUpdateErrorCode =
  | ''
  | 'network'
  | 'timeout'
  | 'rate_limited'
  | 'no_asset'
  | 'integrity_failed'
  | 'storage'
  | 'install_failed'

export interface AppVersionInfo {
  versionName: string
  versionCode: number
  isDebug: boolean
  updateSupported: boolean
}

export interface AppUpdateState {
  status: AppUpdateStatus
  currentVersion: string
  currentVersionCode: number
  isDebugBuild: boolean
  latestVersion: string
  tagName: string
  releaseNotes: string
  publishedAt: string
  releasePageUrl: string
  apkName: string
  apkSize: number
  downloadedBytes: number
  totalBytes: number
  progress: number
  manual: boolean
  promptVisible: boolean
  ignoredVersion: string
  lastCheckedAt: number
  errorCode: AppUpdateErrorCode
}

interface JiShellUpdateBridge {
  getAppVersionInfo?: () => string
  getAppUpdateState?: () => string
  checkAppUpdate?: (manual: boolean) => void
  startAppUpdateDownload?: () => void
  cancelAppUpdateDownload?: () => void
  installAppUpdate?: () => void
  dismissAppUpdate?: (ignoreVersion: boolean) => void
  openUpdateExternalUrl?: (url: string) => void
}

export const APP_UPDATE_EVENT = 'ji:app-update-state'
const SHEET_OPEN_EVENT = 'ji:app-update-sheet-open'
const CHECKSUM_HEADING = '### 安装包校验'

const VALID_STATUSES = new Set<AppUpdateStatus>([
  'idle',
  'checking',
  'up_to_date',
  'available',
  'downloading',
  'verifying',
  'permission_required',
  'ready_to_install',
  'error',
])

const VALID_ERROR_CODES = new Set<AppUpdateErrorCode>([
  '',
  'network',
  'timeout',
  'rate_limited',
  'no_asset',
  'integrity_failed',
  'storage',
  'install_failed',
])

let cachedSnapshot: AppUpdateState | null = null
let cachedSheetOpen = false
const listeners = new Set<() => void>()
let bridgeSubscribed = false

function getShellBridge(): JiShellUpdateBridge | undefined {
  if (typeof window === 'undefined') return undefined
  return (window as Window & { JiShell?: JiShellUpdateBridge }).JiShell
}

export function isAndroidShellUpdateSupported(): boolean {
  const bridge = getShellBridge()
  return (
    typeof bridge?.checkAppUpdate === 'function' && typeof bridge.getAppVersionInfo === 'function'
  )
}

export function getAppVersionInfo(): AppVersionInfo | null {
  const bridge = getShellBridge()
  if (typeof bridge?.getAppVersionInfo !== 'function') return null
  try {
    const raw = bridge.getAppVersionInfo()
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<AppVersionInfo>
    if (typeof parsed.versionName !== 'string' || !parsed.versionName) return null
    return {
      versionName: parsed.versionName,
      versionCode: typeof parsed.versionCode === 'number' ? parsed.versionCode : 0,
      isDebug: Boolean(parsed.isDebug),
      updateSupported: parsed.updateSupported !== false,
    }
  } catch {
    return null
  }
}

function normalizeState(raw: unknown): AppUpdateState | null {
  if (!raw || typeof raw !== 'object') return null
  const input = raw as Record<string, unknown>
  if (typeof input.status !== 'string' || !VALID_STATUSES.has(input.status as AppUpdateStatus)) {
    return null
  }
  const errorCode =
    typeof input.errorCode === 'string' &&
    VALID_ERROR_CODES.has(input.errorCode as AppUpdateErrorCode)
      ? (input.errorCode as AppUpdateErrorCode)
      : ''
  return {
    status: input.status as AppUpdateStatus,
    currentVersion: typeof input.currentVersion === 'string' ? input.currentVersion : '',
    currentVersionCode: typeof input.currentVersionCode === 'number' ? input.currentVersionCode : 0,
    isDebugBuild: Boolean(input.isDebugBuild),
    latestVersion: typeof input.latestVersion === 'string' ? input.latestVersion : '',
    tagName: typeof input.tagName === 'string' ? input.tagName : '',
    releaseNotes: typeof input.releaseNotes === 'string' ? input.releaseNotes : '',
    publishedAt: typeof input.publishedAt === 'string' ? input.publishedAt : '',
    releasePageUrl: typeof input.releasePageUrl === 'string' ? input.releasePageUrl : '',
    apkName: typeof input.apkName === 'string' ? input.apkName : '',
    apkSize:
      typeof input.apkSize === 'number' && Number.isFinite(input.apkSize) ? input.apkSize : 0,
    downloadedBytes:
      typeof input.downloadedBytes === 'number' && Number.isFinite(input.downloadedBytes)
        ? input.downloadedBytes
        : 0,
    totalBytes:
      typeof input.totalBytes === 'number' && Number.isFinite(input.totalBytes)
        ? input.totalBytes
        : 0,
    progress:
      typeof input.progress === 'number' && Number.isFinite(input.progress)
        ? Math.max(0, Math.min(100, Math.round(input.progress)))
        : 0,
    manual: Boolean(input.manual),
    promptVisible: Boolean(input.promptVisible),
    ignoredVersion: typeof input.ignoredVersion === 'string' ? input.ignoredVersion : '',
    lastCheckedAt:
      typeof input.lastCheckedAt === 'number' && Number.isFinite(input.lastCheckedAt)
        ? input.lastCheckedAt
        : 0,
    errorCode,
  }
}

function readBridgeState(): AppUpdateState | null {
  const bridge = getShellBridge()
  if (typeof bridge?.getAppUpdateState !== 'function') return null
  try {
    const raw = bridge.getAppUpdateState()
    if (!raw) return null
    return normalizeState(JSON.parse(raw))
  } catch {
    return null
  }
}

function notifyListeners() {
  for (const listener of listeners) {
    listener()
  }
}

function handleNativeEvent(event: Event) {
  const detail = (event as CustomEvent<unknown>).detail
  const next = normalizeState(detail)
  if (!next) return
  cachedSnapshot = next
  notifyListeners()
}

function handleSheetOpenEvent() {
  cachedSheetOpen = true
  notifyListeners()
}

function ensureSubscribed() {
  if (bridgeSubscribed || typeof window === 'undefined') return
  bridgeSubscribed = true
  window.addEventListener(APP_UPDATE_EVENT, handleNativeEvent)
  window.addEventListener(SHEET_OPEN_EVENT, handleSheetOpenEvent)
  if (!cachedSnapshot) {
    cachedSnapshot = readBridgeState()
  }
}

export function getAppUpdateSnapshot(): AppUpdateState | null {
  if (typeof window === 'undefined') return null
  if (!cachedSnapshot) {
    cachedSnapshot = readBridgeState()
  }
  return cachedSnapshot
}

export function subscribeAppUpdate(listener: () => void): () => void {
  ensureSubscribed()
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0 && bridgeSubscribed && typeof window !== 'undefined') {
      window.removeEventListener(APP_UPDATE_EVENT, handleNativeEvent)
      window.removeEventListener(SHEET_OPEN_EVENT, handleSheetOpenEvent)
      bridgeSubscribed = false
    }
  }
}

export function getSheetOpen(): boolean {
  return cachedSheetOpen
}

export function setSheetOpen(open: boolean) {
  if (cachedSheetOpen === open) return
  cachedSheetOpen = open
  notifyListeners()
}

export function openAppUpdateSheet() {
  cachedSheetOpen = true
  notifyListeners()
}

export function checkAppUpdate(manual: boolean) {
  const bridge = getShellBridge()
  bridge?.checkAppUpdate?.(manual)
}

export function startAppUpdateDownload() {
  const bridge = getShellBridge()
  bridge?.startAppUpdateDownload?.()
}

export function cancelAppUpdateDownload() {
  const bridge = getShellBridge()
  bridge?.cancelAppUpdateDownload?.()
}

export function installAppUpdate() {
  const bridge = getShellBridge()
  bridge?.installAppUpdate?.()
}

export function dismissAppUpdate(ignoreVersion: boolean) {
  cachedSheetOpen = false
  notifyListeners()
  const bridge = getShellBridge()
  bridge?.dismissAppUpdate?.(ignoreVersion)
}

export function openUpdateExternalUrl(url?: string) {
  const bridge = getShellBridge()
  bridge?.openUpdateExternalUrl?.(url ?? '')
}

export function isUpdateAvailableStatus(status: AppUpdateStatus | undefined): boolean {
  return (
    status === 'available' ||
    status === 'downloading' ||
    status === 'verifying' ||
    status === 'permission_required' ||
    status === 'ready_to_install'
  )
}

export function formatUpdateBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

export function parseUpdateNotes(notes: string): string[] {
  const normalized = String(notes ?? '')
    .replace(/\r/g, '')
    .trim()
  if (!normalized) return []
  const checksumIndex = normalized.indexOf(CHECKSUM_HEADING)
  const content = (checksumIndex >= 0 ? normalized.slice(0, checksumIndex) : normalized).trim()
  if (!content) return []
  return content
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith('#'))
    .map((line) => line.replace(/^[-*]\s+/, '').trim())
    .filter((line) => line.length > 0)
}

export function resetAppUpdateCacheForTest() {
  cachedSnapshot = null
  cachedSheetOpen = false
  listeners.clear()
  if (bridgeSubscribed && typeof window !== 'undefined') {
    window.removeEventListener(APP_UPDATE_EVENT, handleNativeEvent)
    window.removeEventListener(SHEET_OPEN_EVENT, handleSheetOpenEvent)
  }
  bridgeSubscribed = false
}

export function useAppUpdate() {
  const state = useSyncExternalStore(subscribeAppUpdate, getAppUpdateSnapshot, () => null)
  const sheetOpen = useSyncExternalStore(subscribeAppUpdate, getSheetOpen, () => false)
  return {
    supported: isAndroidShellUpdateSupported(),
    state,
    sheetOpen,
  }
}
