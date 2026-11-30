import Link from 'next/link'
import AuthShell from '@/components/AuthShell'
import { ForgotForm } from '@/components/auth/SmallForms'

export const metadata = { title: 'Reset password · NoktoPrep' }

export default function ForgotPage() {
  return (
    <AuthShell title="Forgot your password?" subtitle="We’ll email you a link to choose a new one." footer={<Link href="/login" className="link">Back to sign in</Link>}>
      <ForgotForm />
    </AuthShell>
  )
}
