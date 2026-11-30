import Link from 'next/link'
import AuthShell from '@/components/AuthShell'
import SignupForm from '@/components/auth/SignupForm'

export const metadata = { title: 'Create account · NoktoPrep' }

export default function SignupPage() {
  return (
    <AuthShell
      title="Plan your days. Keep your streaks."
      subtitle="Routines, goals and your GitHub & LeetCode stats in one place. Free."
      footer={<>Already have an account? <Link href="/login" className="link">Sign in</Link></>}
    >
      <SignupForm />
    </AuthShell>
  )
}
