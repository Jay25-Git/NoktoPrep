'use client'

import { useEffect } from 'react'

/** Last-resort error screen if the whole app fails (renders its own html/body). */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    import('@/lib/report').then(({ reportError }) => reportError(error)).catch(() => {})
  }, [error])
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: '100vh', display: 'grid', placeItems: 'center', fontFamily: 'system-ui, sans-serif', background: '#000', color: '#f7f7f8' }}>
        <div style={{ border: '1.5px solid #fff', boxShadow: '6px 6px 0 #fff', padding: 32, maxWidth: 380, margin: 16 }}>
          <h1 style={{ margin: '0 0 8px', fontSize: 32 }}>NoktoPrep hit a snag<span style={{ color: '#7d0a1e' }}>.</span></h1>
          <p style={{ color: '#8b96ad' }}>Your data is safe. Please try again.</p>
          {error.digest && <p style={{ color: '#8b96ad', fontSize: 13 }}>Error code: {error.digest}</p>}
          <button onClick={() => reset()} style={{ background: '#7d0a1e', color: '#fff', border: '1.5px solid #fff', boxShadow: '4px 4px 0 #fff', padding: '12px 18px', fontWeight: 700, cursor: 'pointer' }}>
            Try again
          </button>
        </div>
      </body>
    </html>
  )
}
