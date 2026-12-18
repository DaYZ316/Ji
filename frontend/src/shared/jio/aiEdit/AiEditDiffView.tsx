import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import type { AiEditDiffItem, AiEditDiffKind } from './api'
import styles from './AiEditDialog.module.css'

const KIND_ORDER: AiEditDiffKind[] = ['CHANGED', 'ADDED', 'REMOVED']

type ParsedDetail =
  | { kind: 'changed'; tag: string | null; before: string; after: string }
  | { kind: 'added'; tag: string | null; text: string }
  | { kind: 'removed'; tag: string | null; text: string }
  | { kind: 'plain'; tag: string | null; text: string }

function parseDetailRow(raw: string): ParsedDetail {
  const prefixMatch = raw.match(/^(第\s*\d+\s*组|Set\s*#\d+)[：:]\s*(.+)$/)
  const tag = prefixMatch ? prefixMatch[1] : null
  const body = (prefixMatch ? prefixMatch[2] : raw).trim()

  const arrowIdx = body.indexOf(' → ')
  if (arrowIdx > 0) {
    const before = body.slice(0, arrowIdx).trim()
    const after = body.slice(arrowIdx + 3).trim()
    if (before && after) {
      return { kind: 'changed', tag, before, after }
    }
  }

  if (body.startsWith('+ ')) {
    return { kind: 'added', tag, text: body.slice(2).trim() }
  }

  if (body.startsWith('- ')) {
    return { kind: 'removed', tag, text: body.slice(2).trim() }
  }

  return { kind: 'plain', tag, text: body }
}

function DiffKindGlyph({ kind }: { kind: AiEditDiffKind }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === 'ADDED' ? (
        <path d="M12 5v14M5 12h14" />
      ) : kind === 'REMOVED' ? (
        <path d="M5 12h14" />
      ) : (
        <path d="M5 9h12m-3.5-3.5L17 9l-3.5 3.5M19 15H7m3.5 3.5L7 15l3.5-3.5" />
      )}
    </svg>
  )
}

