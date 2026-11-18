export function planDetailRoute(id: string) {
  return '/training/plans/' + encodeURIComponent(id) + '/read'
}

export function legacyPlanLocation(search: string) {
  const id = new URLSearchParams(search).get('plan')
  return id && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(id)
    ? planDetailRoute(id)
    : undefined
}
