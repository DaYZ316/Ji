import { tierName, statusName } from '@/shared/account/labels'
import { date } from '@/shared/lib/date'
import { useAccountData } from './useAccountData'
import { LoadState } from './LoadState'
import { Shell } from '@/shared/layout/Shell'
import styles from './Account.module.css'

export function MembershipPage() {
  const { data, error, retry } = useAccountData()
  return (
    <Shell>
      <h1>会员</h1>
      <p className={styles.intro}>当前资格与订阅状态。</p>
      <section className={styles.section} aria-labelledby="membership-title">
        <div className={styles.sectionTitle}>
          <h2 id="membership-title">当前会员</h2>
          <p>账号身份与会员等级分别展示。</p>
        </div>
        <div className={styles.panel}>
          {!data ? (
            <LoadState error={error} retry={retry} />
          ) : (
            <>
              <p className={styles.currentTier}>{tierName[data.membership.tier]}</p>
              <dl className={styles.details}>
                <dt>账号身份</dt>
                <dd>{data.user.role === 'ADMIN' ? '管理员' : '用户'}</dd>
                <dt>订阅状态</dt>
                <dd>{statusName[data.membership.status]}</dd>
                {data.membership.subscriptionTier && (
                  <>
                    <dt>订阅等级</dt>
                    <dd>{tierName[data.membership.subscriptionTier]}</dd>
                  </>
                )}
                {data.membership.startsAt && (
                  <>
                    <dt>生效时间</dt>
                    <dd className="numeric">{date(data.membership.startsAt)}</dd>
                    <dt>到期时间</dt>
                    <dd className="numeric">
                      {data.membership.expiresAt ? date(data.membership.expiresAt) : '暂未设置'}
                    </dd>
                  </>
                )}
              </dl>
            </>
          )}
        </div>
      </section>
      <section className={styles.section} aria-labelledby="tiers-title">
        <div className={styles.sectionTitle}>
          <h2 id="tiers-title">会员等级</h2>
          <p>具体业务权益与付费开通尚未开放。</p>
        </div>
        <ul className={styles.tiers}>
          <li>
            <strong>普通用户</strong>
            <span>注册后的默认等级。</span>
          </li>
          <li>
            <strong>会员</strong>
            <span>第一档会员等级。</span>
          </li>
          <li>
            <strong>高级会员</strong>
            <span>包含会员资格的第二档等级。</span>
          </li>
        </ul>
      </section>
    </Shell>
  )
}
