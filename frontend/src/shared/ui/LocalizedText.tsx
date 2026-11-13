import type { ReactNode } from 'react'
import type { FlatNamespace, TFunction } from 'i18next'
import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'

// The component translates when rendered, including while an existing notification is open.
// Literal-namespace overloads keep contextual typing narrow; a single generic signature makes
// TypeScript instantiate every namespace's key union and fail with TS2590 as resources grow.
export function LocalizedText(props: LocalizedProps<'auth'>): ReactNode
export function LocalizedText(props: LocalizedProps<'account'>): ReactNode
export function LocalizedText(props: LocalizedProps<'accountFeedback'>): ReactNode
export function LocalizedText(props: LocalizedProps<'ai'>): ReactNode
export function LocalizedText(props: LocalizedProps<'common'>): ReactNode
export function LocalizedText(props: LocalizedProps<'exercises'>): ReactNode
export function LocalizedText(props: LocalizedProps<'exercisesFeedback'>): ReactNode
export function LocalizedText(props: LocalizedProps<'home'>): ReactNode
export function LocalizedText(props: LocalizedProps<'jio'>): ReactNode
export function LocalizedText(props: LocalizedProps<'notFound'>): ReactNode
export function LocalizedText(props: LocalizedProps<'startup'>): ReactNode
export function LocalizedText(props: LocalizedProps<'training'>): ReactNode
export function LocalizedText(props: LocalizedProps<'users'>): ReactNode
export function LocalizedText(props: LocalizedProps<'usersFeedback'>): ReactNode
export function LocalizedText(props: LocalizedProps<'welcome'>): ReactNode
export function LocalizedText(props: unknown) {
  const { ns, children } = props as {
    ns: FlatNamespace
    children: (t: unknown) => ReactNode
  }
  const { t } = useTranslation(ns)
  return <span lang={getLocale()}>{children(t)}</span>
}

type LocalizedProps<Ns extends FlatNamespace> = {
  ns: Ns
  children: (t: TFunction<Ns>) => ReactNode
}
