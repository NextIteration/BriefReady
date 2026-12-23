import type { AppScreen } from '@/types/brief'

export type AppRoute =
  | { screen: 'input'; projectId: null }
  | { screen: 'review'; projectId: string | null }

export const INPUT_ROUTE: AppRoute = { screen: 'input', projectId: null }

export function parseRouteFromSearch(search: string): AppRoute {
  const params = new URLSearchParams(search)
  if (params.get('screen') === 'review') {
    const projectId = params.get('project')?.trim() || null
    return { screen: 'review', projectId }
  }
  return INPUT_ROUTE
}

export function buildUrlForRoute(
  route: AppRoute,
  pathname = '/',
  currentSearch = '',
): string {
  const params = new URLSearchParams(currentSearch)
  if (route.screen === 'review') {
    params.set('screen', 'review')
    if (route.projectId) {
      params.set('project', route.projectId)
    } else {
      params.delete('project')
    }
  } else {
    params.delete('screen')
    params.delete('project')
  }

  const query = params.toString()
  return query ? `${pathname}?${query}` : pathname
}

export function routesEqual(a: AppRoute, b: AppRoute): boolean {
  return a.screen === b.screen && a.projectId === b.projectId
}

export function routeForScreen(screen: AppScreen, reviewId: string | null): AppRoute {
  if (screen === 'review') {
    return { screen: 'review', projectId: reviewId }
  }
  return INPUT_ROUTE
}

export function currentBrowserRoute(): AppRoute {
  if (typeof window === 'undefined') return INPUT_ROUTE
  return parseRouteFromSearch(window.location.search)
}

/**
 * Sync the browser URL with the active route using the History API.
 * Skips pushing/replacing when the URL already represents the same route
 * to avoid duplicate history entries.
 */
export function syncBrowserRoute(
  route: AppRoute,
  mode: 'push' | 'replace' = 'push',
): void {
  if (typeof window === 'undefined') return
  const current = parseRouteFromSearch(window.location.search)
  if (routesEqual(current, route)) return

  const nextUrl = buildUrlForRoute(
    route,
    window.location.pathname,
    window.location.search,
  )
  if (mode === 'replace') {
    window.history.replaceState(route, '', nextUrl)
  } else {
    window.history.pushState(route, '', nextUrl)
  }
}
