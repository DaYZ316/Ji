import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router'
import { Shell } from '@/shared/layout/Shell'
import { AddIcon } from '@/shared/ui/AddIcon'
import { ArrowButtonContent } from '@/shared/ui/ArrowButtonContent'
import { ArrowIcon } from '@/shared/ui/ArrowIcon'
import { Button } from '@/shared/ui/Button'
import { LoadingState } from '@/shared/ui/LoadingState'
import { LoadingButton } from '@/shared/ui/LoadingButton'
import { Checkbox } from '@/shared/ui/Checkbox'
import { PageTransitionDots } from '@/shared/ui/PageTransition'
import { TextButton } from '@/shared/ui/TextButton'
import { toggleTheme, usePreferences } from '@/shared/lib/preferences'
import { useBackClick } from '@/shared/lib/backNavigation'
import { getLocale } from '@/shared/i18n/i18n'
import styles from './LoadingPreviewPage.module.css'

export function LoadingPreviewPage() {
  const { t } = useTranslation('common')
  const { theme } = usePreferences()
  const handleBackClick = useBackClick()
  const [active, setActive] = useState(true)
  const [still, setStill] = useState(false)
  return (
    <Shell contentLang={getLocale()} sessionLoadingInContent>
      <div className={`${styles.preview} ${still ? styles.still : ''}`}>
        <h1>{t(($) => $.loadingPreview.title)}</h1>
        <p>{t(($) => $.loadingPreview.description)}</p>
        <div className={styles.controls}>
          <Button width="auto" onClick={() => setActive((value) => !value)}>
            {active ? t(($) => $.loadingPreview.stop) : t(($) => $.loadingPreview.start)}
          </Button>
          <Button variant="secondary" width="auto" motion="rise" onClick={toggleTheme}>
            {theme === 'dark' ? t(($) => $.header.themeLight) : t(($) => $.header.themeDark)}
          </Button>
          <Checkbox checked={still} onChange={(event) => setStill(event.target.checked)}>
            {t(($) => $.loadingPreview.static)}
          </Checkbox>
        </div>
        <div className={styles.examples}>
          <section>
            <h2>{t(($) => $.loadingPreview.routeTransition)}</h2>
            {active ? <PageTransitionDots size="lg" /> : <p>{t(($) => $.connection.ready)}</p>}
          </section>
          <section>
            <h2>{t(($) => $.loadingPreview.inline)}</h2>
            {active ? (
              <LoadingState label={t(($) => $.loading.account)} />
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
              <LoadingState layout="block" label={t(($) => $.session.loading)} />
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
        <section className={styles.buttonMatrix} aria-label="全局按钮样式矩阵">
          <h2>全局按钮样式矩阵</h2>
          <div className={styles.matrixGroup}>
            <h3>常规与拓展变体（默认 md · 最小宽 96px）</h3>
            <div className={styles.matrixRow}>
              <Button variant="primary">保存</Button>
              <Button variant="secondary" motion="rise">
                取消
              </Button>
              <Button variant="accent">立即开始</Button>
              <Button variant="brand-outline">小迹制定</Button>
              <Button variant="brand-soft">快速推荐</Button>
              <Button variant="outline">更多筛选</Button>
              <Button variant="ghost" motion="fade">
                查看详情
              </Button>
              <Button variant="danger">确认删除</Button>
              <Button variant="danger-soft" motion="rise">
                移除记录
              </Button>
              <Button disabled>已禁用</Button>
            </div>
          </div>
          <div className={styles.matrixGroup}>
            <h3>尺寸与圆形图标（sm 36px / md 44–48px / lg 52px）</h3>
            <div className={styles.matrixRow}>
              <Button size="sm" variant="secondary">
                小号按钮
              </Button>
              <Button size="md" variant="primary">
                <ArrowButtonContent direction="right" label="标准按钮" />
              </Button>
              <Button size="lg" variant="accent">
                大号强调
              </Button>
              <Button size="sm" shape="circle" variant="secondary" aria-label="上一项">
                <ArrowIcon direction="left" />
              </Button>
              <Button size="md" shape="circle" variant="brand-soft" aria-label="新增">
                <AddIcon />
              </Button>
              <Button size="lg" shape="circle" variant="primary" aria-label="下一步">
                <ArrowIcon direction="right" />
              </Button>
            </div>
          </div>
          <div className={styles.matrixGroup}>
            <h3>文字按钮（muted / brand / ink / danger）</h3>
            <div className={styles.matrixRow}>
              <TextButton tone="muted">跳过此步</TextButton>
              <TextButton tone="brand">重新生成</TextButton>
              <TextButton tone="ink">编辑资料</TextButton>
              <TextButton tone="danger">清空全部</TextButton>
              <TextButton size="sm" tone="brand">
                小号橙字
              </TextButton>
              <TextButton disabled>禁用文字</TextButton>
            </div>
          </div>
          <div className={styles.matrixGroup}>
            <h3>加载态继承与宽度约束（full / compact）</h3>
            <div className={styles.matrixRow}>
              <LoadingButton busy={active} busyLabel="提交中" variant="primary">
                主按钮加载
              </LoadingButton>
              <LoadingButton busy={active} busyLabel="提交中" variant="accent">
                橙底加载
              </LoadingButton>
              <LoadingButton busy={active} busyLabel="删除中" variant="danger">
                危险加载
              </LoadingButton>
              <LoadingButton busy={active} busyLabel="删除中" variant="danger-soft">
                危险次级
              </LoadingButton>
              <LoadingButton
                busy={active}
                busyLabel="开始训练"
                variant="secondary"
                shape="circle"
                aria-label="开始训练"
              >
                <svg
                  className={styles.circlePlayIcon}
                  viewBox="0 0 32 32"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.8"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path
                    className={styles.circlePlayBody}
                    pathLength={1}
                    d="m21 11.8-9.8-5.6a2.4 2.4 0 0 0-3.6 2.1v15.4a2.4 2.4 0 0 0 3.6 2.1l9.8-5.6"
                  />
                  <path
                    className={styles.circlePlayAccent}
                    pathLength={1}
                    d="m21 11.8 3.5 2a2.5 2.5 0 0 1 0 4.4l-3.5 2"
                  />
                </svg>
              </LoadingButton>
              <LoadingButton
                busy={active}
                busyLabel="继续"
                variant="primary"
                shape="circle"
                aria-label="继续"
              >
                <ArrowIcon direction="right" />
              </LoadingButton>
              <Button width="compact" variant="outline">
                紧凑
              </Button>
            </div>
            <div className={styles.fullRow}>
              <Button width="full" variant="primary">
                全宽表单提交按钮（width="full"）
              </Button>
            </div>
          </div>
        </section>
        <p className={styles.note}>{t(($) => $.loadingPreview.motion)}</p>
        <Link to="/" onClick={handleBackClick} data-navigate-back="">
          {t(($) => $.loadingPreview.back)}
        </Link>
      </div>
    </Shell>
  )
}
