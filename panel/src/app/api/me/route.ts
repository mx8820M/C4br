import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { isAdminEmail } from '@/lib/auth/admin'

export const dynamic = 'force-dynamic'

/** Who is signed in, and whether to show the admin link (the routes check again). */
export async function GET() {
  const supabase = await createClient()
  const user = await supabase.auth.getUser().then((r) => r.data.user, () => null)
  if (!user) return NextResponse.json({ signedIn: false, is_admin: false })
  return NextResponse.json({ signedIn: true, email: user.email ?? null, is_admin: isAdminEmail(user.email) })
}
