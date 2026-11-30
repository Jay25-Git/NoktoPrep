import Link from 'next/link'
import AuthShell from '@/components/AuthShell'
import LoginForm from '@/components/auth/LoginForm'

export const metadata = { title: 'Sign in · NoktoPrep' }

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const sp = await searchParams
  const notice = typeof sp.error === 'string' ? sp.error.slice(0, 200) : undefined
  const next = typeof sp.next === 'string' && /^\/(?![/\\])/.test(sp.next) ? sp.next : '/'
  return (
    <AuthShell title="Welcome back" subtitle="Sign in to your planner." footer={<>New here? <Link href="/signup" className="link">Create an account</Link></>}>
      <LoginForm notice={notice} next={next} />
    </AuthShell>
  )
}
