import { createContext } from 'react'
export const ReplyWriting = createContext(false)
export const ReplyProgress = createContext(undefined)
/** Give text runs a React boundary without changing Markdown's semantic elements. */
export function replyTextPlugin() {
  return (tree) => {
    function wrap(parent) {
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
