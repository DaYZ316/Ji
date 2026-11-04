import { useEffect } from 'react'
import { useParams } from 'react-router'
import { Shell } from '@/shared/layout/Shell'
import { ExerciseDetail } from '@/shared/exercises/ExerciseDetail'
import { trackExerciseDetail } from './cardZoom'
import { ExerciseAdminGuard } from './ExerciseAdminGuard'

export function ExerciseDetailPage({ admin = false }: { admin?: boolean }) {
  const { id = '' } = useParams()
  useEffect(() => trackExerciseDetail(id), [id])
  const content = <ExerciseDetail key={id + String(admin)} id={id} admin={admin} />
  return <Shell wide>{admin ? <ExerciseAdminGuard>{content}</ExerciseAdminGuard> : content}</Shell>
}
