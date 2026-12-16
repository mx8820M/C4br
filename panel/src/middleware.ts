import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { authCookieOptions } from '@/lib/supabase/cookies'
import { competerLoginUrl, competerUrl, publicUrl } from '@/lib/competer'
import { isAdminEmail } from '@/lib/auth/admin'

/**
 * Pages that need a session. /extension is public: it only shows the extension in this browser.
 * This app serves only the extension controls (src/lib/panel-apps.ts); C4ext guards its own pages.
 */
const PROTECTED = ['/admin']

/**
 * CompeteR-TG's middleware, adapted: refreshes the shared Supabase session on every request.
 * The panel has no login pages of its own: CompeteR-2 owns sign-up and sign-in (module mode,
 * NEXT_PUBLIC_COMPETER_URL). Without that URL (local development) signed-out visitors land on
 * /extension, which needs no account.
 */
export async function middleware(request: NextRequest) {
  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      ...authCookieOptions(),
      cookies: {
        getAll() { return request.cookies.getAll() },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    },
  )

  // Refresh the session — do NOT remove this call. An unreachable Supabase means "signed out".
  const user = await supabase.auth.getUser().then((r) => r.data.user, () => null)
  const { pathname } = request.nextUrl
  const to = (path: string) => {
    const url = request.nextUrl.clone()
    url.pathname = path
    url.search = ''
    return NextResponse.redirect(url)
  }

  // Admin pages: ADMIN_EMAILS only. Not the boundary (every /api/admin route checks again).
  if (user && (pathname === '/admin' || pathname.startsWith('/admin/')) && !isAdminEmail(user.email)) return to('/dashboard')

  // In production nginx sends / to C4ext; only a standalone run of this app gets here.
  if (pathname === '/') return to('/extension')
  const isProtected = PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`))
  if (!user && isProtected) {
    const competer = competerUrl()
    if (!competer) return to('/extension')
    const next = `${pathname}${request.nextUrl.search}`
    return NextResponse.redirect(competerLoginUrl(competer, publicUrl(next, request.nextUrl.origin)))
  }
  return response
}

export const config = {
  matcher: [
    // Public and session-less: health, the public site policy, static files.
    '/((?!_next/static|_next/image|favicon.ico|api/health|api/public/|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
