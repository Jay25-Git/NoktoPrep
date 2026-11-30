import { redirect } from 'next/navigation'
import Planner from '@/components/Planner'
import Landing from '@/components/Landing'
import { createClient } from '@/lib/supabase/server'
import { loadBoard } from '@/lib/board'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  // Signed out: show the public landing page.
  if (!user) return <Landing />

  const board = await loadBoard(supabase)
  // First visit after sign-up: run the welcome setup. (Undefined = migration 011 not run yet; don't block.)
  const me = board.profiles.find((p) => p.id === user.id)
  if (me && me.onboarded === false) redirect('/welcome')
  return <Planner userId={user.id} userEmail={user.email} initial={board} />
}
