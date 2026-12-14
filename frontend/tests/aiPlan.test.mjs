import assert from 'node:assert/strict'
import { test } from 'node:test'

globalThis.BroadcastChannel = undefined
Object.defineProperty(navigator, 'locks', { value: undefined, configurable: true })
if (!globalThis.window) {
  globalThis.window = new EventTarget()
}

const cache = await import('../src/shared/api/queryCache.ts')
const { ApiError } = await import('../src/shared/api/errors.ts')
const aiPlan = await import('../src/shared/account/aiPlan.ts')

const samplePlan = {
  tier: 'PREMIUM',
  aiEnabled: true,
  officialEnabled: true,
  byokEnabled: true,
  usesPoints: true,
  admin: false,
  totalPoints: 10050,
  baseRemainingPoints: 10000,
  baseTotalPoints: 10000,
  dailyRemainingPoints: 50,
  dailyGrantPoints: 50,
  dailyTtlDays: 7,
  nextDailyExpiryAt: null,
  monthlyPoints: 10000,
  usedPoints: 0,
  periodStart: '2026-12-01T00:00:00Z',
  periodEnd: '2027-01-01T00:00:00Z',
  fastAiEnabled: true,
  freeDailyFastLimit: 0,
  freeDailyFastUsed: 0,
  freeDailyResetsAt: '2026-12-15T16:00:00Z',
  fastFixedPoints: 1,
  dailyClaimedToday: true,
  dailyClaimable: false,
}

test('syncAiPlanCache and announceAiPlanRefresh update queryCache and notify subscribers', () => {
  cache.clearQueryCache()
  const received = []
  const unsubscribe = aiPlan.subscribeAiPlan((next) => received.push(next))
  try {
    aiPlan.syncAiPlanCache(samplePlan)
    const cached = cache.readQuery('/api/v1/ai/plan')
    assert.equal(cached?.fresh, true)
    assert.deepEqual(cached?.data, samplePlan)
    assert.equal(received.length, 1)
    assert.deepEqual(received[0], samplePlan)

    aiPlan.announceAiPlanRefresh()
    const afterInvalidate = cache.readQuery('/api/v1/ai/plan')
    assert.equal(afterInvalidate?.fresh, false)
    assert.equal(received.length, 2)
    assert.equal(received[1], undefined)
  } finally {
    unsubscribe()
  }
})

test('isRetryableAiPlanError retries transient failures but not auth/client errors', () => {
  assert.equal(aiPlan.isRetryableAiPlanError(new Error('network')), true)
  assert.equal(aiPlan.isRetryableAiPlanError(new ApiError(503, {})), true)
  assert.equal(aiPlan.isRetryableAiPlanError(new ApiError(429, {})), true)
  assert.equal(aiPlan.isRetryableAiPlanError(new ApiError(408, {})), true)
  assert.equal(aiPlan.isRetryableAiPlanError(new ApiError(401, {})), false)
  assert.equal(aiPlan.isRetryableAiPlanError(new ApiError(403, {})), false)
  assert.equal(aiPlan.isRetryableAiPlanError(new ApiError(404, {})), false)
  assert.equal(aiPlan.isRetryableAiPlanError(new DOMException('Aborted', 'AbortError')), false)
})
