import { useId } from 'react'
import { useTranslation } from 'react-i18next'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import styles from './AgentTrustSelect.module.css'

export type AgentTrust = 'READ_ONLY' | 'CONFIRM' | 'TRUSTED'
const modes = ['READ_ONLY', 'CONFIRM', 'TRUSTED'] as const

export function AgentTrustSelect({
  value,
  disabled,
  onChange,
  account = false,
  pill = false,
}: {
  value: AgentTrust
  disabled: boolean
  onChange: (value: AgentTrust) => void
  account?: boolean
  /** Compact pill with the shared popup, used inside the message box. */
  pill?: boolean
}) {
  const { t } = useTranslation('jio')
  const selectId = useId()
  const label = t(($) => (account ? $.defaultTrust : $.trust))
  const options = modes.map((mode) => (
    <option key={mode} value={mode}>
      {t(($) => $.trustLevels[mode])}
    </option>
  ))
  if (pill)
    return (
      <SearchSelect
        className={styles.pill}
        popupClassName={styles.popup}
        trigger="button"
        aria-label={label}
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as AgentTrust)}
      >
        {options}
      </SearchSelect>
    )
  if (account)
    return (
      <div className={styles.account}>
        <label className={styles.accountLabel} htmlFor={selectId}>
          {label}
        </label>
        <SearchSelect
          id={selectId}
          className={styles.accountSelect}
          trigger="button"
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value as AgentTrust)}
        >
          {options}
        </SearchSelect>
      </div>
    )
  return (
    <label>
      <span>{label}</span>{' '}
      <select
        value={value}
        disabled={disabled}
        onChange={(event) => onChange(event.target.value as AgentTrust)}
      >
        {options}
      </select>
    </label>
  )
}
