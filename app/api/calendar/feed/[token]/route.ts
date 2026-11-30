import { NextResponse, type NextRequest } from 'next/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { buildIcs } from '@/lib/ics'
import { localNow } from '@/lib/reminders'
import type { Item } from '@/lib/types'

export const dynamic = 'force-dynamic'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

/** Private calendar feed. Anyone with the link can read it (like Google's own secret address), so it can be reset. */
export async function GET(_req: NextRequest, ctx: { params: Promise<{ token: string }> }) {
  const raw = (await ctx.params).token.replace(/\.ics$/i, '')
  if (!UUID.test(raw)) return new NextResponse('Not found', { status: 404 })
  const db = createAdminClient()
  const { data: profile } = await db.from('profiles').select('id, name, tz').eq('calendar_token', raw).maybeSingle()
  if (!profile) return new NextResponse('Not found', { status: 404 })
  const { data: items } = await db.from('items').select('*').eq('owner', profile.id)
  const tz = profile.tz || 'Asia/Kolkata'
  const body = buildIcs((items ?? []) as Item[], { name: profile.name, tz, today: localNow(new Date(), tz).day })
  return new NextResponse(body, {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="noktoprep.ics"',
      'Cache-Control': 'private, max-age=900',
      'X-Robots-Tag': 'noindex',
    },
  })
}
