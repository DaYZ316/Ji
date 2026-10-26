import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Shell } from '@/shared/layout/Shell'
import { LoadingState } from '@/shared/ui/LoadingState'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { PageTransitionDots } from '@/shared/ui/PageTransition'
import { toggleTheme, usePreferences } from '@/shared/lib/preferences'
import { getLocale } from '@/shared/i18n/i18n'
import styles from './LoadingPreviewPage.module.css'

export function LoadingPreviewPage() {
  const { t } = useTranslation('common')
  const { theme } = usePreferences()
  const [active, setActive] = useState(true)
  const [still, setStill] = useState(false)
  return (
    <Shell contentLang={getLocale()} sessionLoadingInContent>
      <div className={`${styles.preview} ${still ? styles.still : ''}`}>
        <h1>{t(($) => $.loadingPreview.title)}</h1>
        <p>{t(($) => $.loadingPreview.description)}</p>
        <div className={styles.controls}>
          <button type="button" onClick={() => setActive((value) => !value)}>
            {active ? t(($) => $.loadingPreview.stop) : t(($) => $.loadingPreview.start)}
          </button>
          <button type="button" className="secondary" onClick={toggleTheme}>
            {theme === 'dark' ? t(($) => $.header.themeLight) : t(($) => $.header.themeDark)}
          </button>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              checked={still}
              onChange={(event) => setStill(event.target.checked)}
            />
            {t(($) => $.loadingPreview.static)}
          </label>
        </div>
        <div className={styles.examples}>
          <section>
            <h2>{t(($) => $.loadingPreview.routeTransition)}</h2>
            {active ? <PageTransitionDots size="lg" /> : <p>{t(($) => $.connection.ready)}</p>}
          </section>
          <section>
            <h2>{t(($) => $.loadingPreview.inline)}</h2>
            {active ? (
              <LoadingState size="sm" label={t(($) => $.loading.account)} />
            ) : (
              <p>{t(($) => $.connection.ready)}</p>
            )}
          </section>
          <section>
            <h2>{t(($) => $.loadingPreview.section)}</h2>
            {active ? (
              <LoadingState label={t(($) => $.loading.membership)} />
            ) : (
              <p>{t(($) => $.connection.ready)}</p>
            )}
          </section>
          <section className={styles.pageExample}>
            <h2>{t(($) => $.loadingPreview.page)}</h2>
            {active ? (
              <LoadingState size="lg" layout="block" label={t(($) => $.session.loading)} />
            ) : (
              <p>{t(($) => $.connection.ready)}</p>
            )}
          </section>
          <section>
            <h2>{t(($) => $.loadingPreview.button)}</h2>
            <LoadingButton
              busy={active}
              busyLabel={t(($) => $.loading.submitting)}
              onClick={() => setActive(true)}
            >
              {t(($) => $.actions.login)}
            </LoadingButton>
          </section>
        </div>
        <p className={styles.note}>{t(($) => $.loadingPreview.motion)}</p>
        <Link to="/">{t(($) => $.loadingPreview.back)}</Link>
      </div>
    </Shell>
  )
}
