'use client'

import { useEffect } from 'react'
import Link from 'next/link'

/** Shown when something on a page crashes. The error is also reported to Sentry if it's set up. */
export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    import('@/lib/report').then(({ reportError }) => reportError(error)).catch(() => {})
  }, [error])
  return (
    <div className="login">
      <div className="auth-card">
        <p className="eyebrow">Something broke</p>
        <h1 className="auth-title">That didn’t load<span className="dot" aria-hidden /></h1>
        <p className="auth-sub">Your data is safe. Try again, and if it keeps happening, reload the page.</p>
        {error.digest && <p className="note">Error code: {error.digest}</p>}
        <div className="welcome-actions">
          <button className="go" onClick={() => reset()}>Try again</button>
          <Link href="/" className="ghost-btn" style={{ display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>Home</Link>
        </div>
      </div>
    </div>
  )
}
