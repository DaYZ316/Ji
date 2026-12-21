import { lazy, Suspense, useEffect } from 'react'
import { BrowserRouter, Navigate, Outlet, Route, useLocation } from 'react-router'
import { HomePage } from '@/pages/home/HomePage'
import { AuthPage } from '@/pages/account/AuthPage'
import { WelcomeProfilePage } from '@/pages/account/WelcomeProfilePage'
import { OAuthCompletePage } from '@/pages/account/OAuthCompletePage'
import { ProfilePage } from '@/pages/account/ProfilePage'
import { AccountPage } from '@/pages/account/AccountPage'
import { AiConnectionPage } from '@/pages/account/AiConnectionPage'
import { OfficialAiPage } from '@/pages/account/OfficialAiPage'
import { AdminOnly } from '@/pages/users/AdminOnly'
import { AiUsagePage } from '@/pages/account/AiUsagePage'
import { AiPointsPage } from '@/pages/account/AiPointsPage'
import { AccountHomePage } from '@/pages/account/AccountHomePage'
import { MembershipPage } from '@/pages/account/MembershipPage'
import { UsersPage } from '@/pages/users/UsersPage'
import { UserDetailPage } from '@/pages/users/UserDetailPage'
import { AdminRedemptionCodesPage } from '@/pages/users/AdminRedemptionCodesPage'
import { FlywayPage } from '@/pages/users/FlywayPage'
import { FlywayDetailPage } from '@/pages/users/FlywayDetailPage'
import { NotFoundPage } from '@/pages/not-found/NotFoundPage'
import { restoreSession } from '@/shared/api/client'
import { MobileNavigation } from '@/shared/layout/MobileNavigation'
import { AppUpdateSheet } from '@/shared/ui/AppUpdateSheet'
import { GlobalScrollbar } from '@/shared/ui/GlobalScrollbar'
import { PageExitConfirmHost } from '@/shared/ui/PageExitConfirmHost'
import { PageTransition } from '@/shared/ui/PageTransition'
import { useAuth } from '@/shared/auth/useAuth'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { watchStartupAssets } from '@/shared/ui/startup/startupAssets'
import { legacyHistoryLocation } from '@/pages/training/historyCalendar'
import { ApplicationProviders } from './providers/JioProvider'
import { Protected } from './routing/Protected'
import { RouteErrorBoundary, RouteLoading } from './routing/RouteLoading'

