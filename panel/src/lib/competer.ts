/**
 * CompeteR-TG as a module of CompeteR (plan decisions D1, D2).
 *
 * With NEXT_PUBLIC_COMPETER_URL set (CompeteR-2's address, e.g.
 * https://app.competer.xyz), users sign up and sign in on CompeteR-2 and come
 * back here signed in: the session cookie is shared across subdomains (see
 * src/lib/supabase/cookies.ts and CompeteR-2 #72). Unset, CompeteR-TG uses its
 * own login pages: a Codespace or a standalone test project.
 *
 * Build-time (NEXT_PUBLIC_): baked into the image, readable in the middleware.
 */

const AUTH_PAGES: Record<string, string> = {
  '/login':           '/login',
  '/register':        '/register',
  '/forgot-password': '/forgot-password',
  '/reset-password':  '/reset-password',
}

/** CompeteR-2's base URL without a trailing slash, or null when CompeteR-TG runs on its own. */
export function competerUrl(raw: string | undefined = process.env.NEXT_PUBLIC_COMPETER_URL): string | null {
  const v = raw?.trim().replace(/\/+$/, '')
  return v && /^https?:\/\/[^/\s]+/i.test(v) ? v : null
}

/** CompeteR-2's sign-in page, returning to `next` (an absolute URL of this app) afterwards. */
export function competerLoginUrl(base: string, next: string): string {
  return `${base}/login?next=${encodeURIComponent(next)}`
}

/**
 * Where one of this app's own auth pages goes in module mode: the same page on
 * CompeteR-2; the sign-in page returns here afterwards. Null: not an auth page.
 */
export function competerAuthPage(base: string, pathname: string, returnTo: string): string | null {
  const target = AUTH_PAGES[pathname]
  if (!target) return null
  return target === '/login' ? competerLoginUrl(base, returnTo) : `${base}${target}`
}

/**
 * This app's public address for a path, for `next`: NEXT_PUBLIC_APP_URL when
 * set (behind nginx the request's own origin is the container's), else the
 * request's origin.
 */
export function publicUrl(pathAndQuery: string, requestOrigin: string, appUrl: string | undefined = process.env.NEXT_PUBLIC_APP_URL): string {
  const base = (appUrl?.trim() || requestOrigin).replace(/\/+$/, '')
  return `${base}${pathAndQuery.startsWith('/') ? pathAndQuery : `/${pathAndQuery}`}`
}
