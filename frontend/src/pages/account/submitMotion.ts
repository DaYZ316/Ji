import type { FocusEvent, PointerEvent } from 'react'

// 复用 Welcome 主提交按钮的指针来源扩散与双箭头接替
export function setSubmitOrigin(event: PointerEvent<HTMLButtonElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  event.currentTarget.style.setProperty('--submit-hover-x', `${event.clientX - rect.left}px`)
  event.currentTarget.style.setProperty('--submit-hover-y', `${event.clientY - rect.top}px`)
}

export function centerSubmitOrigin(event: FocusEvent<HTMLButtonElement>) {
  if (!event.currentTarget.matches(':focus-visible')) return
  event.currentTarget.style.setProperty('--submit-hover-x', '50%')
  event.currentTarget.style.setProperty('--submit-hover-y', '50%')
}
