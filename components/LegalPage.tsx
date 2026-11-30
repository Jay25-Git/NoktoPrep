import Link from 'next/link'

export default function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="legal">
      <Link href="/signup" className="auth-brand">NoktoPrep<span className="dot" aria-hidden /></Link>
      <h1>{title}</h1>
      <p className="note">Last updated {updated}</p>
      <div className="legal-body">{children}</div>
      <p className="note"><Link href="/terms" className="link">Terms</Link> · <Link href="/privacy" className="link">Privacy</Link> · <Link href="/signup" className="link">Create account</Link></p>
    </main>
  )
}
