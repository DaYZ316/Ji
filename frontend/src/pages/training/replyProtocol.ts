import type { Properties } from 'hast'

export type ReplyNode = {
  id: string
  revision: number
  chunked?: boolean
  kind: 'element' | 'text' | 'group'
  tag: string
  props: Properties
  children: string[]
  value: string
  start: number
  end: number
}
export type ParseReply = {
  type: 'parse'
  key: string
  scope: string
  revision: number
  text: string
  streaming: boolean
  reset?: boolean
}
export type ReplyPatch = {
  type: 'patch'
  key: string
  scope: string
  revision: number
  baseRevision: number
  sourceLength: number
  nodes: ReplyNode[]
  removed: string[]
  roots?: string[]
  texts?: string[]
  plain: string
}
export type ReplyWorkerRequest = ParseReply | { type: 'drop'; key: string }
export type ReplyWorkerResult =
  | ReplyPatch
  | {
      type: 'error'
      key: string
      scope: string
      revision: number
    }
