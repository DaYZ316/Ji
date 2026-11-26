import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { JioIcon } from '@/shared/jio/JioIcon'
import { useReveal } from '@/shared/ui/reveal/useReveal'
import styles from './JioAiSection.module.css'

type ScenarioKey = 'cycle' | 'meal' | 'workout' | 'recap'

export function JioAiSection() {
  const { t } = useTranslation('home')
  const copyReveal = useReveal<HTMLDivElement>()
  const [scenario, setScenario] = useState<ScenarioKey>('cycle')
  const [hovering, setHovering] = useState(false)

  const scenarios: readonly ScenarioKey[] = ['cycle', 'meal', 'workout', 'recap']

  return (
    <section id="jio" className={styles.section} aria-labelledby="jio-title">
      <div className={styles.inner}>
        <div className={styles.topLayout}>
          <div ref={copyReveal} className={styles.copyColumn}>
            <div className={styles.brandRow}>
              <JioIcon state={hovering ? 'streaming' : 'idle'} className={styles.jioAvatar} />
              <span className={styles.eyebrow}>{t(($) => $.jio.eyebrow)}</span>
            </div>
            <h2 id="jio-title" className={styles.heading}>
              {t(($) => $.jio.title)}
            </h2>
            <p className={styles.description}>{t(($) => $.jio.description)}</p>

            <div
              className={styles.scenarioTabs}
              role="group"
              aria-label={t(($) => $.jio.scenariosLabel)}
            >
              {scenarios.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={styles.scenarioTab}
                  aria-pressed={scenario === key}
                  onPointerEnter={() => setHovering(true)}
                  onPointerLeave={() => setHovering(false)}
                  onClick={() => setScenario(key)}
                >
                  <span>{t(($) => $.jio.scenarios[key].tab)}</span>
                  <span className={styles.tabBadge}>{t(($) => $.jio.scenarios[key].route)}</span>
                </button>
              ))}
            </div>
          </div>

          <div
            className={styles.previewStage}
            onPointerEnter={() => setHovering(true)}
            onPointerLeave={() => setHovering(false)}
          >
            <div className={styles.previewHead}>
              <h3 className={styles.previewTitle}>{t(($) => $.jio.scenarios[scenario].title)}</h3>
              <span className={styles.routeTag}>{t(($) => $.jio.scenarios[scenario].route)}</span>
            </div>
            <p className={styles.previewLead}>{t(($) => $.jio.scenarios[scenario].lead)}</p>
            <div className={styles.previewRows}>
              <div className={styles.previewRow}>
                <span className={styles.previewRowLabel}>
                  {t(($) => $.jio.scenarios[scenario].row1Label)}
                </span>
                <span className={styles.previewRowValue}>
                  {t(($) => $.jio.scenarios[scenario].row1Value)}
                </span>
              </div>
              <div className={styles.previewRow}>
                <span className={styles.previewRowLabel}>
                  {t(($) => $.jio.scenarios[scenario].row2Label)}
                </span>
                <span className={styles.previewRowValue}>
                  {t(($) => $.jio.scenarios[scenario].row2Value)}
                </span>
              </div>
              <div className={styles.previewRow}>
                <span className={styles.previewRowLabel}>
                  {t(($) => $.jio.scenarios[scenario].row3Label)}
                </span>
                <span className={styles.previewRowValue}>
                  {t(($) => $.jio.scenarios[scenario].row3Value)}
                </span>
              </div>
            </div>
            <p className={styles.previewNote}>{t(($) => $.jio.scenarios[scenario].note)}</p>
          </div>
        </div>

        <div className={styles.tiersSection}>
          <div className={styles.tiersHeader}>
            <h3 className={styles.tiersTitle}>{t(($) => $.jio.tiersTitle)}</h3>
            <p className={styles.tiersDisclaimer}>{t(($) => $.jio.tiersDisclaimer)}</p>
          </div>
          <div className={styles.tiersGrid}>
            <article className={styles.tierCol}>
              <div className={styles.tierHead}>
                <h4 className={styles.tierName}>Free</h4>
                <span className={styles.tierHighlight}>{t(($) => $.jio.tiers.free.badge)}</span>
              </div>
              <p className={styles.tierSummary}>{t(($) => $.jio.tiers.free.summary)}</p>
              <ul className={styles.tierList}>
                <li>{t(($) => $.jio.tiers.free.point1)}</li>
                <li>{t(($) => $.jio.tiers.free.point2)}</li>
                <li>{t(($) => $.jio.tiers.free.point3)}</li>
              </ul>
            </article>
            <article className={styles.tierCol}>
              <div className={styles.tierHead}>
                <h4 className={styles.tierName}>Go</h4>
                <span className={styles.tierHighlight}>{t(($) => $.jio.tiers.go.badge)}</span>
              </div>
              <p className={styles.tierSummary}>{t(($) => $.jio.tiers.go.summary)}</p>
              <ul className={styles.tierList}>
                <li>{t(($) => $.jio.tiers.go.point1)}</li>
                <li>{t(($) => $.jio.tiers.go.point2)}</li>
                <li>{t(($) => $.jio.tiers.go.point3)}</li>
              </ul>
            </article>
            <article className={styles.tierCol}>
              <div className={styles.tierHead}>
                <h4 className={styles.tierName}>Plus</h4>
                <span className={styles.tierHighlight}>{t(($) => $.jio.tiers.plus.badge)}</span>
              </div>
              <p className={styles.tierSummary}>{t(($) => $.jio.tiers.plus.summary)}</p>
              <ul className={styles.tierList}>
                <li>{t(($) => $.jio.tiers.plus.point1)}</li>
                <li>{t(($) => $.jio.tiers.plus.point2)}</li>
                <li>{t(($) => $.jio.tiers.plus.point3)}</li>
              </ul>
            </article>
          </div>
        </div>
      </div>
    </section>
  )
}
