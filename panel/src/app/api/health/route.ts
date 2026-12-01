import { NextResponse } from 'next/server'
import { missingServiceRoleConfig } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

/** Which runtime settings are present (never their values). For the deploy check and Docker's healthcheck. */
export async function GET() {
  const checks = {
    supabase_service_role: missingServiceRoleConfig().length === 0,
    admin_emails:          !!process.env.ADMIN_EMAILS?.trim(),
    app_url:               !!process.env.NEXT_PUBLIC_APP_URL,
    competer_url:          !!process.env.NEXT_PUBLIC_COMPETER_URL,
  }
  return NextResponse.json({ ok: Object.values(checks).every(Boolean), checks })
}
