import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/** For uptime monitors (e.g. UptimeRobot): checks the app and the database answer. No secrets are returned. */
export async function GET() {
  const started = Date.now()
  let db: 'ok' | 'down' = 'down'
  try {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL
    const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
    if (url && key) {
      const r = await fetch(`${url}/auth/v1/health`, { headers: { apikey: key }, signal: AbortSignal.timeout(5000), cache: 'no-store' })
      db = r.ok ? 'ok' : 'down'
    }
  } catch {}
  const ok = db === 'ok'
  return NextResponse.json(
    { status: ok ? 'ok' : 'degraded', database: db, ms: Date.now() - started, time: new Date().toISOString() },
    { status: ok ? 200 : 503, headers: { 'Cache-Control': 'no-store' } },
  )
}
