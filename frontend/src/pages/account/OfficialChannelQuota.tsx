import { useTranslation } from 'react-i18next'
import { Button } from '@/shared/ui/Button'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { date } from '@/shared/lib/date'
import type { QuotaView } from './aiUsage'
import { QuotaRefreshIcon } from './QuotaRefreshIcon'
import { QuotaResetTime } from './QuotaResetTime'
import styles from './OfficialAiPage.module.css'

export function OfficialChannelQuota({
  id,
  name,
  view,
  busy,
  onRefresh,
}: {
  id: string
  name: string
  view: QuotaView | null | undefined
  busy: boolean
  onRefresh: (id: string) => void
}) {
  const { t } = useTranslation('officialAi')
  const { t: ai } = useTranslation('ai')
  const status = view?.status
  const statusText =
    status === 'AUTH_FAILED'
      ? ai(($) => $.usagePage.quota.authFailed)
      : status === 'NO_SUBSCRIPTION'
        ? ai(($) => $.usagePage.quota.noSubscription)
        : status === 'UNSUPPORTED'
          ? ai(($) => $.usagePage.quota.unsupported)
          : status === 'CONSOLE_AUTH_REQUIRED'
            ? ai(($) => $.usagePage.quota.consoleAuth)
            : ai(($) => $.usagePage.quota.unavailable)
  const windows = view?.windows ?? []
  const balances = view?.balances ?? []
  function label(key: string, fallback: string | null) {
    if (key === '5h') return ai(($) => $.usagePage.quota.window['5h'])
    if (key === 'weekly') return ai(($) => $.usagePage.quota.window.weekly)
    if (key === 'monthly') return ai(($) => $.usagePage.quota.window.monthly)
    if (key === 'rolling') return ai(($) => $.usagePage.quota.window.rolling)
    if (key === 'mcp') return ai(($) => $.usagePage.quota.window.mcp)
    return fallback ?? key
  }
  return (
    <section
      className={styles.quota}
      aria-label={t(($) => $.quota.channel, { name })}
      aria-busy={busy}
    >
      <div className={styles.quotaHeading}>
        <strong>{t(($) => $.quota.title)}</strong>
        <Tooltip
          content={
            busy ? ai(($) => $.usagePage.quota.refreshing) : ai(($) => $.usagePage.quota.refresh)
          }
        >
          <Button
            className={styles.refresh}
            disabled={busy}
            aria-busy={busy}
            aria-label={t(($) => $.quota.refresh, { name })}
            onClick={() => onRefresh(id)}
          >
            <QuotaRefreshIcon busy={busy} />
          </Button>
        </Tooltip>
      </div>
      {view === undefined ? (
        <p className={styles.hint}>{ai(($) => $.usagePage.quota.loading)}</p>
      ) : (
        status !== 'OK' && <p className={styles.hint}>{statusText}</p>
      )}
      {windows.map((window) => (
        <div
          className={styles.quotaWindow}
          key={window.key + ':' + (window.model ?? '')}
          data-low={
            (window.remainingPercent !== null && window.remainingPercent <= 20) || undefined
          }
        >
          <div className={styles.quotaReading}>
            <span>{label(window.key, window.label)}</span>
            <strong>
              {window.unlimited
                ? ai(($) => $.usagePage.quota.unlimited)
                : window.remainingPercent === null
                  ? ai(($) => $.usagePage.quota.unknown)
                  : t(($) => $.quota.remaining, {
                      percent: Math.round(window.remainingPercent * 10) / 10,
                    })}
            </strong>
          </div>
          {!window.unlimited && window.remainingPercent !== null && (
            <progress
              className={styles.meter}
              max={100}
              value={window.remainingPercent}
              aria-label={label(window.key, window.label)}
            />
          )}
          {window.model && <p className={styles.hint}>{window.model}</p>}
          {window.resetsAt && (
            <p className={styles.hint}>
              <QuotaResetTime value={window.resetsAt} />
            </p>
          )}
        </div>
      ))}
      {balances.map((balance) => (
        <div key={balance.currency} className={styles.quotaWindow}>
          <div className={styles.quotaReading}>
            <span>{t(($) => $.quota.balance)}</span>
            <strong>
              {balance.remaining} {balance.currency}
            </strong>
          </div>
          {balance.granted !== null && (
            <p className={styles.hint}>
              {t(($) => $.quota.granted, { amount: balance.granted, currency: balance.currency })}
            </p>
          )}
          {balance.paid !== null && (
            <p className={styles.hint}>
              {t(($) => $.quota.paid, { amount: balance.paid, currency: balance.currency })}
            </p>
          )}
        </div>
      ))}
      {view?.stale && <p className={styles.hint}>{ai(($) => $.usagePage.quota.stale)}</p>}
      {view?.checkedAt && (windows.length > 0 || balances.length > 0) && (
        <p className={styles.hint}>
          {ai(($) => $.usagePage.quota.updated, { time: date(view.checkedAt) })}
        </p>
      )}
      {view?.consoleUrl && (
        <a className={styles.consoleLink} href={view.consoleUrl} target="_blank" rel="noreferrer">
          {ai(($) => $.usagePage.quota.consoleEntry)}
        </a>
      )}
    </section>
  )
}
