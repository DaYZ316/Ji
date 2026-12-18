import assert from 'node:assert/strict'
import { mock, test } from 'node:test'
import { registerHooks } from 'node:module'
import * as React from 'react'

registerHooks({
  load(url, context, nextLoad) {
    const { pathname } = new URL(url)
    if (pathname.endsWith('.module.css'))
      return { format: 'module', shortCircuit: true, source: 'export default {}' }
    if (pathname.endsWith('/ArrowIcon.tsx'))
      return {
        format: 'module',
        shortCircuit: true,
        source: 'export function ArrowIcon() { return null }',
      }
    return nextLoad(url, context)
  },
})

let closed = 0
let displayModeChanges = []
mock.module('../src/shared/api/client.ts', {
  namedExports: {
    ApiError: class extends Error {},
    describeError: () => ({ kind: 'local', key: 'unavailable' }),
    getAuthState: () => ({ status: 'ready' }),
    subscribeAuth: () => () => {},
    requestJson: async () => ({}),
    requestBlob: async () => new Blob(),
    requestEvents: async () => {},
  },
})
mock.module('../src/shared/jio/context.ts', {
  namedExports: {
    useJio: () => ({
      displayMode: 'expanded',
      close: () => {
        closed++
      },
      setDisplayMode: (mode) => {
        displayModeChanges.push(mode)
      },
    }),
  },
})
mock.module('react-router', {
  namedExports: {
    Link: (props) => React.createElement('a', props, props.children),
  },
})
mock.module('react-i18next', {
  namedExports: {
    useTranslation: () => ({
      t: (select) => select({ toolOpen: '打开页面' }),
    }),
  },
})

const { ChatToolActions } = await import('../src/pages/training/ChatToolActions.tsx')

function findAll(node, predicate, acc = []) {
  if (!React.isValidElement(node)) return acc
  if (predicate(node)) acc.push(node)
  for (const child of React.Children.toArray(node.props.children)) findAll(child, predicate, acc)
  return acc
}

test('ChatToolActions renders inline navigation links strictly from succeeded navigate tools', () => {
  globalThis.window = {
    matchMedia: () => ({ matches: false }),
  }
  closed = 0
  displayModeChanges = []

  const tools = [
    {
      id: 't1',
      operationId: 'op-1',
      name: 'plan_create',
      state: 'SUCCEEDED',
      arguments: {},
      result: { status: 'SUCCEEDED', data: { id: 'p1', destination: '/ignored' } },
      revision: 1,
      createdAt: '2026-12-05T00:00:01Z',
    },
    {
      id: 't2',
      operationId: 'op-1',
      name: 'navigate',
      state: 'FAILED',
      arguments: {},
      result: { status: 'ERROR', data: { destination: '/failed' } },
      revision: 1,
      createdAt: '2026-12-05T00:00:02Z',
    },
    {
      id: 't3',
      operationId: 'op-1',
      name: 'navigate',
      state: 'SUCCEEDED',
      arguments: {},
      result: {
        status: 'SUCCEEDED',
        data: { destination: '/training/plans/p1/read', target: 'PLAN', label: '查看上肢计划' },
      },
      revision: 1,
      createdAt: '2026-12-05T00:00:03Z',
    },
  ]

  const tree = ChatToolActions({ tools })
  const links = findAll(tree, (n) => typeof n.props?.to === 'string')
  assert.equal(links.length, 1)
  assert.equal(links[0].props.to, '/training/plans/p1/read')
  assert.ok(JSON.stringify(links[0].props.children).includes('查看上肢计划'))

  links[0].props.onClick()
  assert.equal(closed, 1)
  assert.deepEqual(displayModeChanges, [])

  links[0].props.onClick({ button: 0, ctrlKey: true, defaultPrevented: false })
  assert.equal(closed, 1)

  assert.equal(ChatToolActions({ tools: tools.slice(0, 2) }), null)
})
