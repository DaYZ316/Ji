import { Component, type ReactNode } from 'react'
import { Shell } from '@/shared/layout/Shell'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'

export function RouteLoading({
  hideMobileNavigation = false,
}: {
  hideMobileNavigation?: boolean
}) {
  useStartupTask('route-module', false)
  return (
    <Shell wide hideMobileNavigation={hideMobileNavigation} disablePullToRefresh>
      {null}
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
