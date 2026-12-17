/**
 * ext.competer.xyz is two Next.js apps on one origin (C4br docs/PLAN.md, "The panel"):
 *
 *   C4br   (public, GPL)  the part that controls the extension: /extension, the site policy and
 *                          its public endpoint, saved sites. Container `ext_panel`.
 *   C4ext                 everything else (channels, outbound, sources, Q&A …). Container `ext_app`.
 *
 * nginx routes the C4br prefixes below to `ext_panel` and the rest to `ext_app`
 * (deploy/nginx-ext.competer.xyz.conf in C4br; a test there checks the two agree). One origin
 * keeps the extension's gateway working on every page with no extension change.
 *
 * Mirrored byte for byte in both repositories (C4ext CI diffs it against C4br main).
 */
export type PanelApp = 'c4br' | 'c4ext'

/** Paths served by C4br. Everything else is C4ext's. `/_c4br` carries C4br's assets (assetPrefix). */
export const C4BR_PREFIXES = [
  '/extension',
  '/admin/site-policy',
  '/api/public/site-policy',
  '/api/admin/site-policy',
  '/api/sites',
  '/_c4br',
] as const

export function appFor(path: string): PanelApp {
  return C4BR_PREFIXES.some((p) => path === p || path.startsWith(`${p}/`)) ? 'c4br' : 'c4ext'
}

/** Which app this build is (next.config.mjs sets NEXT_PUBLIC_PANEL_APP). */
export const HERE: PanelApp = process.env.NEXT_PUBLIC_PANEL_APP === 'c4br' ? 'c4br' : 'c4ext'

/**
 * Whether a link can use client-side navigation. A path of the other app needs a full page
 * load: Next's router would look for it in this app and show a 404.
 */
export const servedHere = (path: string) => appFor(path) === HERE
