import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { HomePage } from '@/pages/home/HomePage'
import { AuthPage } from '@/pages/account/AuthPage'
import { OAuthCompletePage } from '@/pages/account/OAuthCompletePage'
import { AccountPage } from '@/pages/account/AccountPage'
import { AccountHomePage } from '@/pages/account/AccountHomePage'
import { MembershipPage } from '@/pages/account/MembershipPage'
import { UsersPage } from '@/pages/users/UsersPage'
import { UserDetailPage } from '@/pages/users/UserDetailPage'
import { NotFoundPage } from '@/pages/not-found/NotFoundPage'
import { restoreSession } from '@/shared/api/client'
import { GlobalScrollbar } from '@/shared/ui/GlobalScrollbar'
import { PageTransition } from '@/shared/ui/PageTransition'
import { useAuth } from '@/shared/auth/useAuth'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { watchStartupAssets } from '@/shared/ui/startup/startupAssets'
import { CurrentUserProvider } from './providers/CurrentUserProvider'
import { Protected } from './routing/Protected'

const LoadingPreview = import.meta.env.DEV
  ? lazy(() =>
      import('@/pages/loading-preview/LoadingPreviewPage').then((module) => ({
        default: module.LoadingPreviewPage,
      })),
    )
  : null

export function App() {
  const auth = useAuth()
  useStartupTask('application', true)
  useStartupTask('session', auth.status !== 'loading')
  useEffect(watchStartupAssets, [])
  useErrorNotification('session', auth.status === 'error' ? auth.error : undefined, 'session')
  useEffect(() => {
    const controller = new AbortController()
    void restoreSession(controller.signal)
    return () => controller.abort()
  }, [])
  return (
    <BrowserRouter>
      <GlobalScrollbar />
      <PageTransition />
      <CurrentUserProvider>
        <Routes>
          {LoadingPreview && (
            <Route
              path="/__loading-preview"
              element={
                <Suspense fallback={null}>
                  <LoadingPreview />
                </Suspense>
              }
            />
          )}
          <Route path="/" element={<HomePage />} />
          <Route
            path="/home"
            element={
              <Protected>
                <AccountHomePage />
              </Protected>
            }
          />
          <Route
            path="/users"
            element={
              <Protected>
                <UsersPage />
              </Protected>
            }
          />
          <Route
            path="/users/:id"
            element={
              <Protected>
                <UserDetailPage />
              </Protected>
            }
          />
          <Route path="/login" element={<AuthPage key="login" mode="login" />} />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route path="/oauth/complete" element={<OAuthCompletePage />} />
          <Route
            path="/account"
            element={
              <Protected>
                <AccountPage />
              </Protected>
            }
          />
          <Route
            path="/membership"
            element={
              <Protected>
                <MembershipPage />
              </Protected>
            }
          />
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </CurrentUserProvider>
    </BrowserRouter>
  )
}
