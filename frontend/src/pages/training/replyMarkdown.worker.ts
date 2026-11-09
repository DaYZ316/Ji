import { createReplyParser } from './replyMarkdownParser'
import type { ReplyWorkerRequest, ReplyWorkerResult } from './replyProtocol'

const parser = createReplyParser()
self.onmessage = (event: MessageEvent<ReplyWorkerRequest>) => {
  const request = event.data
  if (request.type === 'drop') {
    parser.drop(request.key)
    return
  }
  let result: ReplyWorkerResult
  try {
    result = parser.parse(request)
  } catch {
    result = { type: 'error', key: request.key, scope: request.scope, revision: request.revision }
  }
  self.postMessage(result)
}
