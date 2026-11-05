import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  isAgentOrigin,
  performAgentNavigation,
  registerAgentOrigin,
} from '../src/shared/jio/agentOrigins.ts'

test('restored history cannot navigate without an in-memory originating request', () => {
  let opened = 0
  assert.equal(isAgentOrigin('restored'), false)
  assert.equal(
    performAgentNavigation('restored', 'old-call', true, true, () => {
      opened++
      return true
    }),
    undefined,
  )
  assert.equal(opened, 0)
})
test('only an active visible initiating page executes a navigation, exactly once', () => {
  registerAgentOrigin('active-turn')
  let opened = 0
  const open = () => {
    opened++
    return true
  }
  assert.equal(performAgentNavigation('active-turn', 'active-call', false, true, open), undefined)
  assert.equal(performAgentNavigation('active-turn', 'active-call', true, false, open), undefined)
  assert.equal(performAgentNavigation('active-turn', 'active-call', true, true, open), 'SUCCEEDED')
  assert.equal(performAgentNavigation('active-turn', 'active-call', true, true, open), undefined)
  assert.equal(opened, 1)
})
test('unsaved-content cancellation and navigation failure produce truthful results without replay', () => {
  registerAgentOrigin('cancel-turn')
  assert.equal(
    performAgentNavigation('cancel-turn', 'cancel-call', true, true, () => false),
    'CANCELLED',
  )
  assert.equal(
    performAgentNavigation('cancel-turn', 'cancel-call', true, true, () => true),
    undefined,
  )
  assert.equal(
    performAgentNavigation('cancel-turn', 'failed-call', true, true, () => {
      throw new Error('router failed')
    }),
    'UNAVAILABLE',
  )
})
