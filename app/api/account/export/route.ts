import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { rateLimited } from '@/lib/ratelimit'

export const dynamic = 'force-dynamic'

/** Download everything NoktoPrep stores about you, as JSON. */
export async function GET() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  if (await rateLimited(supabase, 'export', 10, 3600)) return NextResponse.json({ error: 'Too many exports. Try again in an hour.' }, { status: 429 })

  const [profile, items, completions, goals, devices] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    supabase.from('items').select('*').order('created_at'),
    supabase.from('completions').select('*').order('day'),
    supabase.from('goals').select('*').order('created_at'),
    supabase.from('push_subscriptions').select('device, created_at'),
  ])
  const body = {
    exported_at: new Date().toISOString(),
    account: { id: user.id, email: user.email, created_at: user.created_at, sign_in_methods: user.app_metadata?.providers ?? [] },
    profile: profile.data,
    tiles: items.data ?? [],
    ticks: completions.data ?? [],
    goals: goals.data ?? [],
    notification_devices: devices.data ?? [],
  }
  const day = new Date().toISOString().slice(0, 10)
  return new NextResponse(JSON.stringify(body, null, 2), {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="noktoprep-export-${day}.json"`,
      'Cache-Control': 'no-store',
    },
  })
}
