import { useTranslation } from 'react-i18next'
export type AgentTrust = 'READ_ONLY' | 'CONFIRM' | 'TRUSTED'
export function AgentTrustSelect({
  value,
  disabled,
  onChange,
  account = false,
}: {
  value: AgentTrust
  disabled: boolean
  onChange: (value: AgentTrust) => void
  account?: boolean
}) {
  const { t } = useTranslation('jio')
  return (
    <label>
      <span>{t(($) => (account ? $.defaultTrust : $.trust))}</span>{' '}
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as AgentTrust)}
      >
        {(['READ_ONLY', 'CONFIRM', 'TRUSTED'] as const).map((mode) => (
          <option key={mode} value={mode}>
            {t(($) => $.trustLevels[mode])}
          </option>
        ))}
      </select>
    </label>
  )
}
