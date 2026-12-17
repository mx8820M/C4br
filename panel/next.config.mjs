/** @type {import('next').NextConfig} */
const nextConfig = {
  // Minimal self-contained server bundle for Docker (.next/standalone), as CompeteR-2 and CompeteR-TG.
  output: 'standalone',
  // ext.competer.xyz serves two apps on one origin (src/lib/panel-apps.ts). This one's assets
  // load from /_c4br/_next/…, which nginx strips back to /_next/… for this container, so they
  // never collide with C4ext's /_next/…. Development (next dev) serves them at /_next as usual.
  assetPrefix: process.env.NODE_ENV === 'production' ? '/_c4br' : undefined,
  env: { NEXT_PUBLIC_PANEL_APP: 'c4br' },
}

export default nextConfig
