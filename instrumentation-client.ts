// Browser error tracking. Does nothing unless NEXT_PUBLIC_SENTRY_DSN is set.
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN

if (dsn) {
  import('@sentry/nextjs').then((Sentry) => {
    Sentry.init({
      dsn,
      environment: process.env.NODE_ENV,
      tracesSampleRate: 0.1,
      // Privacy: Sentry doesn't send IPs or cookies by default; also drop typed text and console logs.
      beforeBreadcrumb: (b) => (b.category === 'ui.input' || b.category === 'console' ? null : b),
    })
  })
}
