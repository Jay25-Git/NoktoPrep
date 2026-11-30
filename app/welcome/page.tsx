import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import WelcomeFlow from '@/components/WelcomeFlow'

export const metadata = { title: 'Welcome · NoktoPrep' }
export const dynamic = 'force-dynamic'

export default async function WelcomePage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login')
  const { data: profile } = await supabase.from('profiles').select('id, name, color, onboarded').eq('id', user.id).single()
  if (!profile) redirect('/')
  if (profile.onboarded) redirect('/')
  return <WelcomeFlow userId={user.id} initialName={profile.name} initialColor={profile.color} />
}
