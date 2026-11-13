import type { KeyboardEvent } from 'react'

// Chat-style composer: Enter sends, Shift+Enter breaks the line, IME composition is left alone.
export function submitOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
  if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return
  event.preventDefault()
  event.currentTarget.form?.requestSubmit()
}
