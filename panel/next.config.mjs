// Security headers on every path this panel serves (C4PO checks them as web/<page>/<rule>).
// C4ext sets the same ones for its own paths on ext.competer.xyz.
const SECURITY_HEADERS = [
  { key: 'Strict-Transport-Security', value: 'max-age=31536000' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
  // No script rules yet: that needs per-request nonces (a later step).
  { key: 'Content-Security-Policy', value: "frame-ancestors 'self'; object-src 'none'; base-uri 'self'" },
]

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Minimal self-contained server bundle for Docker (.next/standalone), as CompeteR-2 and CompeteR-TG.
  output: 'standalone',
  // The image optimizer is off: no page uses next/image. /_next/image answers 404.
  images: { unoptimized: true },
  async headers() {
    return [{ source: '/(.*)', headers: SECURITY_HEADERS }]
  },
  // ext.competer.xyz serves two apps on one origin (src/lib/panel-apps.ts). This one's assets
  // load from /_c4br/_next/…, which nginx strips back to /_next/… for this container, so they
  // never collide with C4ext's /_next/…. Development (next dev) serves them at /_next as usual.
  assetPrefix: process.env.NODE_ENV === 'production' ? '/_c4br' : undefined,
  env: { NEXT_PUBLIC_PANEL_APP: 'c4br' },
}

export default nextConfig
