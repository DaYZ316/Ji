import type { Tier, Membership } from '@/shared/api/account'
export const tierName: Record<Tier, string> = {
  FREE: '普通用户',
  MEMBER: '会员',
  PREMIUM: '高级会员',
}
export const statusName: Record<Membership['status'], string> = {
  NONE: '暂无订阅',
  SCHEDULED: '尚未生效',
  ACTIVE: '有效',
  EXPIRED: '已到期',
  REVOKED: '已撤销',
}
