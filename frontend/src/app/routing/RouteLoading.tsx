import { Component, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Shell } from '@/shared/layout/Shell'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'

export function RouteLoading({
  variant = 'details',
  hideMobileNavigation = variant === 'editor',
}: {
  variant?: 'details' | 'list' | 'editor'
  hideMobileNavigation?: boolean
}) {
  const { t } = useTranslation('startup')
  useStartupTask('route-module', false)
  return (
    <Shell wide hideMobileNavigation={hideMobileNavigation} disablePullToRefresh>
      <ContentSkeleton label={t(($) => $.loading)} variant={variant} />
    </Shell>
  )
}

const routeError = { kind: 'local', key: 'request' } as const

function RouteFailure() {
  useStartupTask('route-module', true)
  useErrorNotification('route-module', routeError)
  return (
    <Shell wide disablePullToRefresh>
      {null}
    </Shell>
  )
}

export class RouteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    return this.state.failed ? <RouteFailure /> : this.props.children
  }
}
