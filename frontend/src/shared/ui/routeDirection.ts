export type RouteDirection = 'tab-next' | 'tab-prev' | 'forward' | 'back' | 'fade'

const PRIMARY_TABS = ['/home', '/training', '/nutrition', '/progress'] as const
const APP_ROOT_PATHS = new Set<string>([
  ...PRIMARY_TABS,
  '/exercises',
  '/account',
  '/profile',
  '/membership',
  '/admin',
  '/workouts',
])

function normalizePath(path: string): string {
  if (path.length > 1 && path.endsWith('/')) return path.slice(0, -1)
  return path
}

function findPrimaryTabIndex(path: string): number {
  const normalized = normalizePath(path)
  return PRIMARY_TABS.indexOf(normalized as (typeof PRIMARY_TABS)[number])
}

function pathDepth(path: string): number {
  return normalizePath(path).split('/').filter(Boolean).length
}

function isAppPath(path: string): boolean {
  const normalized = normalizePath(path)
  if (APP_ROOT_PATHS.has(normalized)) return true
  const first = '/' + (normalized.split('/').filter(Boolean)[0] ?? '')
  return APP_ROOT_PATHS.has(first)
}

export function resolveRouteDirection(
  fromPath: string,
  toPath: string,
  navigationType: string,
): RouteDirection {
  const fromTab = findPrimaryTabIndex(fromPath)
  const toTab = findPrimaryTabIndex(toPath)
  if (fromTab !== -1 && toTab !== -1 && fromTab !== toTab) {
    return toTab > fromTab ? 'tab-next' : 'tab-prev'
  }
  if (navigationType === 'POP') {
    return 'back'
  }
  const fromIsApp = isAppPath(fromPath)
  const toIsApp = isAppPath(toPath)
  if (!fromIsApp && !toIsApp) {
    return 'fade'
  }
  const fromDepth = pathDepth(fromPath)
  const toDepth = pathDepth(toPath)
  if (toDepth > fromDepth) return 'forward'
  if (toDepth < fromDepth) return 'back'
  if (fromTab !== -1 && toTab === -1) return 'forward'
  if (fromTab === -1 && toTab !== -1) return 'back'
  return 'fade'
}
