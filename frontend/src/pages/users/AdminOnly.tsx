import { ErrorNotice } from '@/shared/ui/toast/ErrorNotice'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { useCurrentUser } from '@/shared/auth/currentUser'
import { LoadingState } from '@/shared/ui/LoadingState'
import { useTranslation } from 'react-i18next'

export function AdminOnly({ children }: { children: ReactNode }) {
  const { t } = useTranslation('common')
  const { user, error, retry } = useCurrentUser()
  if (error)
    return (
      <>
        <h1>用户列表加载失败</h1>
        <ErrorNotice id="current-user" error={error} title="account" />
        <button onClick={retry}>重试</button>
      </>
    )
  if (!user)
    return (
      <>
        <h1>用户列表</h1>
        <div className="state-loading">
          <LoadingState label={t(($) => $.loading.permissions)} />
        </div>
      </>
    )
  if (user.role !== 'ADMIN')
    return (
      <>
        <h1>无权限</h1>
        <p className="state-description">仅管理员可以查看用户列表。</p>
        <Link className="button" to="/">
          返回主页
        </Link>
      </>
    )
  return children
}