const ExercisesPage = lazy(() =>
  import('@/pages/exercises/ExercisesPage').then((module) => ({ default: module.ExercisesPage })),
)
const TrainingPage = lazy(() =>
  import('@/pages/training/TrainingPage').then((module) => ({ default: module.TrainingPage })),
)
const JioPage = lazy(() =>
  import('@/pages/training/JioPage').then((module) => ({ default: module.JioPage })),
)
const JioMemoriesPage = lazy(() =>
  import('@/pages/training/JioMemoriesPage').then((module) => ({
    default: module.JioMemoriesPage,
  })),
)
const PlanEditorPage = lazy(() =>
  import('@/pages/training/PlanEditorPage').then((module) => ({ default: module.PlanEditorPage })),
)
const AiPlanGuidePage = lazy(() =>
  import('@/pages/training/AiPlanGuidePage').then((module) => ({
    default: module.AiPlanGuidePage,
  })),
)
const PlanReadingPage = lazy(() =>
  import('@/pages/training/PlanReadingPage').then((module) => ({
    default: module.PlanReadingPage,
  })),
)
const WorkoutPage = lazy(() =>
  import('@/pages/training/WorkoutPage').then((module) => ({ default: module.WorkoutPage })),
)
const ExerciseSourcePage = lazy(() =>
  import('@/pages/exercises/ExerciseSourcePage').then((module) => ({
    default: module.ExerciseSourcePage,
  })),
)
const AdminExercisesPage = lazy(() =>
  import('@/pages/exercises/AdminExercisesPage').then((module) => ({
    default: module.AdminExercisesPage,
  })),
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
const NutritionPage = lazy(() =>
  import('@/pages/nutrition/NutritionPage').then((module) => ({ default: module.NutritionPage })),
)
const ProgressPage = lazy(() =>
  import('@/pages/progress/ProgressPage').then((module) => ({ default: module.ProgressPage })),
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

function LegacyTrainingHistoryRedirect() {
  const { search } = useLocation()
  return <Navigate to={legacyHistoryLocation(search)} replace />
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
      <PageExitConfirmHost />
      <ApplicationProviders>
        <PageTransition
          layout={
            <>
              <Outlet />
              <MobileNavigation />
            </>
          }
        >
          <Route
            path="/ai"
            element={
              <Protected>
                <Suspense fallback={<RouteLoading />}>
                  <JioPage />
                </Suspense>
              </Protected>
            }
          />
          <Route
            path="/ai/tasks/:id"
            element={
              <Protected>
                <Suspense fallback={<RouteLoading />}>
                  <JioPage />
                </Suspense>
              </Protected>
            }
          />
          <Route
            path="/ai/memories"
            element={
              <Protected>
                <Suspense fallback={<RouteLoading />}>
                  <JioMemoriesPage />
                </Suspense>
              </Protected>
            }
          />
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
            path="/admin/flyway"
            element={
              <Protected>
                <FlywayPage />
              </Protected>
            }
          />
          <Route
            path="/admin/flyway/:id"
            element={
              <Protected>
                <FlywayDetailPage />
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
            path="/training"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading />}>
                    <TrainingPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/training/plans/new"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading hideMobileNavigation />}>
                    <PlanEditorPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/training/plans/ai"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading hideMobileNavigation />}>
                    <AiPlanGuidePage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/training/plans/:id/read"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading hideMobileNavigation />}>
                    <PlanReadingPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/training/plans/:id"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading hideMobileNavigation />}>
                    <PlanEditorPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/training/workouts/:id"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading hideMobileNavigation />}>
                    <WorkoutPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/training/history"
            element={
              <Protected>
                <LegacyTrainingHistoryRedirect />
              </Protected>
            }
          />
          <Route
            path="/exercises/:id/source"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading />}>
                    <ExerciseSourcePage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/nutrition"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading />}>
                    <NutritionPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/progress"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading />}>
                    <ProgressPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/exercises"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading />}>
                    <ExercisesPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/exercises/new"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading hideMobileNavigation />}>
                    <ExerciseEditorPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/exercises/:id"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading />}>
                    <ExerciseDetailPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/exercises/:id/edit"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading hideMobileNavigation />}>
                    <ExerciseEditorPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/admin/exercises"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading />}>
                    <AdminExercisesPage />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/admin/exercises/new"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading hideMobileNavigation />}>
                    <ExerciseEditorPage admin />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/admin/exercises/:id"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading />}>
                    <ExerciseDetailPage admin />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route
            path="/admin/exercises/:id/edit"
            element={
              <Protected>
                <RouteErrorBoundary>
                  <Suspense fallback={<RouteLoading hideMobileNavigation />}>
                    <ExerciseEditorPage admin />
                  </Suspense>
                </RouteErrorBoundary>
              </Protected>
            }
          />
          <Route path="/register" element={<AuthPage key="register" mode="register" />} />
          <Route path="/oauth/complete" element={<LegacyOAuthRedirect />} />
          <Route path="/welcome" element={<WelcomePage />} />
          <Route
            path="/profile"
            element={
              <Protected>
                <ProfilePage />
              </Protected>
            }
          />
          <Route path="/settings" element={<Navigate to="/account" replace />} />
          <Route
            path="/admin/ai"
            element={
              <Protected>
                <AdminOnly>
                  <OfficialAiPage />
                </AdminOnly>
              </Protected>
            }
          />
          <Route
            path="/admin/ai/connections/new"
            element={
              <Protected>
                <AdminOnly>
                  <AiConnectionPage official />
                </AdminOnly>
              </Protected>
            }
          />
          <Route
            path="/admin/redemption-codes"
            element={
              <Protected>
                <AdminOnly>
                  <AdminRedemptionCodesPage />
                </AdminOnly>
              </Protected>
            }
          />
          <Route
            path="/admin/ai/connections/:id"
            element={
              <Protected>
                <AdminOnly>
                  <AiConnectionPage official />
                </AdminOnly>
              </Protected>
            }
          />
          <Route
            path="/admin/redemption-codes"
            element={
              <Protected>
                <AdminOnly>
                  <AdminRedemptionCodesPage />
                </AdminOnly>
              </Protected>
            }
          />
          <Route
            path="/account"
            element={
              <Protected>
                <AccountPage />
              </Protected>
            }
          />
          <Route
            path="/account/ai/connections/new"
            element={
              <Protected>
                <AiConnectionPage />
              </Protected>
            }
          />
          <Route
            path="/account/ai/usage"
            element={
              <Protected>
                <AiUsagePage />
              </Protected>
            }
          />
          <Route
            path="/account/ai/points"
            element={
              <Protected>
                <AiPointsPage />
              </Protected>
            }
          />
          <Route
            path="/account/ai/connections/:id"
            element={
              <Protected>
                <AiConnectionPage />
              </Protected>
            }
          />
          <Route path="/pricing" element={<MembershipPage />} />
          <Route path="/membership" element={<MembershipPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </PageTransition>
        <AppUpdateSheet />
      </ApplicationProviders>
    </BrowserRouter>
  )
}
