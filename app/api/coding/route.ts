import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { rateLimited } from '@/lib/ratelimit'
import { fetchCodeChef, fetchCodeforces, fetchGitHub, fetchLeetCode } from '@/lib/coding'
import type { CodingStats } from '@/lib/types'

export const dynamic = 'force-dynamic'

/** Signed-in users only. Reads usernames from the caller's own profile, never from the request. */
export async function GET(request: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  if (await rateLimited(supabase, 'coding', 40, 600)) return NextResponse.json({ error: 'Too many refreshes. Try again in a few minutes.' }, { status: 429 })

  const { data: profile } = await supabase
    .from('profiles')
    .select('github_username, leetcode_username, codeforces_handle, codechef_handle')
    .eq('id', user.id)
    .single()

  // The viewer's local date and timezone, so "today" and streaks match their day.
  const q = request.nextUrl.searchParams
  const todayParam = q.get('today') ?? ''
  const today = /^\d{4}-\d{2}-\d{2}$/.test(todayParam) ? todayParam : new Date().toISOString().slice(0, 10)
  const tzRaw = Number(q.get('tzo'))
  const tzOffset = Number.isInteger(tzRaw) && Math.abs(tzRaw) <= 840 ? tzRaw : 0

  const [github, leetcode, codeforces, codechef] = await Promise.all([
    profile?.github_username ? fetchGitHub(profile.github_username, today) : null,
    profile?.leetcode_username ? fetchLeetCode(profile.leetcode_username, today, tzOffset) : null,
    profile?.codeforces_handle ? fetchCodeforces(profile.codeforces_handle, today, tzOffset) : null,
    profile?.codechef_handle ? fetchCodeChef(profile.codechef_handle, today) : null,
  ])

  const body: CodingStats = { github, leetcode, codeforces, codechef, fetchedAt: new Date().toISOString() }
  return NextResponse.json(body, { headers: { 'Cache-Control': 'private, max-age=300' } })
}
