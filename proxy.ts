import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { supabaseEnv } from '@/lib/supabase/env'

// Keeps the Supabase session fresh and sends signed-out visitors to /login.
export async function proxy(request: NextRequest) {
  // Safety net: if Supabase sends a sign-in code to the home page (it falls back to the Site URL when the
  // requested return address isn't in its Redirect URLs list), finish the sign-in instead of showing the landing page.
  const sp = request.nextUrl.searchParams
  if (request.nextUrl.pathname === '/' && (sp.has('code') || sp.has('error_description'))) {
    const url = request.nextUrl.clone()
    url.pathname = '/auth/callback'
    if (!sp.has('next')) url.searchParams.set('next', '/')
    return NextResponse.redirect(url)
  }

  let response = NextResponse.next({ request })

  const supabase = createServerClient(
    supabaseEnv().url,
    supabaseEnv().key,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          response = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
        },
      },
    },
  )

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const path = request.nextUrl.pathname
  // Pages anyone can open while signed out.
  const PUBLIC = ['/login', '/signup', '/forgot', '/check-email', '/auth/callback', '/terms', '/privacy']
  // Pages a signed-in person doesn't need (send them to the app instead).
  const GUEST_ONLY = ['/login', '/signup', '/forgot', '/check-email']
  const isPublic = path === '/' || PUBLIC.some((p) => path === p || path.startsWith(p + '/'))

  if (!user && !isPublic) {
    const url = request.nextUrl.clone()
    url.pathname = '/login'
    url.search = `?next=${encodeURIComponent(path)}`
    return NextResponse.redirect(url)
  }
  if (user && GUEST_ONLY.some((p) => path === p)) {
    const url = request.nextUrl.clone()
    url.pathname = '/'
    url.search = ''
    return NextResponse.redirect(url)
  }
  return response
}

export const config = {
  // Skipped: static files, the PWA files, the calendar feed (Google fetches it without logging in)
  // and the cron endpoint (protected by CRON_SECRET instead).
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|sw\\.js|manifest\\.webmanifest|offline\\.html|busy\\.html|icons/|api/calendar/feed/|api/cron/|api/health|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)',
  ],
}
