// Server error tracking. Does nothing unless SENTRY_DSN (or NEXT_PUBLIC_SENTRY_DSN) is set.
const dsn = () => process.env.SENTRY_DSN || process.env.NEXT_PUBLIC_SENTRY_DSN

export async function register() {
  if (!dsn()) return
  if (process.env.NEXT_RUNTIME === 'nodejs' || process.env.NEXT_RUNTIME === 'edge') {
    const Sentry = await import('@sentry/nextjs')
    Sentry.init({ dsn: dsn(), environment: process.env.NODE_ENV, tracesSampleRate: 0.1 })
  }
}

export async function onRequestError(...args: Parameters<typeof import('@sentry/nextjs').captureRequestError>) {
  if (!dsn()) return
  const Sentry = await import('@sentry/nextjs')
  return Sentry.captureRequestError(...args)
}
