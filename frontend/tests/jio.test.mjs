import assert from 'node:assert/strict'
import { mock, test } from 'node:test'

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

const { readSse } = await import('../src/shared/api/sse.ts')
const { readStreamEvent } = await import('../src/pages/training/jioApi.ts')

test('readSse dispatches named SSE events, fires activity callback on chunks, and decodes CRLF', async () => {
  const frames = [
    ': keepalive\r\n\r\n',
    'event: snapshot\r\ndata: {"task":{"id":"t1"},"entries":[],"totalPages":1,"tools":[]}\r\n\r\n',
    'event: text_delta\ndata: {"entryId":"e1","delta":"你好"}\n\n',
    'event: title_updated\ndata: {"taskId":"t1","title":"深蹲规划","titlePending":false}\n\n',
    'event: turn_done\ndata: {"operationId":"op1","version":2,"updatedAt":"2026-12-05T00:00:00Z"}\n\n',
  ]
  let activityCalls = 0
  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    start(controller) {
      for (const chunk of frames) controller.enqueue(encoder.encode(chunk))
      controller.close()
    },
  })

  const received = []
  await readSse(
    stream,
    (data, eventName) => {
      received.push(readStreamEvent(eventName, JSON.parse(data)))
    },
    () => {
      activityCalls++
    },
  )

  assert.equal(activityCalls, frames.length)
  assert.equal(received.length, 4)
  assert.deepEqual(
    received.map((e) => e?.type),
    ['snapshot', 'text_delta', 'title_updated', 'turn_done'],
  )
  assert.equal(received[1].data.delta, '你好')
  assert.equal(received[2].data.title, '深蹲规划')
  assert.equal(received[3].data.version, 2)
})
