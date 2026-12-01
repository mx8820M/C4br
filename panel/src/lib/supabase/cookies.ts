/**
 * One login for CompeteR-2 and CompeteR-TG.
 *
 * When both apps use the same Supabase project and live on subdomains of one
 * domain (app.example.com, tg.example.com), setting
 * NEXT_PUBLIC_AUTH_COOKIE_DOMAIN=.example.com in BOTH apps makes the Supabase
 * session cookie visible to both, so signing in to one signs in to the other.
 * The cookie name is derived from the project URL, so it already matches.
 *
 * Unset (the default) keeps the cookie on this app's own host, as before.
 * Build-time: it is a NEXT_PUBLIC_ value, baked into the image.
 */
export function authCookieOptions(): { cookieOptions?: { domain: string } } {
  const domain = process.env.NEXT_PUBLIC_AUTH_COOKIE_DOMAIN?.trim()
  return domain ? { cookieOptions: { domain } } : {}
}

/**
 * The session cookie a user got before the shared domain was switched on is
 * still there, on this host only, with the same name as the shared one. The
 * browser sends both, oldest first, and the browser client keeps the first it
 * reads: the stale session. Its refresh token is no longer valid, so the
 * client refreshes in a loop until Supabase answers 429 and sign-in fails.
 *
 * With a shared domain set, this removes the host-only copies (a cookie
 * written without Domain= deletes only the host-only one), leaving the shared
 * cookie as the only session. Runs before the browser client reads cookies.
 */
export function dropHostOnlyAuthCookies(doc: { cookie: string } | undefined = typeof document === 'undefined' ? undefined : document): number {
  if (!doc || !process.env.NEXT_PUBLIC_AUTH_COOKIE_DOMAIN?.trim()) return 0
  let dropped = 0
  const names = new Set(doc.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => n.startsWith('sb-')))
  for (const name of Array.from(names)) {
    doc.cookie = `${name}=; Max-Age=0; Path=/`
    dropped++
  }
  return dropped
}
