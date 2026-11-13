import {useState} from 'react'
import {ExerciseBrowser} from './ExerciseBrowser'
import type {ExerciseChoice} from './catalog'

export function ExercisePicker({
                                 onSelect,
                                 disabled = false,
                               }: {
  onSelect: (choice: ExerciseChoice) => void
  disabled?: boolean
}) {
  const [params, setParams] = useState(() => new URLSearchParams())
  return (
    <ExerciseBrowser
      params={params}
      onParamsChange={setParams}
      onSelect={onSelect}
      disabled={disabled}
    />
  )
}
