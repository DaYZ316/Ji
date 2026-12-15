import { type FormEvent, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { tierName } from '@/shared/account/labels'
import type { Tier } from '@/shared/api/account'
import { describeError } from '@/shared/api/client'
import type { ErrorDescription } from '@/shared/api/errors'
import { formatNumber } from '@/shared/i18n/format'
import { getLocale } from '@/shared/i18n/i18n'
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
  type CreatedPointCode,
  type CreatedRedemptionCode,
  createPointCodes,
  createRedemptionCodes,
  getPointCodes,
  getRedemptionCodes,
  type PointCodePage,
  type PointCodeView,
  type RedemptionCodePage,
  type RedemptionCodeStatus,
  type RedemptionCodeView,
  revokePointCode,
  revokeRedemptionCode,
} from './api'
import styles from './AdminRedemptionCodesPage.module.css'

type PaidTier = Exclude<Tier, 'FREE'>
type CodeKind = 'membership' | 'points'

const paidTiers: readonly PaidTier[] = ['MEMBER', 'PREMIUM', 'DIRECT']
const POINT_PRESETS = [3000, 10000, 30000] as const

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
  const locale = getLocale()
  const toast = useToast()
  const headingReveal = useReveal<HTMLDivElement>()
  const generatorReveal = useReveal<HTMLElement>()
  const listReveal = useReveal<HTMLElement>()

  const [codeKind, setCodeKind] = useState<CodeKind>('membership')
  const [tier, setTier] = useState<PaidTier>('MEMBER')
  const [durationDays, setDurationDays] = useState('30')
  const [pointsAmount, setPointsAmount] = useState('10000')
  const [count, setCount] = useState('5')
  const [batchNote, setBatchNote] = useState('')
  const [creating, setCreating] = useState(false)
  const [createError, setCreateError] = useState<ErrorDescription>()
  const [createdItems, setCreatedItems] = useState<CreatedRedemptionCode[]>([])
  const [createdPointItems, setCreatedPointItems] = useState<CreatedPointCode[]>([])
  const fieldErrors = useFieldErrors(['durationDays', 'points', 'count', 'batchNote'])
  useErrorNotification('admin-redemption-create', createError)

  const [statusFilter, setStatusFilter] = useState<RedemptionCodeStatus | ''>('')
  const [tierFilter, setTierFilter] = useState<PaidTier | ''>('')
  const [page, setPage] = useState(0)
  const [data, setData] = useState<RedemptionCodePage>()
  const [pointData, setPointData] = useState<PointCodePage>()
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState<ErrorDescription>()
  const [refreshRev, setRefreshRev] = useState(0)
  useStartupTask(
    'admin-redemption-codes',
    codeKind === 'membership' ? !!data || !!listError : !!pointData || !!listError,
  )
  useErrorNotification('admin-redemption-list', listError)

  const [revokingItem, setRevokingItem] = useState<RedemptionCodeView | PointCodeView | null>(null)
  const [revokingBusy, setRevokingBusy] = useState(false)
  const [revokeError, setRevokeError] = useState<ErrorDescription>()
  useErrorNotification('admin-redemption-revoke', revokeError)

  const [copiedCodeId, setCopiedCodeId] = useState<string | null>(null)
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)

  useEffect(() => {
    return () => {
      clearTimeout(copyTimerRef.current)
    }
  }, [])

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
    if (codeKind === 'membership') {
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
    } else {
      getPointCodes(
        {
          status: statusFilter,
          page,
          size: 20,
        },
        controller.signal,
      )
        .then((result) => {
          if (!controller.signal.aborted) {
            setPointData(result)
            setListError(undefined)
          }
        })
        .catch((error: unknown) => {
          if (!controller.signal.aborted) setListError(describeError(error))
        })
        .finally(() => {
          if (!controller.signal.aborted) setLoading(false)
        })
    }
    return () => controller.abort()
  }, [codeKind, statusFilter, tierFilter, page, refreshRev])

  function handleKindChange(nextKind: CodeKind) {
    if (nextKind === codeKind || creating) return
    setCodeKind(nextKind)
    setCreateError(undefined)
    setListError(undefined)
    fieldErrors.clear()
    setPage(0)
    setLoading(true)
  }

  async function handleGenerate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (creating) return
    setCreateError(undefined)
    fieldErrors.clear()
    const parsedCount = Number.parseInt(count, 10)

    setCreating(true)
    try {
      if (codeKind === 'membership') {
        const parsedDays = tier === 'DIRECT' ? null : Number.parseInt(durationDays, 10)
        const result = await createRedemptionCodes({
          tier,
          durationDays: parsedDays,
          count: parsedCount,
          batchNote: batchNote.trim() || undefined,
        })
        setCreatedItems(result.items)
      } else {
        const parsedPoints = Number.parseInt(pointsAmount, 10)
        const result = await createPointCodes({
          points: parsedPoints,
          count: parsedCount,
          batchNote: batchNote.trim() || undefined,
        })
        setCreatedPointItems(result.items)
      }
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
    const text = (codeKind === 'membership' ? createdItems : createdPointItems)
      .map((item) => item.code)
      .join('\n')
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

  async function handleCopyCode(id: string, code: string, mask: string) {
    try {
      await navigator.clipboard.writeText(code)
      setCopiedCodeId(id)
      clearTimeout(copyTimerRef.current)
      copyTimerRef.current = setTimeout(() => setCopiedCodeId(null), 1600)
      toast.show({
        id: 'redemption-code-copied',
        tone: 'success',
        title: t(($) => $.redemptionCodes.copiedOne, { mask }),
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
      if (codeKind === 'membership') {
        await revokeRedemptionCode(target.id)
      } else {
        await revokePointCode(target.id)
      }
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

  const membershipTableHead = (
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

  const pointTableHead = (
    <thead>
      <tr>
        <th scope="col">{t(($) => $.redemptionCodes.codeMask)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.pointAmountColumn)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.status)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.note)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.redeemedBy)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.createdAt)}</th>
        <th scope="col">{t(($) => $.redemptionCodes.actions)}</th>
      </tr>
    </thead>
  )

  const activeCreatedCount =
    codeKind === 'membership' ? createdItems.length : createdPointItems.length
  const activePageData = codeKind === 'membership' ? data : pointData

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

      <div className={styles.kindBar}>
        <SegmentedControl
          label={t(($) => $.redemptionCodes.kindLabel)}
          value={codeKind}
          options={[
            { value: 'membership', label: t(($) => $.redemptionCodes.kindMembership) },
            { value: 'points', label: t(($) => $.redemptionCodes.kindPoints) },
          ]}
          onChange={(value) => handleKindChange(value as CodeKind)}
          variant="option"
        />
      </div>

      <section
        ref={generatorReveal}
        className={styles.generatorPanel}
        aria-labelledby="redemption-generator-title"
      >
        <div className={styles.sectionHeader}>
          <h2 id="redemption-generator-title">
            {codeKind === 'membership'
              ? t(($) => $.redemptionCodes.generatorTitle)
              : t(($) => $.redemptionCodes.pointsGeneratorTitle)}
          </h2>
        </div>

        <form
          className={styles.generatorForm}
          onInvalidCapture={fieldErrors.onInvalid}
          onInputCapture={fieldErrors.onInput}
          onSubmit={(event) => void handleGenerate(event)}
        >
          {codeKind === 'membership' ? (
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
                <p className={styles.permanentNote}>
                  {t(($) => $.redemptionCodes.durationPermanent)}
                </p>
              )}
            </div>
          ) : (
            <div className={styles.tierRow}>
              <span className={styles.tierLabel}>{t(($) => $.redemptionCodes.pointPresets)}</span>
              <div className={styles.presetRow}>
                {POINT_PRESETS.map((preset) => (
                  <Button
                    key={preset}
                    type="button"
                    size="sm"
                    width="auto"
                    variant={pointsAmount === String(preset) ? 'primary' : 'secondary'}
                    disabled={creating}
                    onClick={() => {
                      setPointsAmount(String(preset))
                      fieldErrors.clear('points')
                    }}
                  >
                    +{formatNumber(preset, locale)}
                  </Button>
                ))}
              </div>
            </div>
          )}

          <div className={styles.generatorFields}>
            {codeKind === 'membership' ? (
              tier !== 'DIRECT' && (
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
              )
            ) : (
              <div className={styles.field}>
                <NumberField
                  id="redemption-create-points"
                  label={t(($) => $.redemptionCodes.pointAmount)}
                  unit={t(($) => $.redemptionCodes.pointsUnit)}
                  picker={false}
                  min={100}
                  max={1000000}
                  step={100}
                  required
                  value={pointsAmount}
                  onValueChange={(value) => {
                    setPointsAmount(value)
                    fieldErrors.clear('points')
                  }}
                  disabled={creating}
                  {...fieldErrors.props('points')}
                />
                <FieldFeedback name="points" error={fieldErrors.fields.points} />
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

        {activeCreatedCount > 0 && (
          <div className={styles.createdBox} role="region" aria-live="polite">
            <div className={styles.createdHeader}>
              <div>
                <h3>{t(($) => $.redemptionCodes.createdTitle, { count: activeCreatedCount })}</h3>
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
              {codeKind === 'membership'
                ? createdItems.map((item) => (
                    <li key={item.id} className={styles.createdItem}>
                      <code className={styles.createdCode}>{item.code}</code>
                      <span className={styles.createdMeta}>
                        {tierName(item.tier)}
                        {item.durationDays != null
                          ? ` · ${t(($) => $.redemptionCodes.durationDaysShort, { days: item.durationDays })}`
                          : ''}
                      </span>
                    </li>
                  ))
                : createdPointItems.map((item) => (
                    <li key={item.id} className={styles.createdItem}>
                      <code className={styles.createdCode}>{item.code}</code>
                      <span className={styles.createdMeta}>
                        +{formatNumber(item.points, locale)}{' '}
                        {t(($) => $.redemptionCodes.pointsUnit)}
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
            {activePageData
              ? t(($) => $.redemptionCodes.total, { count: activePageData.totalElements })
              : ''}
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

          {codeKind === 'membership' && (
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
          )}

          {(statusFilter || (codeKind === 'membership' && tierFilter)) && (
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

        {!activePageData && !listError && (
          <div className={styles.loading}>
            <Table label={t(($) => $.redemptionCodes.caption)}>
              {codeKind === 'membership' ? membershipTableHead : pointTableHead}
            </Table>
            <ContentSkeleton label={t(($) => $.redemptionCodes.loading)} variant="list" />
          </div>
        )}

        {activePageData && activePageData.items.length === 0 && (
          <p className={styles.state}>
            {page > 0 ? t(($) => $.redemptionCodes.outOfRange) : t(($) => $.redemptionCodes.empty)}
          </p>
        )}

        {codeKind === 'membership' && data && data.items.length > 0 && (
          <Table label={t(($) => $.redemptionCodes.caption)}>
            {membershipTableHead}
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td data-label={t(($) => $.redemptionCodes.codeMask)}>
                    <CodeMaskCell
                      code={item.code}
                      codeMask={item.codeMask}
                      copied={copiedCodeId === item.id}
                      onCopy={(code) => void handleCopyCode(item.id, code, item.codeMask)}
                    />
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

        {codeKind === 'points' && pointData && pointData.items.length > 0 && (
          <Table label={t(($) => $.redemptionCodes.pointsCaption)}>
            {pointTableHead}
            <tbody>
              {pointData.items.map((item) => (
                <tr key={item.id}>
                  <td data-label={t(($) => $.redemptionCodes.codeMask)}>
                    <CodeMaskCell
                      code={item.code}
                      codeMask={item.codeMask}
                      copied={copiedCodeId === item.id}
                      onCopy={(code) => void handleCopyCode(item.id, code, item.codeMask)}
                    />
                  </td>
                  <td
                    className="numeric"
                    data-label={t(($) => $.redemptionCodes.pointAmountColumn)}
                  >
                    +{formatNumber(item.points, locale)} {t(($) => $.redemptionCodes.pointsUnit)}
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

        {activePageData && (
          <Pagination
            className={styles.pagination}
            label={t(($) => $.redemptionCodes.pagination)}
            page={page}
            totalPages={activePageData.totalPages}
            onPageChange={(next) => {
              setLoading(true)
              setPage(next)
            }}
            summary={t(($) => $.redemptionCodes.total, { count: activePageData.totalElements })}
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

function CodeMaskCell({
  code,
  codeMask,
  copied,
  onCopy,
}: {
  code: string | null
  codeMask: string
  copied: boolean
  onCopy: (code: string) => void
}) {
  const { t } = useTranslation('users')

  return (
    <span className={styles.codeCell}>
      <span className={styles.codeMask}>{codeMask}</span>
      {code ? (
        <Tooltip
          content={
            copied ? t(($) => $.redemptionCodes.copiedSingle) : t(($) => $.redemptionCodes.copyOne)
          }
        >
          <Button
            variant="secondary"
            shape="circle"
            size="sm"
            className={styles.codeCopyButton}
            aria-label={t(($) => $.redemptionCodes.copyOneAria, { mask: codeMask })}
            onClick={() => onCopy(code)}
          >
            <CopyIcon />
          </Button>
        </Tooltip>
      ) : (
        <Tooltip content={t(($) => $.redemptionCodes.copyUnavailable)}>
          <span className={styles.disabledCopyWrap}>
            <Button
              variant="secondary"
              shape="circle"
              size="sm"
              disabled
              className={styles.codeCopyButton}
              aria-label={t(($) => $.redemptionCodes.copyUnavailable)}
            >
              <CopyIcon />
            </Button>
          </span>
        </Tooltip>
      )}
    </span>
  )
}
