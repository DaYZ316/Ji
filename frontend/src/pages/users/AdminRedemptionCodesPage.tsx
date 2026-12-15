import { type FormEvent, useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { tierName } from '@/shared/account/labels'
import type { Tier } from '@/shared/api/account'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { AdminNavigation } from '@/shared/layout/AdminNavigation'
import { Shell } from '@/shared/layout/Shell'
import { date } from '@/shared/lib/date'
import { PULL_REFRESH_EVENT } from '@/shared/lib/pageRefresh'
import { AddIcon } from '@/shared/ui/AddIcon'
import { Button } from '@/shared/ui/Button'
import { ConfirmDialog } from '@/shared/ui/ConfirmDialog'
import { CopyIcon } from '@/shared/ui/CopyIcon'
import { FieldFeedback } from '@/shared/ui/FieldFeedback'
import { FloatingField } from '@/shared/ui/FloatingField'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { NumberField } from '@/shared/ui/NumberField'
import { Pagination } from '@/shared/ui/Pagination'
import { RefreshButton } from '@/shared/ui/RefreshButton'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import { SearchSelect } from '@/shared/ui/SearchSelect'
import { SegmentedControl } from '@/shared/ui/SegmentedControl'
import { ContentSkeleton } from '@/shared/ui/Skeleton'
import { useStartupTask } from '@/shared/ui/startup/useStartupTask'
import { Table } from '@/shared/ui/Table'
import { useToast } from '@/shared/ui/toast/toastContext'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import { Tooltip } from '@/shared/ui/tooltip/Tooltip'
import { useFieldErrors } from '@/shared/ui/useFieldErrors'
import { AdminOnly } from './AdminOnly'
import {
  type CreatedRedemptionCode,
  createRedemptionCodes,
  getRedemptionCodes,
  type RedemptionCodePage,
  type RedemptionCodeStatus,
  type RedemptionCodeView,
  revokeRedemptionCode,
} from './api'
import styles from './AdminRedemptionCodesPage.module.css'

type PaidTier = Exclude<Tier, 'FREE'>

const paidTiers: readonly PaidTier[] = ['MEMBER', 'PREMIUM', 'DIRECT']

export function AdminRedemptionCodesPage() {
  return (
    <Shell wide>
      <AdminOnly>
        <AdminNavigation />
        <RedemptionCodesContent />
      </AdminOnly>
    </Shell>
  )
}

function RedemptionCodesContent() {
  const { t } = useTranslation('users')
  const { t: commonText } = useTranslation('common')
  const { t: exerciseText } = useTranslation('exercises')
  const toast = useToast()
  const headingReveal = useReveal<HTMLDivElement>()
  const generatorReveal = useReveal<HTMLElement>()
  const listReveal = useReveal<HTMLElement>()

  const [tier, setTier] = useState<PaidTier>('MEMBER')
  const [durationDays, setDurationDays] = useState('30')
  const [count, setCount] = useState('5')
  const [batchNote, setBatchNote] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<ErrorDescription>()
  const [createdItems, setCreatedItems] = useState<CreatedRedemptionCode[]>([])
  const fieldErrors = useFieldErrors(['durationDays', 'count', 'batchNote'])
  useErrorNotification('admin-redemption-create', createError)

  const [statusFilter, setStatusFilter] = useState<RedemptionCodeStatus | ''>('')
  const [tierFilter, setTierFilter] = useState<PaidTier | ''>('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<RedemptionCodePage>()
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<ErrorDescription>()
  const [refreshRev, setRefreshRev] = useState(0)
  useStartupTask('admin-redemption-codes', !!data || !!listError)
  useErrorNotification('admin-redemption-list', listError)

  const [revokingItem, setRevokingItem] = useState<RedemptionCodeView | null>(null)
  const [revokingBusy, setRevokingBusy] = useState(false)
  const [revokeError, setRevokeError] = useState<ErrorDescription>()
  useErrorNotification('admin-redemption-revoke', revokeError)

  useEffect(() => {
    const onRefresh = () => {
      setLoading(true)
      setRefreshRev((value) => value + 1)
    }
    window.addEventListener(PULL_REFRESH_EVENT, onRefresh)
    return () => window.removeEventListener(PULL_REFRESH_EVENT, onRefresh)
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    getRedemptionCodes(
      {
        status: statusFilter,
        tier: tierFilter,
        page,
        size: 20,
      },
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setData(result)
          setListError(undefined)
        }
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setListError(describeError(error))
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false)
      })
    return () => controller.abort()
  }, [statusFilter, tierFilter, page, refreshRev])

  async function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (creating) return
    setCreateError(undefined)
    fieldErrors.clear()
    const parsedCount = Number.parseInt(count, 10)
    const parsedDays = tier === 'DIRECT' ? null : Number.parseInt(durationDays, 10)

    setCreating(true)
    try {
      const result = await createRedemptionCodes({
        tier,
        durationDays: parsedDays,
        count: parsedCount,
        batchNote: batchNote.trim() || undefined,
      })
      setCreatedItems(result.items)
      setPage(0)
      setLoading(true)
      setRefreshRev((value) => value + 1)
    } catch (error) {
      setCreateError(fieldErrors.accept(error))
    } finally {
      setCreating(false)
    }
  }

  async function handleCopyAll() {
    const text = createdItems.map((item) => item.code).join('\n')
    try {
      await navigator.clipboard.writeText(text)
      toast.show({
        id: 'redemption-codes-copied',
        tone: 'success',
        title: t(($) => $.redemptionCodes.copied),
      })
    } catch {
      toast.show({
        id: 'redemption-codes-copy-failed',
        tone: 'error',
        title: t(($) => $.redemptionCodes.copyFailed),
      })
    }
  }

  async function handleRevokeConfirm() {
    if (!revokingItem || revokingBusy) return
    const target = revokingItem
    setRevokingBusy(true)
    setRevokeError(undefined)
    try {
      await revokeRedemptionCode(target.id)
      setRevokingItem(null)
      setLoading(true)
      setRefreshRev((value) => value + 1)
      toast.show({
        id: 'redemption-code-revoked',
        tone: 'success',
        title: t(($) => $.redemptionCodes.revokeSuccess, { mask: target.codeMask }),
      })
    } catch (error) {
      setRevokeError(describeError(error))
    } finally {
      setRevokingBusy(false)
    }
  }

  const tableHead = (
    <thead>
      <tr>
        <th scope="col">{t(($) => $.redemptionCodes.codeMask)}</th>
        <th scope="col">{t(($) => $.tier)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.duration)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.status)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.note)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.redeemedBy)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.createdAt)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.actions)}</th>
      </tr>
    </thead>
  )

  return (
    <>
      <div ref={headingReveal} className={styles.heading}>
        <h1>{t(($) => $.redemptionCodes.title)}</h1>
        <Tooltip content={exerciseText(($) => $.refresh)} side="bottom">
          <RefreshButton
            variant="header"
            busy={loading}
            aria-label={exerciseText(($) => $.refresh)}
            onClick={() => {
              setLoading(true)
              setListError(undefined)
              setRefreshRev((value) => value + 1)
            }}
          />
        </Tooltip>
      </div>
      <p className={styles.intro}>{t(($) => $.redemptionCodes.description)}</p>

      <section
        ref={generatorReveal}
        className={styles.generatorPanel}
        aria-labelledby="redemption-generator-title"
      >
        <div className={styles.sectionHeader}>
          <h2 id="redemption-generator-title">{t(($) => $.redemptionCodes.generatorTitle)}</h2>
        </div>

        <form
          className={styles.generatorForm}
          onInvalidCapture={fieldErrors.onInvalid}
          onInputCapture={fieldErrors.onInput}
          onSubmit={(event) => void handleGenerate(event)}
        >
          <div className={styles.tierRow}>
            <span className={styles.tierLabel}>{t(($) => $.redemptionCodes.tier)}</span>
            <SegmentedControl
              label={t(($) => $.redemptionCodes.tier)}
              value={tier}
              options={paidTiers.map((value) => ({ value, label: tierName(value) }))}
              onChange={(value) => setTier(value as PaidTier)}
              variant="option"
            />
            {tier === 'DIRECT' && (
              <p className={styles.permanentNote}>{t(($) => $.redemptionCodes.durationPermanent)}</p>
            )}
          </div>

          <div className={styles.generatorFields}>
            {tier !== 'DIRECT' && (
              <div className={styles.field}>
                <NumberField
                  id="redemption-create-days"
                  label={t(($) => $.redemptionCodes.durationDays)}
                  unit={t(($) => $.redemptionCodes.daysUnit)}
                  picker={false}
                  min={1}
                  max={3650}
                  step={1}
                  required
                  value={durationDays}
                  onValueChange={(value) => {
                    setDurationDays(value)
                    fieldErrors.clear('durationDays')
                  }}
                  disabled={creating}
                  {...fieldErrors.props('durationDays')}
                />
                <FieldFeedback name="durationDays" error={fieldErrors.fields.durationDays} />
              </div>
            )}

            <div className={styles.field}>
              <NumberField
                id="redemption-create-count"
                label={t(($) => $.redemptionCodes.count)}
                unit={t(($) => $.redemptionCodes.countUnit)}
                picker={false}
                min={1}
                max={50}
                step={1}
                required
                value={count}
                onValueChange={(value) => {
                  setCount(value)
                  fieldErrors.clear('count')
                }}
                disabled={creating}
                {...fieldErrors.props('count')}
              />
              <FieldFeedback name="count" error={fieldErrors.fields.count} />
            </div>

            <div className={`${styles.field} ${styles.noteField}`}>
              <FloatingField label={t(($) => $.redemptionCodes.batchNote)}>
                <input
                  id="redemption-create-note"
                  type="text"
                  maxLength={200}
                  placeholder={t(($) => $.redemptionCodes.batchNotePlaceholder)}
                  {...fieldErrors.props('batchNote')}
                  value={batchNote}
                  onChange={(event) => {
                    setBatchNote(event.target.value)
                    fieldErrors.clear('batchNote')
                  }}
                  disabled={creating}
                />
              </FloatingField>
              <FieldFeedback name="batchNote" error={fieldErrors.fields.batchNote} />
            </div>
          </div>

          <div className={styles.generatorActions}>
            <LoadingButton
              type="submit"
              variant="primary"
              width="auto"
              busy={creating}
              busyLabel={t(($) => $.redemptionCodes.generating)}
            >
              <AddIcon />
              {t(($) => $.redemptionCodes.generate)}
            </LoadingButton>
          </div>
        </form>

        {createdItems.length > 0 && (
          <div className={styles.createdBox} role="region" aria-live="polite">
            <div className={styles.createdHeader}>
              <div>
                <h3>{t(($) => $.redemptionCodes.createdTitle, { count: createdItems.length })}</h3>
                <p className={styles.createdHint}>{t(($) => $.redemptionCodes.createdHint)}</p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                width="auto"
                className={styles.copyButton}
                onClick={() => void handleCopyAll()}
              >
                <CopyIcon />
                {t(($) => $.redemptionCodes.copyAll)}
              </Button>
            </div>
            <ul className={styles.createdList}>
              {createdItems.map((item) => (
                <li key={item.id} className={styles.createdItem}>
                  <code className={styles.createdCode}>{item.code}</code>
                  <span className={styles.createdMeta}>
                    {tierName(item.tier)}
                    {item.durationDays != null
                      ? ` · ${t(($) => $.redemptionCodes.durationDaysShort, { days: item.durationDays })}`
                      : ''}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section
        ref={listReveal}
        className={styles.list}
        aria-labelledby="redemption-list-title"
        aria-busy={loading}
      >
        <div className={styles.listHeading}>
          <h2 id="redemption-list-title">{t(($) => $.redemptionCodes.listTitle)}</h2>
          <span className={styles.count} role="status">
            {data ? t(($) => $.redemptionCodes.total, { count: data.totalElements }) : ''}
          </span>
        </div>

        <div className={styles.filters}>
          <div className={styles.filterField}>
            <FloatingField label={t(($) => $.redemptionCodes.statusFilter)}>
              <SearchSelect
                id="redemption-filter-status"
                value={statusFilter}
                onChange={(event) => {
                  setLoading(true)
                  setStatusFilter(event.target.value as RedemptionCodeStatus | '')
                  setPage(0)
                }}
              >
                <option value="">{t(($) => $.redemptionCodes.allStatuses)}</option>
                <option value="ACTIVE">{t(($) => $.redemptionCodes.statuses.ACTIVE)}</option>
                <option value="REDEEMED">{t(($) => $.redemptionCodes.statuses.REDEEMED)}</option>
                <option value="REVOKED">{t(($) => $.redemptionCodes.statuses.REVOKED)}</option>
              </SearchSelect>
            </FloatingField>
          </div>

          <div className={styles.filterField}>
            <FloatingField label={t(($) => $.redemptionCodes.tierFilter)}>
              <SearchSelect
                id="redemption-filter-tier"
                value={tierFilter}
                onChange={(event) => {
                  setLoading(true)
                  setTierFilter(event.target.value as PaidTier | '')
                  setPage(0)
                }}
              >
                <option value="">{t(($) => $.redemptionCodes.allTiers)}</option>
                <option value="MEMBER">{tierName('MEMBER')}</option>
                <option value="PREMIUM">{tierName('PREMIUM')}</option>
                <option value="DIRECT">{tierName('DIRECT')}</option>
              </SearchSelect>
            </FloatingField>
          </div>

          {(statusFilter || tierFilter) && (
            <Button
              variant="secondary"
              motion="rise"
              className={styles.reset}
              onClick={() => {
                setLoading(true)
                setStatusFilter('')
                setTierFilter('')
                setPage(0)
              }}
            >
              {commonText(($) => $.actions.reset)}
            </Button>
          )}
        </div>

        {!data && !listError && (
          <div className={styles.loading}>
            <Table label={t(($) => $.redemptionCodes.caption)}>{tableHead}</Table>
            <ContentSkeleton label={t(($) => $.redemptionCodes.loading)} variant="list" />
          </div>
        )}

        {data && data.items.length === 0 && (
          <p className={styles.state}>
            {page > 0 ? t(($) => $.redemptionCodes.outOfRange) : t(($) => $.redemptionCodes.empty)}
          </p>
        )}

        {data && data.items.length > 0 && (
          <Table label={t(($) => $.redemptionCodes.caption)}>
            {tableHead}
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td data-label={t(($) => $.redemptionCodes.codeMask)}>
                    <span className={styles.codeMask}>{item.codeMask}</span>
                  </td>
                  <td data-label={t(($) => $.tier)}>
                    <span className="tag">{tierName(item.tier)}</span>
                  </td>
                  <td className="numeric" data-label={t(($) => $.redemptionCodes.duration)}>
                    {item.durationDays != null
                      ? t(($) => $.redemptionCodes.durationDaysShort, { days: item.durationDays })
                      : t(($) => $.redemptionCodes.durationPermanent)}
                  </td>
                  <td data-label={t(($) => $.redemptionCodes.status)}>
                    <span className={styles.status} data-state={item.status}>
                      {t(($) => $.redemptionCodes.statuses[item.status])}
                    </span>
                  </td>
                  <td className={styles.noteCell} data-label={t(($) => $.redemptionCodes.note)}>
                    {item.batchNote || '—'}
                  </td>
                  <td data-label={t(($) => $.redemptionCodes.redeemedBy)}>
                    {item.redeemedByUsername ?? item.redeemedBy ?? '—'}
                  </td>
                  <td className="numeric" data-label={t(($) => $.redemptionCodes.createdAt)}>
                    {date(item.createdAt)}
                  </td>
                  <td>
                    {item.status === 'ACTIVE' ? (
                      <Button
                        variant="danger-soft"
                        size="sm"
                        width="compact"
                        className={styles.rowAction}
                        onClick={() => setRevokingItem(item)}
                      >
                        {t(($) => $.redemptionCodes.revoke)}
                      </Button>
                    ) : (
                      '—'
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}

        {data && (
          <Pagination
            className={styles.pagination}
            label={t(($) => $.redemptionCodes.pagination)}
            page={page}
            totalPages={data.totalPages}
            onPageChange={(next) => {
              setLoading(true)
              setPage(next)
            }}
            summary={t(($) => $.redemptionCodes.total, { count: data.totalElements })}
          />
        )}
      </section>

      <ConfirmDialog
        open={!!revokingItem}
        title={t(($) => $.redemptionCodes.revokeTitle)}
        description={
          revokingItem
            ? t(($) => $.redemptionCodes.revokeDescription, { mask: revokingItem.codeMask })
            : ''
        }
        confirmLabel={t(($) => $.redemptionCodes.revokeConfirm)}
        busyLabel={t(($) => $.redemptionCodes.revokeBusy)}
        intent="danger"
        busy={revokingBusy}
        onConfirm={() => void handleRevokeConfirm()}
        onCancel={() => {
          if (!revokingBusy) setRevokingItem(null)
        }}
      />
    </>
  )
}
