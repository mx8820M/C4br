// Copied from CompeteR-TG src/lib/ai/adapter.ts (the non-streaming half of CompeteR-2's).
import Anthropic from '@anthropic-ai/sdk'

/**
 * The non-streaming half of CompeteR-2's src/lib/ai/adapter.ts: everything in
 * CompeteR-TG that calls a model wants one JSON reply (Propose, signal
 * scoring, Recreate), so streaming and vision were left behind.
 */

export type AIProvider = 'claude' | 'openai' | 'deepseek'

export interface AIConfig {
  provider: AIProvider
  apiKey:   string
}

export interface AIPrompt {
  system:      string
  userMessage: string
}

const COMPLETE_MODELS: Record<AIProvider, string> = {
  // Same model as CompeteR-2's completeAI, so the copied prompts behave the same.
  claude:   'claude-haiku-4-5-20251001',
  openai:   'gpt-4o-mini',
  deepseek: 'deepseek-chat',
}

const OPENAI_BASE: Record<AIProvider, string> = {
  claude:   '',
  openai:   'https://api.openai.com/v1',
  deepseek: 'https://api.deepseek.com/v1',
}

// ── Non-streaming completion ──────────────────────────────────────────────────

export async function completeAI(
  config:    AIConfig,
  prompt:    AIPrompt,
  maxTokens = 600
): Promise<string> {
  if (config.provider === 'claude') {
    const client = new Anthropic({ apiKey: config.apiKey })
    const msg = await client.messages.create({
      model:      COMPLETE_MODELS.claude,
      max_tokens: maxTokens,
      system:     prompt.system,
      messages:   [{ role: 'user', content: prompt.userMessage }],
    })
    // Read by block type, not position: a response can open with a thinking block.
    const text = msg.content.find((b) => b.type === 'text')
    return text?.type === 'text' ? text.text : ''
  }

  const res = await fetch(`${OPENAI_BASE[config.provider]}/chat/completions`, {
    method:  'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${config.apiKey}` },
    body: JSON.stringify({
      model:      COMPLETE_MODELS[config.provider],
      max_tokens: maxTokens,
      messages:   [
        { role: 'system', content: prompt.system },
        { role: 'user',   content: prompt.userMessage },
      ],
    }),
  })

  if (!res.ok) {
    const err = await res.json().catch(() => ({})) as { error?: { message?: string } }
    throw new Error(err.error?.message ?? `${config.provider} API error: ${res.status}`)
  }

  const json = await res.json() as { choices?: Array<{ message?: { content?: string } }> }
  return json.choices?.[0]?.message?.content ?? ''
}
