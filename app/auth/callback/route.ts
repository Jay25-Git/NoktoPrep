import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { safeNext } from '@/lib/auth'

/** Landing point for email confirmation, password reset and Google sign-in links. */
export async function GET(request: NextRequest) {
  const url = request.nextUrl
  const next = safeNext(url.searchParams.get('next'))
  const code = url.searchParams.get('code')
  const err = url.searchParams.get('error_description') || url.searchParams.get('error')

  const fail = (msg: string) => {
    const to = new URL('/login', url.origin)
    to.searchParams.set('error', msg)
    return NextResponse.redirect(to)
  }
  if (err) return fail(/expired/i.test(err) ? 'That link has expired. Ask for a new one.' : 'That sign-in link didn’t work. Please try again.')
  if (!code) return fail('That link is missing information. Please try again.')

  const supabase = await createClient()
  const { error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) {
    return fail(
      /verifier|code challenge/i.test(error.message)
        ? 'Open the link in the same browser you signed up in, or just sign in below.'
        : 'That link has expired or was already used. Sign in, or ask for a new link.',
    )
  }
  return NextResponse.redirect(new URL(next, url.origin))
}
