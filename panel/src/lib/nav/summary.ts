import type { NavConnections } from './connections'

/**
 * What the side menu shows next to its pages and in its bottom card. Served by
 * C4ext (GET /api/nav/summary there, src/lib/nav/read-summary.ts) for both apps
 * on ext.competer.xyz; counts and states only. Mirrored in C4ext.
 */
export interface NavSummary extends NavConnections {
  counts: {
    /** Outbound drafts waiting for the user's approval. */
    drafts: number
    /** Signals: scanned discussions, as the page lists them. */
    signals: number
  }
}
