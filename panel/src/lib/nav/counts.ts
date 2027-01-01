import { navCount, plural, type NavCount } from './count'
import type { NavSummary } from './summary'

/** The number a menu link shows, by its href, or null: unknown while loading, and nothing at 0. */
export function navCountFor(href: string, s: NavSummary | null | undefined): NavCount | null {
  if (!s) return null
  switch (href) {
    case '/actions': return navCount(s.counts.drafts, `${plural(s.counts.drafts, 'draft waits', 'drafts wait')} for your approval`, true)
    case '/signals': return navCount(s.counts.signals, plural(s.counts.signals, 'scanned discussion', 'scanned discussions'))
    default:         return null
  }
}
