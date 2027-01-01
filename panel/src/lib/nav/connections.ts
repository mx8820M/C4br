/**
 * What the card at the bottom of the side menu shows
 * (src/components/layout/SideMenuFooter.tsx): the AI the user drafts with and
 * which integrations are connected. States and a provider's name only, never a
 * key. The same file in C4tg, C4br's panel and C4ext. C422's own version is
 * src/lib/nav/summary.ts there.
 */

export const AI_PROVIDERS = ['claude', 'openai', 'deepseek', 'openrouter'] as const
export type AiProvider = (typeof AI_PROVIDERS)[number]

/** Linked and usable, linked but asking for a new sign-in, or not linked. */
export type ConnectionState = 'connected' | 'reconnect' | 'off'

export interface NavConnections {
  ai: { provider: AiProvider; hasKey: boolean }
  /** An integration this project does not know (a test project without C422) is left out. */
  integrations: { linkedin?: ConnectionState; telegram?: ConnectionState; apify?: ConnectionState }
}

const KEY_COLUMN: Record<AiProvider, string> = {
  claude: 'claude_api_key', openai: 'openai_api_key', deepseek: 'deepseek_api_key', openrouter: 'openrouter_api_key',
}

/** The provider and whether its key is saved, from a `profiles` row. */
export function aiOf(profile: Record<string, unknown> | null | undefined): NavConnections['ai'] {
  const raw = profile?.ai_provider
  const provider = (AI_PROVIDERS as readonly unknown[]).includes(raw) ? (raw as AiProvider) : 'claude'
  return { provider, hasKey: !!profile?.[KEY_COLUMN[provider]] }
}

/**
 * A usable account wins; "reconnect" only when no other one works. Interrupted,
 * held or locked accounts are still linked: they recover without the user.
 */
export function accountsState(statuses: readonly (string | null)[]): ConnectionState {
  if (statuses.length === 0) return 'off'
  return statuses.some((s) => s !== 'disconnected') ? 'connected' : 'reconnect'
}
