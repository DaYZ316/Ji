import { useTranslation } from 'react-i18next'
import { getLocale } from '@/shared/i18n/i18n'
import { ErrorNotice } from '@/shared/ui/toast/ErrorNotice'
import { useErrorNotification } from '@/shared/ui/toast/useErrorNotification'
import type { ErrorDescription } from '@/shared/api/errors'
import { Link } from 'react-router'
import { useAuth } from '@/shared/auth/useAuth'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { Shell } from '@/shared/layout/Shell'
import { useEffect, useState } from 'react'
import { ApiError, describeError, restoreSession } from '@/shared/api/client'
import { getHealth } from '@/shared/api/health'
import { serviceWakeEnabled, ServiceUnavailableError } from '@/shared/api/serviceWake'
import { useServiceConnection } from '@/shared/api/useServiceConnection'
import { useSessionLoading } from '@/shared/auth/useSessionLoading'
import { getMembership, type Membership } from '@/shared/api/account'
import { tierName, statusName } from '@/shared/account/labels'
import { Brand } from '@/shared/ui/Brand'
import { OverviewConcept, TrainingConcept, HistoryConcept, NutritionConcept } from './HomeConcepts'
import styles from './HomePage.module.css'
import { LoadingState } from '@/shared/ui/LoadingState'
import { LoadingButton } from '@/shared/ui/LoadingButton'

type ConnectionState =
  { kind: 'loading' } | { kind: 'ready' } | { kind: 'unavailable'; error: ErrorDescription }

const unavailableError: ErrorDescription = { kind: 'local', key: 'unavailable' }

