import Link from 'next/link'

export default function NotFound() {
  return (
    <div className="login">
      <div className="auth-card">
        <p className="eyebrow">404</p>
        <h1 className="auth-title">Page not found<span className="dot" aria-hidden /></h1>
        <p className="auth-sub">That page doesn’t exist or was moved.</p>
        <Link href="/" className="go" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', textDecoration: 'none' }}>Go to NoktoPrep</Link>
      </div>
    </div>
  )
}
