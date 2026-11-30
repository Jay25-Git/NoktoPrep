import Link from 'next/link'
import ThemeToggle from './ThemeToggle'

/** Shared frame for login, sign-up and password pages. */
export default function AuthShell({ title, subtitle, children, footer }: { title: string; subtitle?: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="login">
      <ThemeToggle className="login-toggle" />
      <div className="auth-card">
        <Link href="/login" className="auth-brand">NoktoPrep<span className="dot" aria-hidden /></Link>
        <p className="eyebrow">Routines · goals · streaks</p>
        <h1 className="auth-title">{title}</h1>
        {subtitle && <p className="auth-sub">{subtitle}</p>}
        {children}
        {footer && <div className="auth-foot">{footer}</div>}
      </div>
    </div>
  )
}
