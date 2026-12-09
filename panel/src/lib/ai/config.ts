// Copied from CompeteR-TG src/lib/ai/config.ts.
import { safeDecrypt } from '@/lib/utils/encrypt'
import type { AIConfig, AIProvider } from './adapter'

interface ProfileKeys {
  ai_provider?:      string | null
  claude_api_key?:   string | null
  openai_api_key?:   string | null
  deepseek_api_key?: string | null
}

/**
 * The user's own key for their chosen provider, or null.
 *
 * Unlike CompeteR-2 there is no shared platform key and no free tier: every
 * model call is paid for by the user's own key, so there is nothing to meter.
 */
export function getAIConfig(profile: ProfileKeys | null): AIConfig | null {
  const provider = ((profile?.ai_provider ?? 'claude') as AIProvider)
  const encrypted: Record<AIProvider, string | null | undefined> = {
    claude:   profile?.claude_api_key,
    openai:   profile?.openai_api_key,
    deepseek: profile?.deepseek_api_key,
  }
  const apiKey = safeDecrypt(encrypted[provider])
  return apiKey ? { provider, apiKey } : null
}

export const NO_KEY_MESSAGE = 'Drafting needs your own AI API key. Add one in CompeteR → Settings.'
