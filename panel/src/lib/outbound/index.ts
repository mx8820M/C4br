/**
 * Outbound channels, curated destinations, proposals and saved sites (C4br #5, migration 002).
 *
 * Every input is bounded here with the same limits as the table CHECKs, so a bad request gets
 * a readable 400 instead of a constraint error. Hostnames follow the extension's rule
 * (`isValidPattern`): an exact hostname, or `*.` + hostname for its subdomains.
 */
import { z } from 'zod'
import { isValidPattern, type LivePolicy } from '@/lib/site-policy'
import type { Destination, OutboundChannel } from '@/types/database'

export const KINDS = ['community', 'forum', 'directory', 'other'] as const
export const KIND_LABEL: Record<(typeof KINDS)[number], string> = { community: 'Community', forum: 'Forum', directory: 'Directory', other: 'Other' }

/** The most hostnames the extension asks for in one prompt (its MAX_HOSTS_PER_REQUEST). */
export const MAX_HOSTS_PER_REQUEST = 20
/** The most saved sites per user. */
export const MAX_SAVED_SITES = 200

const host = z.string().trim().toLowerCase().max(253).refine(isValidPattern, 'Enter a hostname like forum.example.org (no https://, no path)')
const https = z.string().trim().max(2048).refine((u) => {
  try { return new URL(u).protocol === 'https:' } catch { return false }
}, 'Enter a full https:// address')
const opt = (max: number) => z.string().trim().max(max).nullable().default(null).transform((v) => (v ? v : null))
const optUrl = https.nullable().default(null).or(z.literal('').transform(() => null))

/** The hostname of an https URL, or null. */
export function hostOf(url: string): string | null {
  try {
    const u = new URL(url)
    return u.protocol === 'https:' ? u.hostname.toLowerCase() : null
  } catch {
    return null
  }
}

export const ChannelInput = z
  .object({
    name: z.string().trim().min(1, 'Give it a name').max(120),
    kind: z.enum(KINDS).default('community'),
    host,
    url: optUrl,
    destination_id: z.string().uuid().nullable().default(null),
    language: opt(50),
    tone: opt(500),
    notes: opt(1000),
    daily_cap: z.number().int().min(0).max(10_000).nullable().default(null),
    min_spacing_seconds: z.number().int().min(0).max(86_400).nullable().default(null),
  })
  .strict()
  .refine((c) => !c.url || hostOf(c.url) === c.host || (c.host.startsWith('*.') && (hostOf(c.url) ?? '').endsWith(c.host.slice(1))), {
    message: 'The address must be on the hostname you entered',
    path: ['url'],
  })
export type ChannelInput = z.infer<typeof ChannelInput>

export const DestinationInput = z
  .object({
    name: z.string().trim().min(1, 'Give it a name').max(200),
    kind: z.enum(KINDS).default('community'),
    host,
    url: optUrl,
    notes: opt(2000),
    rules_summary: opt(2000),
    tested_by: opt(200),
    tested_at: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD').nullable().default(null).or(z.literal('').transform(() => null)),
    active: z.boolean().default(true),
  })
  .strict()
export type DestinationInput = z.infer<typeof DestinationInput>

export const ProposalInput = z
  .object({
    kind: z.enum(['add_site', 'removed_post']),
    host,
    url: optUrl,
    note: opt(1000),
  })
  .strict()
export type ProposalInput = z.infer<typeof ProposalInput>

export const DecisionInput = z
  .object({
    status: z.enum(['approved', 'rejected']),
    admin_note: opt(1000),
    /** add_site only: also list it as a curated destination. */
    destination: z.object({ name: z.string().trim().min(1).max(200), kind: z.enum(KINDS) }).strict().nullable().default(null),
  })
  .strict()
export type DecisionInput = z.infer<typeof DecisionInput>

export const SitesInput = z.object({ hosts: z.array(host).max(MAX_SAVED_SITES) }).strict()

/**
 * The caps the panel pushes to the extension (`rules.set`) as its user rules. Only channels
 * with a cap produce a rule; when several channels share a hostname the strictest value wins.
 * The extension merges these strictest-wins too, so they can only ever tighten.
 */
export function toUserRules(channels: readonly Pick<OutboundChannel, 'host' | 'daily_cap' | 'min_spacing_seconds'>[]) {
  const by = new Map<string, { host: string; dailyCap?: number; minSpacingSeconds?: number }>()
  for (const c of channels) {
    if (c.daily_cap === null && c.min_spacing_seconds === null) continue
    const r = by.get(c.host) ?? { host: c.host }
    if (c.daily_cap !== null) r.dailyCap = r.dailyCap === undefined ? c.daily_cap : Math.min(r.dailyCap, c.daily_cap)
    if (c.min_spacing_seconds !== null) r.minSpacingSeconds = r.minSpacingSeconds === undefined ? c.min_spacing_seconds : Math.max(r.minSpacingSeconds, c.min_spacing_seconds)
    by.set(c.host, r)
  }
  return [...by.values()].sort((a, b) => a.host.localeCompare(b.host))
}

/** Active curated destinations as the live list's `recommended` (the extension's RecommendationSchema). */
export function toRecommended(destinations: readonly Destination[]): LivePolicy['recommended'] {
  return destinations
    .filter((d) => d.active)
    .sort((a, b) => a.host.localeCompare(b.host) || a.name.localeCompare(b.name))
    .map((d) => {
      const r: LivePolicy['recommended'][number] = { host: d.host, name: d.name.slice(0, 200), kind: d.kind }
      const note = d.rules_summary ?? d.notes
      if (note) r.note = note.slice(0, 1000)
      return r
    })
}

/** Split saved hosts into batches the extension accepts in one prompt. */
export function batches<T>(items: readonly T[], size = MAX_HOSTS_PER_REQUEST): T[][] {
  const out: T[][] = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}
