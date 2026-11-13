import { escapedCaret, escapedTilde } from './markdownStream'

type Node = {
  type: string
  tagName?: string
  value?: string
  properties?: Record<string, unknown>
  children?: Node[]
}

const htmlTags = new Set(['details', 'summary', 'sup', 'sub', 'mark', 'kbd', 'br'])

export function remarkRestoreEscapes() {
  return (tree: Node) => {
    function walk(node: Node) {
      if (node.type === 'text' && node.value)
        node.value = node.value.replaceAll(escapedCaret, '^').replaceAll(escapedTilde, '~')
      node.children?.forEach(walk)
    }
    walk(tree)
  }
}

/** Only the explicitly supported model HTML reaches rehype-raw; attributes never do. */
export function remarkSafeHtml() {
  return (tree: Node) => {
    function walk(node: Node) {
      if (node.type === 'html' && node.value) {
        node.value = node.value.replace(
          /<(\/?)([a-z][\w-]*)(?:"[^"]*"|'[^']*'|[^'">])*?>/gi,
          (tag: string, closing: string, name: string) =>
            htmlTags.has(name.toLowerCase())
              ? `<${closing}${name.toLowerCase()}>`
              : tag.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'),
        )
      }
      node.children?.forEach(walk)
    }
    walk(tree)
  }
}

/** Also scope the fixed footnote-label ID emitted by remark-rehype. */
export function rehypeFootnoteScope({ prefix }: { prefix: string }) {
  return (tree: Node) => {
    function walk(node: Node) {
      const props = node.properties
      if (props) {
        if (props.id === 'footnote-label') props.id = prefix + 'footnote-label'
        if (props.ariaDescribedBy === 'footnote-label')
          props.ariaDescribedBy = prefix + 'footnote-label'
        if (Array.isArray(props.ariaDescribedBy))
          props.ariaDescribedBy = props.ariaDescribedBy.map((id: unknown) =>
            id === 'footnote-label' ? prefix + id : id,
          )
      }
      node.children?.forEach(walk)
    }
    walk(tree)
  }
}
