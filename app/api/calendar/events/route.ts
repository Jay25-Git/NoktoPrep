import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { rateLimited } from '@/lib/ratelimit'
import { googleEvents } from '@/lib/gcal'

export const dynamic = 'force-dynamic'
const DAY = /^\d{4}-\d{2}-\d{2}$/

/** Your Google Calendar events for a date range, read from the private iCal link saved in your profile. */
export async function GET(req: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  if (await rateLimited(supabase, 'calendar', 60, 600)) return NextResponse.json({ error: 'Too many calendar requests. Try again in a few minutes.' }, { status: 429 })
  const { data: p } = await supabase.from('profiles').select('google_ics_url, tz').eq('id', user.id).single()
  if (!p?.google_ics_url) return NextResponse.json({ events: [] })
  const q = req.nextUrl.searchParams
  const from = DAY.test(q.get('from') ?? '') ? q.get('from')! : new Date().toISOString().slice(0, 10)
  const to = DAY.test(q.get('to') ?? '') ? q.get('to')! : from
  if (new Date(to).getTime() - new Date(from).getTime() > 40 * 864e5) return NextResponse.json({ error: 'Range too long' }, { status: 400 })
  try {
    const events = await googleEvents(p.google_ics_url, from, to, p.tz || 'Asia/Kolkata')
    return NextResponse.json({ events }, { headers: { 'Cache-Control': 'private, max-age=300' } })
  } catch {
    return NextResponse.json({ error: 'Couldn’t read your Google Calendar link. Check it in Edit profile.' }, { status: 502 })
  }
}
