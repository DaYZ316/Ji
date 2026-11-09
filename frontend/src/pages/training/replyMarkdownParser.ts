import { unified } from 'unified'
import remarkParse from 'remark-parse'
import remarkGfm from 'remark-gfm'
import remarkRehype from 'remark-rehype'
import remend from 'remend'
import { defaultUrlTransform } from 'react-markdown'
import { urlAttributes } from 'html-url-attributes'
import type { RootContent } from 'hast'
import type { ParseReply, ReplyNode, ReplyPatch } from './replyProtocol'

const processor = unified().use(remarkParse).use(remarkGfm).use(remarkRehype)
const sameList = (a: string[] | undefined, b: string[]) =>
  a?.length === b.length && a.every((id, i) => id === b[i])
const graphemes = new Intl.Segmenter('zh-CN', { granularity: 'grapheme' })

export function createReplyParser() {
  const documents = new Map<
    string,
    {
      nodes: Map<string, { signature: string; semantic: string; revision: number }>
      roots: string[]
      texts: string[]
      revision: number
    }
  >()
  return {
    drop(key: string) {
      documents.delete(key)
    },
    parse(request: ParseReply): ReplyPatch {
      if (request.reset) documents.delete(request.key)
      const source = request.streaming
        ? remend(request.text, { linkMode: 'text-only', katex: false })
        : request.text
      const tree = processor.runSync(processor.parse(source))
      const before = documents.get(request.key)
      const signatures = new Map<
        string,
        { signature: string; semantic: string; revision: number }
      >()
      const changed: ReplyNode[] = []
      const texts: string[] = []
      const ranges = new Map<string, { start: number; end: number }>()
      let plain = ''
      const save = (node: Omit<ReplyNode, 'revision'>) => {
        const previous = before?.nodes.get(node.id)
        const semantic = JSON.stringify([
          node.kind,
          node.tag,
          node.props,
          node.children,
          node.value,
          node.chunked,
        ])
        const revision = previous?.semantic === semantic ? previous.revision : request.revision
        const output = { ...node, revision }
        const signature = JSON.stringify(output)
        signatures.set(output.id, { signature, semantic, revision })
        ranges.set(output.id, { start: output.start, end: output.end })
        if (previous?.signature !== signature) changed.push(output)
      }
      const group = (children: string[], parent: string) => {
        const groups: string[] = []
        for (let i = 0; i < children.length; i += 64) {
          const ids = children.slice(i, i + 64),
            id = parent + '/group:' + i
          save({
            id,
            kind: 'group',
            tag: '',
            props: {},
            children: ids,
            value: '',
            start: ranges.get(ids[0])!.start,
            end: ranges.get(ids.at(-1)!)!.end,
          })
          groups.push(id)
        }
        return groups
      }
      const visit = (
        node: RootContent,
        parent: string,
        index: number,
        preformatted = false,
      ): string[] => {
        if (node.type !== 'element' && node.type !== 'text') return []
        if (node.type === 'element' && node.tagName === 'img') {
          const href = defaultUrlTransform(String(node.properties.src ?? ''))
          node = {
            ...node,
            tagName: 'a',
            properties: { href },
            children: [
              { type: 'text', value: String(node.properties.alt || href), position: node.position },
            ],
          }
        }
        const tag = node.type === 'element' ? node.tagName : '#text'
        const offset = node.position?.start.offset
        const id =
          offset === undefined ? parent + '/' + tag + ':' + index : offset + ':' + tag + ':' + index
        const start = plain.length
        if (node.type === 'text') {
          const ids: string[] = []
          const segments = graphemes.segment(node.value)
          for (let offset = 0; offset < node.value.length;) {
            const limit = Math.min(offset + 512, node.value.length)
            const end =
              limit === node.value.length ? limit : (segments.containing(limit)?.index ?? limit)
            const stop = end > offset ? end : segments.containing(offset)!.segment.length + offset
            const value = node.value.slice(offset, stop)
            const part = id + '@' + offset
            const from = plain.length
            plain += value
            texts.push(part)
            ids.push(part)
            save({
              id: part,
              kind: 'text',
              chunked: !preformatted && node.value.length > 1024,
              tag: '#text',
              props: {},
              children: [],
              value,
              start: from,
              end: plain.length,
            })
            offset = stop
          }
          return ids
        }
        const children: string[] = []
        const props = { ...node.properties }
        for (const [name, allowed] of Object.entries(urlAttributes))
          if ((allowed === null || allowed.includes(tag)) && Object.hasOwn(props, name))
            props[name] = defaultUrlTransform(String(props[name] ?? ''))
        node.children.forEach((child, i) => {
          children.push(...visit(child, id, i, preformatted || tag === 'pre' || tag === 'code'))
        })
        const output: Omit<ReplyNode, 'revision'> = {
          id,
          kind: node.type,
          tag,
          props,
          children: group(children, id),
          value: '',
          start,
          end: plain.length,
        }
        save(output)
        return [id]
      }
      const roots = group(
        tree.children.flatMap((node, i) => {
          return visit(node, 'root', i)
        }),
        'root',
      )
      documents.set(request.key, { nodes: signatures, roots, texts, revision: request.revision })
      return {
        type: 'patch',
        key: request.key,
        scope: request.scope,
        revision: request.revision,
        baseRevision: before?.revision ?? 0,
        sourceLength: request.text.length,
        nodes: changed,
        removed: before ? [...before.nodes.keys()].filter((id) => !signatures.has(id)) : [],
        ...(!sameList(before?.roots, roots) ? { roots } : {}),
        ...(!sameList(before?.texts, texts) ? { texts } : {}),
        plain,
      }
    },
  }
}
