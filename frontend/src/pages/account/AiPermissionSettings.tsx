import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { AiPermissionsPanel } from '@/shared/jio/AiPermissionsPanel'
import { DisclosureLabel } from '@/shared/ui/DisclosureLabel'
import disclosureStyles from '@/shared/ui/DisclosureLabel.module.css'
import styles from './AiOutputSettings.module.css'

export function AiPermissionSettings() {
  const { t } = useTranslation('jio')
  const [open, setOpen] = useState(false)

  return (
    <section className={styles.disclosure}>
      <button
        type="button"
        className={disclosureStyles.trigger}
        aria-expanded={open}
        aria-controls="ai-permission-options"
        onClick={() => setOpen(!open)}
      >
        <DisclosureLabel>{t(($) => $.permissions.title)}</DisclosureLabel>
      </button>
      <div
        className={styles.reveal}
        data-open={open || undefined}
        id="ai-permission-options"
        inert={!open}
      >
        <div className={styles.revealBody}>
          <p className={styles.intro}>{t(($) => $.permissions.intro)}</p>
          <AiPermissionsPanel idPrefix="account-ai" />
        </div>
      </div>
    </section>
  )
}
