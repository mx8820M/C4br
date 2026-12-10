/** @type {import('next').NextConfig} */
const nextConfig = {
  // Minimal self-contained server bundle for Docker (.next/standalone), as CompeteR-2 and CompeteR-TG.
  output: 'standalone',
  // src/instrumentation.ts: the hourly retention sweep (Next 14 needs this flag).
  experimental: { instrumentationHook: true },
}

export default nextConfig
