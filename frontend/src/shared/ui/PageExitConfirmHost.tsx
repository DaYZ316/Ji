import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router'
import {
  clearPageExitConfirmation,
  usePageExitConfirmation,
} from '@/shared/lib/usePageExitWarning'
import { ConfirmDialog } from './ConfirmDialog'

export function PageExitConfirmHost() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const request = usePageExitConfirmation()

  function handleConfirm() {
    if (!request.open || !request.href) return
    const targetHref = request.href
    clearPageExitConfirmation()
    const url = new URL(targetHref)
    if (url.origin === location.origin) {
      void navigate(url.pathname + url.search + url.hash)
    } else {
      window.location.assign(targetHref)
    }
  }

  return (
    <ConfirmDialog
      open={request.open}
      title={t(($) => $.leaveWarning.title)}
      description={request.message}
      confirmLabel={t(($) => $.leaveWarning.confirm)}
      cancelLabel={t(($) => $.picker.cancel)}
      onCancel={clearPageExitConfirmation}
      onConfirm={handleConfirm}
    />
  )
}
