import type { JSX as ReactJSX } from 'react'

// hast-util-to-jsx-runtime 2 uses the global JSX contract; React 19 scopes it to React.
declare global {
  namespace JSX {
    type Element = ReactJSX.Element
    type ElementClass = ReactJSX.ElementClass
    type IntrinsicElements = ReactJSX.IntrinsicElements
  }
}
