import { NextResponse, type NextRequest } from 'next/server'
import { timingSafeEqual } from 'node:crypto'
import { createAdminClient } from '@/lib/supabase/admin'
import { pushReady, sendPush, type Sub } from '@/lib/push'
import { dueNotices, localNow } from '@/lib/reminders'
import type { Item } from '@/lib/types'

export const dynamic = 'force-dynamic'

function authorized(req: NextRequest) {
  const secret = process.env.CRON_SECRET
  const got = req.headers.get('authorization') ?? ''
  if (!secret || secret.length < 16) return false
  const want = `Bearer ${secret}`
  return got.length === want.length && timingSafeEqual(Buffer.from(got), Buffer.from(want))
}

/** Called every 5 minutes by the Netlify scheduled function. Sends due reminders to every device. */
export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 })
  if (!pushReady()) return NextResponse.json({ error: 'VAPID keys not set' }, { status: 500 })
  const db = createAdminClient()
  const now = new Date()

  const { data: subs, error: subErr } = await db.from('push_subscriptions').select('id, user_id, endpoint, p256dh, auth')
  if (subErr) return NextResponse.json({ error: subErr.message }, { status: 500 })
  const users = [...new Set((subs ?? []).map((s) => s.user_id as string))]
  if (!users.length) return NextResponse.json({ sent: 0, users: 0 })

  const [{ data: profiles }, { data: items }] = await Promise.all([
    db.from('profiles').select('id, tz, evening_checkin, evening_time').in('id', users),
    db.from('items').select('*').in('owner', users),
  ])
  const itemIds = (items ?? []).map((i) => i.id as string)
  const since = new Date(now.getTime() - 2 * 864e5).toISOString().slice(0, 10)
  const { data: ticks } = itemIds.length
    ? await db.from('completions').select('item_id, day').in('item_id', itemIds).gte('day', since)
    : { data: [] as { item_id: string; day: string }[] }

  let sent = 0
  let removed = 0
  for (const p of profiles ?? []) {
    const tz = (p.tz as string) || 'Asia/Kolkata'
    const { day } = localNow(now, tz)
    const own = (items ?? []).filter((i) => i.owner === p.id) as Item[]
    const doneToday = new Set(
      (ticks ?? []).filter((t) => t.day === day || own.some((i) => i.id === t.item_id && !i.repeat_daily && i.day === t.day)).map((t) => t.item_id as string),
    )
    const due = dueNotices({ now, tz, items: own, doneToday, eveningCheckin: !!p.evening_checkin, eveningTime: String(p.evening_time ?? '21:00') })
    if (!due.length) continue

    // Claim each notice in the log first; only newly claimed ones are sent (no duplicates across runs).
    const { data: claimed } = await db
      .from('notification_log')
      .upsert(due.map((d) => ({ user_id: p.id, kind: d.kind, ref: d.ref, day: d.day })), { onConflict: 'user_id,kind,ref,day', ignoreDuplicates: true })
      .select('kind, ref, day')
    const fresh = due.filter((d) => (claimed ?? []).some((c) => c.kind === d.kind && c.ref === d.ref && c.day === d.day))
    const devices = (subs ?? []).filter((s) => s.user_id === p.id) as (Sub & { user_id: string })[]
    for (const n of fresh) {
      for (const s of devices) {
        const r = await sendPush(s, { title: n.title, body: n.body, url: n.url, tag: n.tag })
        if (r === 'sent') sent++
        if (r === 'gone') {
          await db.from('push_subscriptions').delete().eq('id', s.id)
          removed++
        }
      }
    }
  }
  // Keep the log small.
  await db.from('notification_log').delete().lt('day', new Date(now.getTime() - 14 * 864e5).toISOString().slice(0, 10))
  return NextResponse.json({ sent, removed, users: users.length })
}
