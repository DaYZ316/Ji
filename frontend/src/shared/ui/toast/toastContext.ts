import { createContext, useContext } from 'react'
import type { createToastStore, ErrorToastOptions } from './toastStore'

export type ToastApi = Pick<
  ReturnType<typeof createToastStore>,
  'show' | 'update' | 'dismiss' | 'clear'
> & {
  showError: (options: ErrorToastOptions) => string
}
export const ToastContext = createContext<ToastApi | null>(null)

export function useToast() {
  const toast = useContext(ToastContext)
  if (!toast) throw new Error('useToast requires ToastProvider')
  return toast
}
