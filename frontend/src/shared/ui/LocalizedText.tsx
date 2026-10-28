import type { ReactNode } from 'react'
import type { FlatNamespace } from 'i18next'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'

// The component translates when rendered, including while an existing notification is open.
export function LocalizedText<Ns extends FlatNamespace>({
  ns,
  children,
}: {
  ns: Ns
  children: (t: ReturnType<typeof useTranslation<Ns>>['t']) => ReactNode
}) {
  const { t } = useTranslation(ns)
  return <span lang={getLocale()}>{children(t)}</span>
}
