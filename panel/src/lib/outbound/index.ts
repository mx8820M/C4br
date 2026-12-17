/**
 * What the slim C4br panel needs of the outbound model (migration 002): saved sites for the
 * /extension page, and curated destinations as the live list's `recommended`.
 *
 * Channels, destinations admin and proposals are C4ext's (ext.competer.xyz serves both apps on
 * one origin). Hostnames follow the extension's rule (`isValidPattern`).
 */
import { z } from 'zod'
import { isValidPattern, type LivePolicy } from '@/lib/site-policy'
import type { Destination } from '@/types/database'

/** The most hostnames the extension asks for in one prompt (its MAX_HOSTS_PER_REQUEST). */
export const MAX_HOSTS_PER_REQUEST = 20
/** The most saved sites per user. */
export const MAX_SAVED_SITES = 200

const host = z.string().trim().toLowerCase().max(253).refine(isValidPattern, 'Enter a hostname like forum.example.org (no https://, no path)')

export const SitesInput = z.object({ hosts: z.array(host).max(MAX_SAVED_SITES) }).strict()

/**
 * The kinds every shipped extension version parses (`RecommendationSchema` in
 * extension/core/policy/site-policy.ts). C4ext may store more kinds (social media, startup
 * programs); those are published as `other`, so a new kind never needs a store review and an
 * older extension never rejects the whole live list over one destination.
 */
export const RECOMMENDED_KINDS = ['community', 'forum', 'directory', 'other'] as const
type RecommendedKind = (typeof RECOMMENDED_KINDS)[number]

export function recommendedKind(kind: string): RecommendedKind {
  return (RECOMMENDED_KINDS as readonly string[]).includes(kind) ? (kind as RecommendedKind) : 'other'
}

/** Active curated destinations as the live list's `recommended` (the extension's RecommendationSchema). */
export function toRecommended(destinations: readonly Destination[]): LivePolicy['recommended'] {
  return destinations
    .filter((d) => d.active)
    .sort((a, b) => a.host.localeCompare(b.host) || a.name.localeCompare(b.name))
    .map((d) => {
      const r: LivePolicy['recommended'][number] = { host: d.host, name: d.name.slice(0, 200), kind: recommendedKind(d.kind) }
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
