import { redirect } from 'next/navigation'
import AuthShell from '@/components/AuthShell'
import { ResetForm } from '@/components/auth/SmallForms'
import { createClient } from '@/lib/supabase/server'

export const metadata = { title: 'New password · NoktoPrep' }
export const dynamic = 'force-dynamic'

export default async function ResetPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/login?error=' + encodeURIComponent('That reset link has expired. Ask for a new one.'))
  return (
    <AuthShell title="Choose a new password" subtitle={`For ${user.email}`}>
      <ResetForm />
    </AuthShell>
  )
}