export function AiEditDiffView({ diffs }: { diffs: AiEditDiffItem[] }) {
  const { t } = useTranslation('jio')
  const [activeKind, setActiveKind] = useState<AiEditDiffKind | null>(null)

  const kindCounts = useMemo(() => {
    const counts: Record<AiEditDiffKind, number> = {
      CHANGED: 0,
      ADDED: 0,
      REMOVED: 0,
    }
    for (const item of diffs) {
      counts[item.kind] += 1
    }
    return counts
  }, [diffs])

  const presentKinds = useMemo(
    () => KIND_ORDER.filter((kind) => kindCounts[kind] > 0),
    [kindCounts],
  )

  const effectiveKind =
    activeKind && kindCounts[activeKind] > 0 && presentKinds.length > 1 ? activeKind : null

  const groups = useMemo(() => {
    const visible = effectiveKind ? diffs.filter((item) => item.kind === effectiveKind) : diffs
    const map = new Map<string, AiEditDiffItem[]>()
    for (const item of visible) {
      const list = map.get(item.group) ?? []
      list.push(item)
      map.set(item.group, list)
    }
    return [...map.entries()]
  }, [diffs, effectiveKind])

  if (diffs.length === 0) {
    return <p className={styles.emptyDiff}>{t(($) => $.aiEdit.noDiff)}</p>
  }

  return (
    <div className={styles.diffDeck}>
      <div className={styles.diffHeader}>
        <div className={styles.diffTally}>
          <span className={styles.diffCount}>{diffs.length}</span>
          <span className={styles.diffCountUnit}>{t(($) => $.aiEdit.diffUnit)}</span>
        </div>

        <div
          className={styles.diffFilters}
          role={presentKinds.length > 1 ? 'group' : undefined}
          aria-label={presentKinds.length > 1 ? t(($) => $.aiEdit.diffFilterGroup) : undefined}
        >
          {presentKinds.map((kind) => {
            const label = t(($) => $.aiEdit.diffKind[kind])
            const count = kindCounts[kind]

            if (presentKinds.length > 1) {
              const active = effectiveKind === kind
              return (
                <button
                  key={kind}
                  type="button"
                  className={styles.diffFilterPill}
                  data-kind={kind}
                  data-active={active ? 'true' : undefined}
                  aria-pressed={active}
                  onClick={() => setActiveKind((cur) => (cur === kind ? null : kind))}
                >
                  <DiffKindGlyph kind={kind} />
                  <span>{label}</span>
                  <span className={styles.diffFilterCount}>{count}</span>
                </button>
              )
            }

            return (
              <span key={kind} className={styles.diffSummaryPill} data-kind={kind}>
                <DiffKindGlyph kind={kind} />
                <span>{label}</span>
                <span className={styles.diffFilterCount}>{count}</span>
              </span>
            )
          })}
        </div>
      </div>

      <div className={styles.diffRatioTrack} aria-hidden="true">
        {diffs.map((item, idx) => (
          <span
            key={`${item.group}-${item.label}-${idx}`}
            className={styles.diffRatioSegment}
            data-kind={item.kind}
            data-dimmed={effectiveKind && item.kind !== effectiveKind ? 'true' : undefined}
          />
        ))}
      </div>

      <div className={styles.diffGroups}>
        {groups.map(([groupName, items]) => (
          <section className={styles.diffGroup} key={groupName}>
            <div className={styles.diffGroupHeader}>
              <h3 className={styles.diffGroupTitle}>{groupName}</h3>
              <span className={styles.diffGroupLine} aria-hidden="true" />
              {groups.length > 1 && <span className={styles.diffGroupCount}>{items.length}</span>}
            </div>

            <ul className={styles.diffSheet}>
              {items.map((item, idx) => (
                <li
                  className={styles.diffRow}
                  key={`${groupName}-${item.label}-${idx}`}
                  data-kind={item.kind}
                >
                  <div className={styles.diffRowHead}>
                    <div className={styles.diffRowTitleGroup}>
                      <span className={styles.diffKindIcon} data-kind={item.kind}>
                        <DiffKindGlyph kind={item.kind} />
                      </span>
                      <span className={styles.diffLabel}>{item.label}</span>
                    </div>
                    <span className={styles.diffKindBadge} data-kind={item.kind}>
                      {t(($) => $.aiEdit.diffKind[item.kind])}
                    </span>
                  </div>

                  {item.kind === 'CHANGED' && (
                    <div className={styles.diffRelay}>
                      <div className={styles.diffLane} data-side="before">
                        <span className={styles.diffLaneTag}>{t(($) => $.aiEdit.before)}</span>
                        <span className={styles.diffLaneValue}>
                          {item.before || t(($) => $.aiEdit.emptyValue)}
                        </span>
                      </div>
                      <span className={styles.diffRelayGate} aria-hidden="true">
                        <ArrowIcon direction="right" className={styles.diffRelayArrow} />
                      </span>
                      <div className={styles.diffLane} data-side="after">
                        <span className={styles.diffLaneTag}>{t(($) => $.aiEdit.after)}</span>
                        <span className={styles.diffLaneValue}>
                          {item.after || t(($) => $.aiEdit.emptyValue)}
                        </span>
                      </div>
                    </div>
                  )}

                  {item.kind === 'ADDED' && item.after && (
                    <div className={styles.diffSingleLane} data-side="after">
                      <span className={styles.diffLaneTag}>{t(($) => $.aiEdit.after)}</span>
                      <span className={styles.diffLaneValue}>{item.after}</span>
                    </div>
                  )}

                  {item.kind === 'REMOVED' && item.before && (
                    <div className={styles.diffSingleLane} data-side="before">
                      <span className={styles.diffLaneTag}>{t(($) => $.aiEdit.before)}</span>
                      <span className={styles.diffLaneValue}>{item.before}</span>
                    </div>
                  )}

                  {item.details.length > 0 && (
                    <ul className={styles.diffLedger}>
                      {item.details.map((detail, detailIdx) => {
                        const parsed = parseDetailRow(detail)
                        return (
                          <li className={styles.diffLedgerRow} key={detailIdx}>
                            {parsed.tag && (
                              <span className={styles.diffLedgerTag}>{parsed.tag}</span>
                            )}
                            {parsed.kind === 'changed' ? (
                              <span className={styles.diffLedgerChange}>
                                <span className={styles.diffLedgerBefore}>{parsed.before}</span>
                                <ArrowIcon direction="right" className={styles.diffLedgerArrow} />
                                <span className={styles.diffLedgerAfter}>{parsed.after}</span>
                              </span>
                            ) : parsed.kind === 'added' ? (
                              <span className={styles.diffLedgerAdded}>+ {parsed.text}</span>
                            ) : parsed.kind === 'removed' ? (
                              <span className={styles.diffLedgerRemoved}>− {parsed.text}</span>
                            ) : (
                              <span className={styles.diffLedgerText}>{parsed.text}</span>
                            )}
                          </li>
                        )
                      })}
                    </ul>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}
