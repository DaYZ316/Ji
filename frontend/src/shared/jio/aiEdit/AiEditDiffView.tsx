import { useMemo } from 'react'
import { useTranslation } from 'react-i18next'
import type { AiEditDiffItem } from './api'
import styles from './AiEditDialog.module.css'

export function AiEditDiffView({ diffs }: { diffs: AiEditDiffItem[] }) {
  const { t } = useTranslation('jio')

  const groups = useMemo(() => {
    const map = new Map<string, AiEditDiffItem[]>()
    for (const item of diffs) {
      const list = map.get(item.group) ?? []
      list.push(item)
      map.set(item.group, list)
    }
    return [...map.entries()]
  }, [diffs])

  if (diffs.length === 0) {
    return <p className={styles.emptyDiff}>{t(($) => $.aiEdit.noDiff)}</p>
  }

  return (
    <div className={styles.diffGroups}>
      {groups.map(([groupName, items]) => (
        <section className={styles.diffGroup} key={groupName}>
          <h3 className={styles.diffGroupTitle}>{groupName}</h3>
          <ul className={styles.diffList}>
            {items.map((item, idx) => (
              <li
                className={styles.diffItem}
                key={`${groupName}-${item.label}-${idx}`}
                data-kind={item.kind}
              >
                <div className={styles.diffItemHeader}>
                  <span className={styles.diffLabel}>{item.label}</span>
                  <span className={styles.diffBadge} data-kind={item.kind}>
                    {item.kind === 'ADDED'
                      ? t(($) => $.aiEdit.diffKind.ADDED)
                      : item.kind === 'REMOVED'
                        ? t(($) => $.aiEdit.diffKind.REMOVED)
                        : t(($) => $.aiEdit.diffKind.CHANGED)}
                  </span>
                </div>

                {item.kind === 'CHANGED' && (
                  <div className={styles.diffCompare}>
                    <div className={styles.diffCell} data-side="before">
                      <span className={styles.diffSideTag}>{t(($) => $.aiEdit.before)}</span>
                      <span className={styles.diffValue}>
                        {item.before || t(($) => $.aiEdit.emptyValue)}
                      </span>
                    </div>
                    <div className={styles.diffCell} data-side="after">
                      <span className={styles.diffSideTag}>{t(($) => $.aiEdit.after)}</span>
                      <span className={styles.diffValue}>
                        {item.after || t(($) => $.aiEdit.emptyValue)}
                      </span>
                    </div>
                  </div>
                )}

                {item.kind === 'ADDED' && item.after && (
                  <p className={styles.diffSingle} data-side="after">
                    {item.after}
                  </p>
                )}

                {item.kind === 'REMOVED' && item.before && (
                  <p className={styles.diffSingle} data-side="before">
                    {item.before}
                  </p>
                )}

                {item.details.length > 0 && (
                  <ul className={styles.diffDetails}>
                    {item.details.map((detail, detailIdx) => (
                      <li key={detailIdx}>{detail}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
