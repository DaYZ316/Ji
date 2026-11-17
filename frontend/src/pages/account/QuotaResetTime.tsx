import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

export function QuotaResetTime({ value }: { value: string }) {
  const { t } = useTranslation('officialAi')
  const [now, setNow] = useState(Date.now)
  const timestamp = Date.parse(value)
  useEffect(() => {
    if (!Number.isFinite(timestamp)) return
    const update = () => {
      if (!document.hidden) setNow(Date.now())
    }
    update()
    const timer = setInterval(update, 30000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', update)
    }
  }, [timestamp])
  if (!Number.isFinite(timestamp)) return null
  const minutes = Math.max(0, Math.ceil((timestamp - now) / 60000))
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor(minutes / 60) % 24
  const text =
    minutes === 0
      ? t(($) => $.quota.resetPending)
      : days > 0
        ? t(($) => $.quota.resetDays, { days, hours })
        : hours > 0
          ? t(($) => $.quota.resetHours, { hours, minutes: minutes % 60 })
          : t(($) => $.quota.resetMinutes, { minutes })
  return <time dateTime={value}>{text}</time>
}
