/**
 * The live site policy the extension downloads (C4br docs/PLAN.md, Site policy C9).
 *
 * A live list may only BLOCK a site, LOWER its limits, or RECOMMEND destinations; the
 * extension ignores anything looser than the limits bundled in its release. The admin input
 * here is already bounded so the panel can't even publish a grade above what R1 allows.
 * The served shape is the extension's `LivePolicySchema` (extension/core/policy/site-policy.ts);
 * a test parses this output with the extension's own parser.
 */
import { z } from 'zod'
import type { PolicyEntry } from '@/types/database'

/** The highest grade any release may use today (R1: G1, prefill). */
export const MAX_LIVE_GRADE = 1

const LABEL = /^(?!-)[a-z0-9-]{1,63}(?<!-)$/

/** Same rule as the extension: an exact hostname, or `*.` + hostname (subdomains only). */
export function isValidPattern(p: string): boolean {
  const host = p.startsWith('*.') ? p.slice(2) : p
  if (host.length === 0 || host.length > 253) return false
  const labels = host.split('.')
  return labels.length >= 2 && labels.every((l) => LABEL.test(l))
}

export const EntryInput = z
  .object({
    host: z.string().trim().toLowerCase().max(253).refine(isValidPattern, 'Enter a hostname like www.example.com or *.example.org'),
    blocked: z.boolean().default(false),
    max_grade: z.number().int().min(0).max(MAX_LIVE_GRADE).nullable().default(null),
    daily_cap: z.number().int().min(0).max(10_000).nullable().default(null),
    min_spacing_seconds: z.number().int().min(0).max(86_400).nullable().default(null),
    note: z.string().trim().max(1000).nullable().default(null),
    /** Why the change was made: kept in the public history. */
    reason: z.string().trim().min(3, 'Say why, in a few words').max(500),
  })
  .strict()
export type EntryInput = z.infer<typeof EntryInput>

export interface LivePolicy {
  version: number
  issuedAt: string
  rules: Array<{ host: string; blocked?: boolean; maxGrade?: number; dailyCap?: number; minSpacingSeconds?: number; note?: string }>
  recommended: Array<{ host: string; name: string; kind: 'community' | 'forum' | 'directory' | 'other'; note?: string }>
}

/**
 * Build the public document. `version` comes from the append-only history, so it only ever
 * grows; the extension refuses a list older than the one it has.
 */
export function buildLivePolicy(
  entries: readonly PolicyEntry[],
  version: number,
  now: Date,
  recommended: LivePolicy['recommended'] = [],
): LivePolicy {
  const rules = [...entries]
    .sort((a, b) => a.host.localeCompare(b.host))
    .map((e) => {
      const r: LivePolicy['rules'][number] = { host: e.host }
      if (e.blocked) r.blocked = true
      if (e.max_grade !== null) r.maxGrade = Math.min(e.max_grade, MAX_LIVE_GRADE)
      if (e.daily_cap !== null) r.dailyCap = e.daily_cap
      if (e.min_spacing_seconds !== null) r.minSpacingSeconds = e.min_spacing_seconds
      if (e.note) r.note = e.note.slice(0, 1000)
      return r
    })
  return { version: Math.max(1, version), issuedAt: now.toISOString(), rules, recommended: [...recommended] }
}
