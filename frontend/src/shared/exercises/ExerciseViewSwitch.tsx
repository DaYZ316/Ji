import { useTranslation } from 'react-i18next'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'

function viewIcon(path: string) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={path} />
    </svg>
  )
}

const officialIcon = viewIcon(
  'M12 6.5c-2.5-2-5.5-2.5-9-1.5v13c3.5-1 6.5-.5 9 1.5 2.5-2 5.5-2.5 9-1.5V5c-3.5-1-6.5-.5-9 1.5Zm0 0v13',
)
const favoritesIcon = viewIcon(
  'M7.5 3.75h9a1.75 1.75 0 0 1 1.75 1.75v14.75L12 16.5l-6.25 3.75V5.5A1.75 1.75 0 0 1 7.5 3.75Zm1.75 3.75h5.5',
)
const personalIcon = viewIcon(
  'M15.5 7.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0ZM4.5 20v-1.5a4 4 0 0 1 4-4h7a4 4 0 0 1 4 4V20',
)

export function ExerciseViewSwitch({
  value,
  onChange,
}: {
  value: string
  onChange: (value: string) => void
}) {
  const { t } = useTranslation('exercises')
  const { t: trainingText } = useTranslation('training')

  return (
    <SegmentedControl
      label={t(($) => $.title)}
      value={value}
      options={[
        { value: 'OFFICIAL', label: trainingText(($) => $.sourceOfficial), icon: officialIcon },
        { value: 'FAVORITES', label: t(($) => $.favorites), icon: favoritesIcon },
        { value: 'MINE', label: trainingText(($) => $.sourceMine), icon: personalIcon },
      ]}
      onChange={onChange}
    />
  )
}
