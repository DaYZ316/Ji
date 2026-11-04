import { useSearchParams } from 'react-router'
import { Shell } from '@/shared/layout/Shell'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { ExerciseBrowser } from '@/shared/exercises/ExerciseBrowser'
import { ExerciseAdminGuard } from './ExerciseAdminGuard'

export function AdminExercisesPage() {
  const [params, setParams] = useSearchParams()
  return (
    <Shell wide>
      <ExerciseAdminGuard>
        <AdminNavigation />
        <ExerciseBrowser
          admin
          params={params}
          onParamsChange={(next) => setParams(next, { preventScrollReset: true })}
        />
      </ExerciseAdminGuard>
    </Shell>
  )
}
