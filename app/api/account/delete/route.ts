import { NextResponse, type NextRequest } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'

export const dynamic = 'force-dynamic'

/** Permanently deletes the signed-in account: photos, then the user (tiles, ticks, goals, devices go with it). */
export async function POST(req: NextRequest) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return NextResponse.json({ error: 'Not signed in' }, { status: 401 })
  // Same-site check on top of the cookie: refuse requests coming from other websites.
  const origin = req.headers.get('origin')
  if (origin && origin !== req.nextUrl.origin) return NextResponse.json({ error: 'Bad origin' }, { status: 403 })
  const body = await req.json().catch(() => ({}))
  if (body?.confirm !== 'DELETE') return NextResponse.json({ error: 'Type DELETE to confirm.' }, { status: 400 })

  let admin
  try {
    admin = createAdminClient()
  } catch {
    return NextResponse.json({ error: 'Account deletion isn’t set up on the server yet. Email us and we’ll do it.' }, { status: 500 })
  }
  // 1. Profile photos in storage (not covered by the database cascade).
  const { data: files } = await admin.storage.from('avatars').list(user.id, { limit: 1000 })
  if (files?.length) await admin.storage.from('avatars').remove(files.map((f) => `${user.id}/${f.name}`))
  // 2. The account itself. profiles → items → ticks, goals, devices and logs are removed by ON DELETE CASCADE.
  const { error } = await admin.auth.admin.deleteUser(user.id)
  if (error) return NextResponse.json({ error: 'Couldn’t delete the account. Please try again or email us.' }, { status: 500 })
  await supabase.auth.signOut()
  return NextResponse.json({ ok: true })
}
