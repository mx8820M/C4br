import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { C4BR_PREFIXES, appFor } from './panel-apps'

describe('which app serves a path', () => {
  it('sends the extension controls to C4br and everything else to C4ext', () => {
    expect(appFor('/extension')).toBe('c4br')
    expect(appFor('/admin/site-policy')).toBe('c4br')
    expect(appFor('/api/admin/site-policy/123')).toBe('c4br')
    expect(appFor('/api/public/site-policy')).toBe('c4br')
    expect(appFor('/_c4br/_next/static/x.js')).toBe('c4br')
    expect(appFor('/dashboard')).toBe('c4ext')
    expect(appFor('/admin/destinations')).toBe('c4ext')
    expect(appFor('/extensions')).toBe('c4ext')
    expect(appFor('/api/ext/ready')).toBe('c4ext')
  })

  it('nginx routes exactly these prefixes to the C4br container', () => {
    const conf = readFileSync(fileURLToPath(new URL('../../../deploy/nginx-ext.competer.xyz.conf', import.meta.url)), 'utf8')
    const routed = [...conf.matchAll(/location\s+(=|\^~)\s+(\/[^\s{]*)\s*\{[^}]*\$ext_panel/g)].map((m) => `${m[1]} ${m[2]}`)
    // Each prefix exactly (=) and below it (^~ prefix/), so /extensions is not caught; /_c4br/ only below.
    const expected = C4BR_PREFIXES.flatMap((p) => (p === '/_c4br' ? [`^~ ${p}/`] : [`= ${p}`, `^~ ${p}/`]))
    expect(routed.sort()).toEqual(expected.sort())
    // Anything else goes to C4ext.
    expect(conf).toMatch(/location \/ \{\s*set \$ext_app/)
  })
})