export function HomePage() {
  const auth = useAuth()
  const service = useServiceConnection()
  const sessionLoading = useSessionLoading()
  const { t } = useTranslation('common')
  const { user, error: userError, retry: retryUser } = useCurrentUser()
  const [connection, setConnection] = useState<ConnectionState>({ kind: 'loading' })
  const [request, setRequest] = useState(0)
  const [membership, setMembership] = useState<{
    auth: typeof auth
    data?: Membership
    error?: ErrorDescription
  }>()
  const [membershipAttempt, setMembershipAttempt] = useState(0)

  useEffect(() => {
    if (auth.status !== 'ready') return
    const controller = new AbortController()
    getMembership(controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setMembership({ auth, data })
      })
      .catch((error: unknown) => {
        if (!controller.signal.aborted) setMembership({ auth, error: describeError(error) })
      })
    return () => controller.abort()
  }, [auth, membershipAttempt])

  useEffect(() => {
    const controller = new AbortController()
    getHealth(controller.signal)
      .then(() => {
        if (!controller.signal.aborted) setConnection({ kind: 'ready' })
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return
        setConnection({
          kind: 'unavailable',
          error:
            (error instanceof ApiError && error.status === 503) ||
            error instanceof ServiceUnavailableError
              ? { kind: 'local', key: 'unavailable' }
              : describeError(error),
        })
      })
    return () => controller.abort()
  }, [request])

  const connectionKind =
    serviceWakeEnabled && service.status !== 'idle'
      ? service.status === 'connecting'
        ? 'loading'
        : service.status === 'error'
          ? 'unavailable'
          : 'ready'
      : connection.kind
  const loading = connectionKind === 'loading'
  const connectionError: ErrorDescription | undefined = serviceWakeEnabled
    ? unavailableError
    : connection.kind === 'unavailable'
      ? connection.error
      : undefined
  const connectingLabel = serviceWakeEnabled
    ? service.slow
      ? t(($) => $.connection.firstConnection)
      : t(($) => $.connection.connecting)
    : t(($) => $.connection.checking)
  const status =
    connectionKind === 'ready'
      ? t(($) => $.connection.ready)
      : loading
        ? t(($) => $.connection.loading)
        : t(($) => $.connection.error)
  const currentMembership = membership?.auth === auth ? membership : undefined
  useErrorNotification('home-membership', currentMembership?.error, 'membership')
  useErrorNotification(
    'connection',
    connectionKind === 'unavailable' && (auth.status === 'ready' || auth.status === 'anonymous')
      ? connectionError
      : undefined,
    'connection',
  )
  function refresh() {
    setConnection({ kind: 'loading' })
    setRequest((value) => value + 1)
  }

  const accountPath = auth.status === 'ready' ? '/account' : '/login?returnTo=%2Faccount'
  const footer = (
    <div className={styles.footer}>
      <div className={styles.footerTop}>
        <div className={styles.footerBrand}>
          <Brand />
          <p>让每一次进步，都有迹可循。</p>
        </div>
        <nav aria-label="页面导览">
          <h2>页面导览</h2>
          <a href="#training">训练构想</a>
          <a href="#possibilities">记录与饮食</a>
          <a href="#faq">常见问题</a>
        </nav>
        <nav aria-label="账号入口">
          <h2>账号入口</h2>
          <Link to={accountPath}>{auth.status === 'ready' ? '个人中心' : '登录账号'}</Link>
          {auth.status === 'anonymous' && <Link to="/register">创建账号</Link>}
          <Link to={auth.status === 'ready' ? '/membership' : '/login?returnTo=%2Fmembership'}>
            会员状态
          </Link>
        </nav>
      </div>
      <div className={styles.footerBottom}>
        <p>© {new Date().getFullYear()} 迹 Ji</p>
        <a href="/fonts/licenses.html">字体许可</a>
        <section
          className={styles.connection}
          aria-labelledby="connection-title"
          lang={getLocale()}
        >
          <div className={styles.connectionSummary}>
            <span id="connection-title">{t(($) => $.connection.title)}</span>
            <p className={styles.status} role={loading ? undefined : 'status'}>
              <span className={styles.dot} data-state={connectionKind} aria-hidden="true" />
              {status}
            </p>
            {connectionKind === 'unavailable' && (
              <ErrorNotice id="connection" error={connectionError} title="connection" />
            )}
          </div>
          <LoadingButton
            type="button"
            className="secondary"
            busy={loading}
            busyLabel={connectingLabel}
            onClick={refresh}
          >
            {t(($) => $.connection.retry)}
          </LoadingButton>
        </section>
      </div>
    </div>
  )
  return (
    <Shell fullWidth footer={footer} sessionLoadingInContent>
      <section className={styles.hero} aria-labelledby="home-title">
        <div className={styles.heading}>
          <h1 id="home-title">
            让每一次进步，
            <br />
            都有迹可循
          </h1>
          <p className={styles.heroDescription}>规划训练，记录每一组，回看自己的进步。</p>
          <div className={styles.heroActions}>
            <Link className="button" to={accountPath}>
              {auth.status === 'ready' ? '进入个人中心' : '开始使用'}
              <Arrow />
            </Link>
            <a className={styles.textLink} href="#training">
              探索功能<span aria-hidden="true">↓</span>
            </a>
          </div>
          <p className={styles.availability}>训练与饮食功能规划中，目前可注册并管理账号。</p>
        </div>
        <div className={styles.heroVisual}>
          <OverviewConcept />
        </div>
      </section>
      <section id="training" className={styles.trainingSection} aria-labelledby="training-title">
        <div className={styles.trainingLayout}>
          <div className={styles.sectionCopy + ' ' + styles.reveal}>
            <h2 id="training-title">
              从一次训练，
              <br />
              到持续进步。
            </h2>
            <p>把训练安排好，把每一组留下来。让下一次出发，有上一次的自己作参考。</p>
            <p className={styles.planningNote}>训练计划与按组记录 · 规划中</p>
          </div>
          <div className={styles.reveal}>
            <TrainingConcept />
          </div>
        </div>
        <ol className={styles.steps}>
          <li className={styles.reveal}>
            <h3>安排计划</h3>
            <p>给一周的训练，留出自己的节奏。</p>
          </li>
          <li className={styles.reveal}>
            <h3>记录每组</h3>
            <p>重量与次数，成为下一次的参考。</p>
          </li>
          <li className={styles.reveal}>
            <h3>回看历史</h3>
            <p>从一次次记录里，看见自己的变化。</p>
          </li>
        </ol>
      </section>
      <section id="possibilities" className={styles.showcase} aria-label="历史回顾与饮食规划">
        <article className={styles.historyFeature}>
          <div className={styles.reveal}>
            <h2>看见自己的变化。</h2>
            <p className={styles.featureDescription}>记得练过什么，也记得自己走了多远。</p>
          </div>
          <div className={styles.reveal}>
            <HistoryConcept />
          </div>
        </article>
        <article className={styles.nutritionFeature}>
          <div className={styles.reveal}>
            <h2>让饮食与训练同行。</h2>
            <p className={styles.featureDescription}>把每天的餐次，放进有条理的日常。</p>
          </div>
          <div className={styles.reveal}>
            <NutritionConcept />
          </div>
        </article>
      </section>
      <section
        id="account-services"
        className={styles.accountSection}
        aria-labelledby="services-title"
      >
        <div className={styles.sectionCopy + ' ' + styles.reveal}>
          <h2 id="services-title">先从你的账号开始。</h2>
          <p>注册与登录、查看个人资料、管理密码。账号与会员状态，现在就可以了解。</p>
          <ul className={styles.serviceList}>
            <li>
              个人资料<span>身份与注册信息</span>
            </li>
            <li>
              账号安全<span>修改密码与退出</span>
            </li>
            <li>
              会员信息<span>查看等级与状态</span>
            </li>
          </ul>
        </div>
        <div className={styles.accountPanels}>
          <section className={styles.account} aria-labelledby="account-title">
            <div className={styles.panelHeading}>
              <h3 id="account-title">你的账号</h3>
              <span className={styles.marker} aria-hidden="true" />
            </div>
            {auth.status === 'ready' ? (
              user ? (
                <>
                  <p className={styles.username}>{user.username}</p>
                  <p>
                    <span className="tag">{user.role === 'ADMIN' ? '管理员' : '用户'}</span>
                  </p>
                  <p className={styles.description}>查看基本资料，管理你的账号安全。</p>
                  <Link className={styles.textLink} to="/account">
                    查看账号资料
                    <Arrow />
                  </Link>
                </>
              ) : userError ? (
                <div className={styles.loadState}>
                  <ErrorNotice id="current-user" error={userError} title="account" />
                  <button className="secondary" onClick={retryUser}>
                    重试
                  </button>
                </div>
              ) : (
                <LoadingState label={t(($) => $.loading.account)} />
              )
            ) : auth.status === 'anonymous' ? (
              <>
                <p className={styles.lead}>从你的账号开始</p>
                <p className={styles.description}>让个人资料与会员状态，各就其位。</p>
                <div className={styles.accountRows}>
                  <p>
                    <span>个人资料</span>
                    <span>登录后查看</span>
                  </p>
                  <p>
                    <span>账号安全</span>
                    <span>密码管理</span>
                  </p>
                </div>
                <Link className={styles.textLink} to="/login">
                  前往登录
                  <Arrow />
                </Link>
              </>
            ) : (
              <div className={styles.loadState}>
                {auth.status === 'error' ? (
                  <ErrorNotice id="session" error={auth.error} title="session" />
                ) : (
                  <LoadingState label={sessionLoading.label} />
                )}
                {auth.status === 'error' && (
                  <button className="secondary" onClick={() => void restoreSession()}>
                    重试恢复
                  </button>
                )}
              </div>
            )}
          </section>
          <section className={styles.membership} aria-labelledby="membership-title">
            <div className={styles.panelHeading}>
              <h3 id="membership-title">会员状态</h3>
              <span className="tag">账号服务</span>
            </div>
            {auth.status === 'ready' ? (
              currentMembership?.data ? (
                <>
                  <p className={styles.lead}>{tierName[currentMembership.data.tier]}</p>
                  <p className={styles.description}>{statusName[currentMembership.data.status]}</p>
                  <Link className="button secondary" to="/membership">
                    查看会员详情
                  </Link>
                </>
              ) : currentMembership?.error ? (
                <div className={styles.loadState}>
                  <ErrorNotice
                    id="home-membership"
                    error={currentMembership.error}
                    title="membership"
                  />
                  <button
                    className="secondary"
                    onClick={() => {
                      setMembership(undefined)
                      setMembershipAttempt((value) => value + 1)
                    }}
                  >
                    重试
                  </button>
                </div>
              ) : (
                <LoadingState label={t(($) => $.loading.membership)} />
              )
            ) : (
              <>
                <p className={styles.lead}>了解你的会员等级</p>
                <p className={styles.description}>登录后可查看当前等级与订阅状态。</p>
                {auth.status === 'anonymous' && (
                  <Link className="button secondary" to="/login?returnTo=%2Fmembership">
                    登录查看会员
                  </Link>
                )}
              </>
            )}
            <p className={styles.note}>具体业务权益与付费开通尚未开放。</p>
          </section>
        </div>
      </section>
      <section id="faq" className={styles.faq} aria-labelledby="faq-title">
        <div className={styles.reveal}>
          <h2 id="faq-title">你可能想知道。</h2>
        </div>
        <div className={styles.questions}>
          <details open>
            <summary>
              现在能使用哪些功能？<span aria-hidden="true">+</span>
            </summary>
            <p>
              目前可注册、登录、查看个人资料、修改密码，以及查看会员等级与状态。你可以先建立自己的账号。
            </p>
          </details>
          <details>
            <summary>
              训练与饮食功能开放了吗？<span aria-hidden="true">+</span>
            </summary>
            <p>
              还没有。训练计划、按组记录与历史回顾是下一阶段的方向，饮食规划将后续加入。页面中的相关界面均为产品构想，数据仅作示例。
            </p>
          </details>
          <details>
            <summary>
              会员可以付费开通吗？<span aria-hidden="true">+</span>
            </summary>
            <p>目前仅支持查看会员等级与状态，具体业务权益、价格和付费开通尚未开放。</p>
          </details>
        </div>
      </section>
      <section className={styles.cta} aria-labelledby="cta-title">
        <div className={styles.reveal}>
          <h2 id="cta-title">
            为下一次进步，
            <br />
            留下起点。
          </h2>
          <p>从一个账号开始，期待更多关于你的记录。</p>
          <Link className="button" to={auth.status === 'ready' ? '/account' : '/register'}>
            {auth.status === 'ready' ? '进入个人中心' : '创建账号'}
            <Arrow />
          </Link>
          <p className={styles.ctaNote}>当前开放账号服务，训练与饮食功能规划中。</p>
        </div>
      </section>
    </Shell>
  )
}
function Arrow() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M5 12h14m-6-6 6 6-6 6" />
    </svg>
  )
}
