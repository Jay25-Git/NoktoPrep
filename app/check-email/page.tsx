import Link from 'next/link'
import AuthShell from '@/components/AuthShell'
import { ResendForm } from '@/components/auth/SmallForms'

export const metadata = { title: 'Check your email · NoktoPrep' }

export default async function CheckEmailPage({ searchParams }: { searchParams: Promise<{ email?: string }> }) {
  const sp = await searchParams
  const email = typeof sp.email === 'string' && sp.email.length < 200 ? sp.email : ''
  return (
    <AuthShell
      title="Check your inbox"
      subtitle={email ? `We sent a confirmation link to ${email}. Click it to finish creating your account.` : 'We sent you a confirmation link. Click it to finish creating your account.'}
      footer={<>Wrong email? <Link href="/signup" className="link">Sign up again</Link> · <Link href="/login" className="link">Sign in</Link></>}
    >
      <ul className="tips">
        <li>It can take a minute. Check your spam or promotions folder too.</li>
        <li>Open the link in this same browser.</li>
      </ul>
      <ResendForm email={email} />
    </AuthShell>
  )
}
