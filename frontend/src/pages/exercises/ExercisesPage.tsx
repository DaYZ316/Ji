import { useSearchParams } from 'react-router'
import { Shell } from '@/shared/layout/Shell'
import { ExerciseBrowser } from '@/shared/exercises/ExerciseBrowser'

export function ExercisesPage() {
  const [params, setParams] = useSearchParams()
  return (
    <Shell wide>
      <ExerciseBrowser
        searchOnly
        params={params}
        onParamsChange={(next) => setParams(next, { preventScrollReset: true })}
      />
    </Shell>
  )
}
