import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  APP_UPDATE_EVENT,
  formatUpdateBytes,
  getAppUpdateSnapshot,
  getAppVersionInfo,
  isAndroidShellUpdateSupported,
  isUpdateAvailableStatus,
  parseUpdateNotes,
  resetAppUpdateCacheForTest,
  subscribeAppUpdate,
} from '../src/shared/lib/appUpdate.ts'

test('returns safe defaults when not running inside Android shell', () => {
  const prevWindow = globalThis.window
  globalThis.window = new EventTarget()
  try {
    resetAppUpdateCacheForTest()
    assert.equal(isAndroidShellUpdateSupported(), false)
    assert.equal(getAppVersionInfo(), null)
    assert.equal(getAppUpdateSnapshot(), null)
  } finally {
    globalThis.window = prevWindow
  }
})

test('subscribes to native update events and parses version info', () => {
  const prevWindow = globalThis.window
  const target = new EventTarget()
  target.JiShell = {
    getAppVersionInfo: () =>
      JSON.stringify({
        versionName: '0.5.7',
        versionCode: 5070,
        isDebug: false,
        updateSupported: true,
      }),
    getAppUpdateState: () =>
      JSON.stringify({
        status: 'idle',
        currentVersion: '0.5.7',
        currentVersionCode: 5070,
        latestVersion: '',
        progress: 0,
      }),
    checkAppUpdate: () => {},
  }
  globalThis.window = target
  try {
    resetAppUpdateCacheForTest()
    assert.equal(isAndroidShellUpdateSupported(), true)
    assert.deepEqual(getAppVersionInfo(), {
      versionName: '0.5.7',
      versionCode: 5070,
      isDebug: false,
      updateSupported: true,
    })

    let notified = 0
    const unsubscribe = subscribeAppUpdate(() => {
      notified += 1
    })
    assert.equal(getAppUpdateSnapshot()?.status, 'idle')

    target.dispatchEvent(
      new CustomEvent(APP_UPDATE_EVENT, {
        detail: {
          status: 'available',
          currentVersion: '0.5.7',
          currentVersionCode: 5070,
          latestVersion: '0.5.8',
          progress: 0,
          promptVisible: true,
        },
      }),
    )
    assert.equal(notified, 1)
    assert.equal(getAppUpdateSnapshot()?.status, 'available')
    assert.equal(getAppUpdateSnapshot()?.latestVersion, '0.5.8')
    assert.equal(isUpdateAvailableStatus(getAppUpdateSnapshot()?.status), true)
    unsubscribe()
  } finally {
    resetAppUpdateCacheForTest()
    globalThis.window = prevWindow
  }
})

test('formats bytes and parses release notes without checksum footer', () => {
  assert.equal(formatUpdateBytes(0), '0 B')
  assert.equal(formatUpdateBytes(512), '512 B')
  assert.equal(formatUpdateBytes(2048), '2 KB')
  assert.equal(formatUpdateBytes(2.6 * 1024 * 1024), '2.6 MB')

  const notes = parseUpdateNotes(
    '### 更新内容\n- 修复熄屏提醒延迟\n* 优化耳机输出\n\n### 安装包校验\n- SHA-256: abc',
  )
  assert.deepEqual(notes, ['修复熄屏提醒延迟', '优化耳机输出'])
  assert.deepEqual(parseUpdateNotes(''), [])
})
