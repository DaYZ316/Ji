import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router'
import { HomePage } from '@/pages/home/HomePage'
import { AuthPage } from '@/pages/account/AuthPage'
import { WelcomeProfilePage } from '@/pages/account/WelcomeProfilePage'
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
import { useCurrentUser } from '@/shared/auth/currentUser'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { watchStartupAssets } from '@/shared/ui/startup/startupAssets'
import { CurrentUserProvider } from './providers/CurrentUserProvider'
import { Protected } from './routing/Protected'

const ExercisesPage = lazy(() =>
  import('@/pages/exercises/ExercisesPage').then((module) => ({ default: module.ExercisesPage })),
)
const ExerciseDetailPage = lazy(() =>
  import('@/pages/exercises/ExerciseDetailPage').then((module) => ({
    default: module.ExerciseDetailPage,
  })),
)
const ExerciseEditorPage = lazy(() =>
  import('@/pages/exercises/ExerciseEditorPage').then((module) => ({
    default: module.ExerciseEditorPage,
  })),
)

const LoadingPreview = import.meta.env.DEV
  ? lazy(() =>
      import('@/pages/loading-preview/LoadingPreviewPage').then((module) => ({
        default: module.LoadingPreviewPage,
      })),
    )
  : null

function LegacyOAuthRedirect() {
  const location = useLocation()
  return <Navigate to={'/welcome' + location.search} replace />
}
function PublicHome() {
  const auth = useAuth()
  const { user } = useCurrentUser()
  const location = useLocation()
  if (auth.status === 'ready' && user && user.onboardingStep !== 'COMPLETED') {
    const step = user.onboardingStep === 'BODY' ? 'body' : 'identity'
    return (
      <Navigate
        to={
          '/welcome?step=' +
          step +
          '&returnTo=' +
          encodeURIComponent('/' + location.search + location.hash)
        }
        replace
      />
    )
  }
  return <HomePage />
}
function WelcomePage() {
  const location = useLocation()
  const step = new URLSearchParams(location.search).get('step')
  return step === 'identity' || step === 'body' ? (
    <Protected allowOnboarding>
      <WelcomeProfilePage />
    </Protected>
  ) : (
    <OAuthCompletePage />
  )
}

export function App() {
  const auth = useAuth()
  useStartupTask('application', true)
  useStartupTask('session', auth.status !== 'loading')
  useEffect(watchStartupAssets, [])
  useErrorNotification('session', auth.status === 'error' ? auth.error : undefined)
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
          <Route path="/" element={<PublicHome />} />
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
          <Route
            path="/exercises"
            element={
              <Protected>
                <Suspense fallback={null}>
                  <ExercisesPage />
                </Suspense>
              </Protected>
            }
          />
          <Route
            path="/exercises/new"
            element={
              <Protected>
                <Suspense fallback={null}>
                  <ExerciseEditorPage />
                </Suspense>
              </Protected>
            }
          />
          <Route
            path="/exercises/:id"
            element={
              <Protected>
                <Suspense fallback={null}>
                  <ExerciseDetailPage />
                </Suspense>
              </Protected>
            }
          />
          <Route
            path="/exercises/:id/edit"
            element={
              <Protected>
                <Suspense fallback={null}>
                  <ExerciseEditorPage />
                </Suspense>
              </Protected>
            }
          />
          <Route
            path="/admin/exercises"
            element={
              <Protected>
                <Suspense fallback={null}>
                  <ExercisesPage admin />
                </Suspense>
              </Protected>
            }
          />
          <Route
            path="/admin/exercises/new"
            element={
              <Protected>
                <Suspense fallback={null}>
                  <ExerciseEditorPage admin />
                </Suspense>
              </Protected>
            }
          />
          <Route
            path="/admin/exercises/:id"
            element={
              <Protected>
                <Suspense fallback={null}>
                  <ExerciseDetailPage admin />
                </Suspense>
              </Protected>
            }
          />
          <Route
            path="/admin/exercises/:id/edit"
            element={
              <Protected>
                <Suspense fallback={null}>
                  <ExerciseEditorPage admin />
                </Suspense>
              </Protected>
            }
          />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route path="/oauth/complete" element={<LegacyOAuthRedirect />} />
          <Route path="/welcome" element={<WelcomePage />} />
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
