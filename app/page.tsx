import { redirect } from 'next/navigation'
import Planner from '@/components/Planner'
import { createClient } from '@/lib/supabase/server'
import { loadBoard } from '@/lib/board'

export const dynamic = 'force-dynamic'

export default async function Home() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const board = await loadBoard(supabase)
  return <Planner userId={user.id} userEmail={user.email} initial={board} />
}
