/** Main header destinations deliberately share one URL and switch local views.
 * Explore is the existing internal key displayed as Discover.
 */
export const mainRoutes: Record<string, string> = {
  Home: '/', Explore: '/', People: '/', Communities: '/', Messages: '/',
}

// Remove the interrupted URL-view experiment without discarding preview keys.
export const viewParameter = '_nm_view'

/** Retain opaque preview query parameters, including repeated values.
 * Only app-owned view/workspace parameters are scoped to a destination.
 */
export function appUrl(target: string, currentSearch = '', omit: string[] = []) {
  if (!target.startsWith('/') || target.startsWith('//')) throw new Error('Expected a local application route.')
  const destination = new URL(target, 'https://nmellow.invalid')
  const params = new URLSearchParams(currentSearch)
  for (const key of [viewParameter, 'workspace', ...omit]) params.delete(key)
  for (const key of new Set(destination.searchParams.keys())) params.delete(key)
  for (const [key, value] of destination.searchParams) params.append(key, value)
  const query = params.toString()
  return `${destination.pathname}${query ? `?${query}` : ''}${destination.hash}`
}

export function pageUrl(page: string, currentSearch = '') {
  // Existing public Pages/detail links remain available, outside header views.
  const target = page === 'Pages' ? '/pages' : mainRoutes[page] || '/'
  return appUrl(target, currentSearch)
}

/** Update an existing public detail link, or normalize a header selection to
 * root, without reloading/remounting the shared application shell. */
export function updateAppUrl(target: string, options: { replace?: boolean; omit?: string[] } = {}) {
  const url = appUrl(target, window.location.search, options.omit)
  if (url !== `${window.location.pathname}${window.location.search}${window.location.hash}`) {
    window.history[options.replace ? 'replaceState' : 'pushState'](null, '', url)
  }
}
