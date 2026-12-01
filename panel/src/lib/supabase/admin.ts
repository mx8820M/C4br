import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { Database } from '@/types/database'

let cached: SupabaseClient<Database> | undefined

/**
 * Thrown when the service-role credentials are absent at runtime.
 *
 * `SUPABASE_SERVICE_ROLE_KEY` is runtime-only — the Dockerfile bakes just the
 * NEXT_PUBLIC_* vars, the rest come from `env_file:` — so a container started
 * without the env file reaches this. Previously `createClient` threw its own
 * "supabaseKey is required" straight out of a route handler, which Next answers
 * with a 500 and NO body, so the browser reported "Unexpected end of JSON input"
 * and the real cause stayed invisible.
 */
export class MissingServiceRoleConfig extends Error {
  constructor(public readonly missing: string[]) {
    super(`Server is missing required configuration: ${missing.join(', ')}`)
    this.name = 'MissingServiceRoleConfig'
  }
}

/** Returns the names of any absent service-role env vars. Empty means configured. */
export function missingServiceRoleConfig(): string[] {
  const missing: string[] = []
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL) missing.push('NEXT_PUBLIC_SUPABASE_URL')
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) missing.push('SUPABASE_SERVICE_ROLE_KEY')
  return missing
}

// Service-role client — bypasses RLS. ONLY use in server-side API routes.
// Constructed lazily so a missing SUPABASE_SERVICE_ROLE_KEY doesn't crash the
// build (module import) — it only throws if actually used without the key set.
export function getSupabaseAdmin(): SupabaseClient<Database> {
  if (!cached) {
    const missing = missingServiceRoleConfig()
    if (missing.length > 0) throw new MissingServiceRoleConfig(missing)

    cached = createClient<Database>(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!,
      { auth: { autoRefreshToken: false, persistSession: false } },
    )
  }
  return cached
}
