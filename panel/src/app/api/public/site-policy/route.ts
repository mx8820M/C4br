import { NextResponse } from 'next/server'
import { getSupabaseAdmin, missingServiceRoleConfig } from '@/lib/supabase/admin'
import { buildLivePolicy } from '@/lib/site-policy'
import { currentVersion, listDestinations, listEntries } from '@/lib/server/site-policy'
import { toRecommended } from '@/lib/outbound'

export const dynamic = 'force-dynamic'

/**
 * The live site policy the C4br extension fetches every 48 hours. Public on purpose: it holds
 * no user data, and anyone may read what the extension is told. It can only block, lower
 * limits or recommend; the extension ignores anything looser than its bundled limits.
 * Read with the service role because the ext_ tables have no public policies.
 */
export async function GET() {
  if (missingServiceRoleConfig().length > 0) return NextResponse.json({ error: 'Not configured' }, { status: 503 })
  try {
    const admin = getSupabaseAdmin()
    const [entries, version, destinations] = await Promise.all([listEntries(admin), currentVersion(admin), listDestinations(admin, true)])
    return NextResponse.json(buildLivePolicy(entries, version, new Date(), toRecommended(destinations)), {
      headers: { 'Cache-Control': 'public, max-age=300', 'Access-Control-Allow-Origin': '*' },
    })
  } catch {
    return NextResponse.json({ error: 'Unavailable' }, { status: 503 })
  }
}
