import {
  cloneElement,
  Fragment,
  memo,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ComponentProps,
  type ReactNode,
} from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'
import { toJsxRuntime } from 'hast-util-to-jsx-runtime'
import type { Components } from 'hast-util-to-jsx-runtime'
import type { ReplyDocument } from './replyDocument'
import type { ReplyNode } from './replyProtocol'
import styles from './JioReply.module.css'

const components: Partial<Components> = {
  a: ({ href, children, ...rest }) =>
    href ? (
      <a {...rest} href={href} target="_blank" rel="noopener noreferrer">
        {children}
      </a>
    ) : (
      <span>{children}</span>
    ),
  table: ({ children, ...rest }: ComponentProps<'table'>) => (
    <div className={styles.tableScroll} tabIndex={0}>
      <table {...rest}>{children}</table>
    </div>
  ),
  img: ({ src, alt }) =>
    typeof src === 'string' && src ? (
      <a href={src} target="_blank" rel="noopener noreferrer">
        {alt || src}
      </a>
    ) : (
      <span>{alt}</span>
    ),
}
const runtime = { Fragment, jsx, jsxs, components, ignoreInvalidStyle: true }

export const ReplyTree = memo(function ReplyTree({
  document,
  roots,
}: {
  document: ReplyDocument
  roots: string[]
}) {
  return roots.map((id) => <NodeView key={id} document={document} id={id} />)
})

const NodeView = memo(function NodeView({ document, id }: { document: ReplyDocument; id: string }) {
  const subscribe = useCallback(
    (listener: () => void) => document.subscribeNode(id, listener),
    [document, id],
  )
  const get = useCallback(() => document.node(id), [document, id])
  const node = useSyncExternalStore(subscribe, get, get)
  if (!node) return null
  if (node.kind === 'group')
    return node.children.map((child) => <NodeView key={child} document={document} id={child} />)
  return node.kind === 'text' ? (
    <TextView document={document} node={node} />
  ) : (
    <ElementView document={document} node={node} />
  )
})

function ElementView({ document, node }: { document: ReplyDocument; node: ReplyNode }) {
  const bind = useCallback(
    (element: HTMLElement | null) => {
      if (element) return document.bindElement(node.id, element)
    },
    [document, node],
  )
  const shallow = toJsxRuntime(
    { type: 'element', tagName: node.tag, properties: node.props, children: [] },
    runtime,
  )
  const children: ReactNode[] = node.children.map((id) => (
    <NodeView key={id} document={document} id={id} />
  ))
  return cloneElement(shallow, { ref: bind }, ...children)
}

function TextView({ document, node }: { document: ReplyDocument; node: ReplyNode }) {
  const [initial] = useState(() => document.shown(node))
  const element = useRef<HTMLSpanElement>(null)
  const meaningful = !!node.value.trim()
  useLayoutEffect(() => {
    if (element.current) return document.bindText(node.id, element.current)
  }, [document, node.id, meaningful])
  return meaningful ? (
    <span ref={element} className={node.chunked ? styles.textChunk : undefined}>
      {initial}
    </span>
  ) : (
    node.value
  )
}
