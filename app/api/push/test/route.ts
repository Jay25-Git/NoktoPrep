import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { rateLimited } from '@/lib/ratelimit'
import { pushReady, sendPush, type Sub } from '@/lib/push'

export const dynamic = 'force-dynamic'

/** Sends a test notification to the signed-in user's own devices. */
export async function POST() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  if (await rateLimited(supabase, 'push-test', 6, 600)) return NextResponse.json({ error: 'Too many test notifications. Try again in a few minutes.' }, { status: 429 })
  if (!pushReady()) return NextResponse.json({ error: 'Notifications aren’t set up on the server yet (VAPID keys missing).' }, { status: 500 })
  const { data: subs } = await supabase.from('push_subscriptions').select('id, endpoint, p256dh, auth')
  if (!subs?.length) return NextResponse.json({ error: 'No devices have notifications turned on yet.' }, { status: 400 })
  let sent = 0
  for (const s of subs as Sub[]) {
    const r = await sendPush(s, { title: 'NoktoPrep reminders are on', body: 'You’ll get a heads-up before your tiles start.', url: '/', tag: 'test' })
    if (r === 'sent') sent++
    if (r === 'gone') await supabase.from('push_subscriptions').delete().eq('id', s.id)
  }
  return NextResponse.json({ sent, devices: subs.length })
}
