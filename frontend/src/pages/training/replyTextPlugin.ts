import { createContext } from 'react'

export const ReplyWriting = createContext(false)
export const ReplyProgress = createContext<(() => void) | undefined>(undefined)

type TextNode = {
  type: string
  value?: string
  children?: TextNode[]
}

/** Give text runs a React boundary without changing Markdown's semantic elements. */
export function replyTextPlugin() {
  return (tree: TextNode) => {
    function wrap(parent: TextNode) {
      if (!parent.children) return
      parent.children = parent.children.map((node) => {
        // Keep structural whitespace directly under tables and lists as plain text.
        if (node.type === 'text' && node.value?.trim())
          return {
            type: 'element',
            tagName: 'span',
            properties: {},
            children: [node],
          }
        wrap(node)
        return node
      })
    }
    wrap(tree)
  }
}
