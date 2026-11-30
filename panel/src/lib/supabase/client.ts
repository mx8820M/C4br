import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@/types/database'
import { authCookieOptions, dropHostOnlyAuthCookies } from './cookies'

let client: ReturnType<typeof createBrowserClient<Database>> | undefined

export function createClient() {
  if (!client) {
    // Before the client reads cookies: a stale host-only session would shadow the shared one.
    dropHostOnlyAuthCookies()
    client = createBrowserClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      authCookieOptions(),
    )
  }
  return client
}
