import type { Membership, Tier } from '@/shared/api/account'
import { i18n } from '@/shared/i18n/i18n'

export function tierName(tier: Tier) {
  return i18n.t(($) => $.membership.tiers[tier], { ns: 'common' })
}

export function statusName(status: Membership['status']) {
  return i18n.t(($) => $.membership.statuses[status], { ns: 'common' })
}
