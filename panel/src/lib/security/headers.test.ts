import { describe, expect, it } from 'vitest'
import { getPathMatch } from 'next/dist/shared/lib/router/utils/path-match'
import nextConfig from '../../../next.config.mjs'

// The security headers C4PO checks (web/<page>/<rule>), on every path this panel serves.
const EXPECTED = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'SAMEORIGIN',
  'Content-Security-Policy': "frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
}

// Next matches header sources this way at runtime (router-utils/filesystem.js).
const matches = (source: string, path: string) => getPathMatch(source, { strict: true })(path) !== false

async function headersFor(path: string): Promise<Record<string, string>> {
  const out: Record<string, string> = {}
  for (const route of await nextConfig.headers!()) {
    if (matches(route.source, path)) for (const h of route.headers) out[h.key] = h.value
  }
  return out
}

describe('security headers', () => {
  it.each(['/', '/extension', '/api/public/site-policy', '/api/extension/ready', '/_next/static/x.js'])('are sent on %s', async (path) => {
    expect(await headersFor(path)).toEqual(EXPECTED)
  })
})
