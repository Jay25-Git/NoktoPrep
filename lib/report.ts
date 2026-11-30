/** Sends an error to Sentry when it's configured; otherwise just logs it. Safe to call anywhere on the client. */
export async function reportError(error: unknown) {
  if (!process.env.NEXT_PUBLIC_SENTRY_DSN) {
    console.error(error)
    return
  }
  const Sentry = await import('@sentry/nextjs')
  Sentry.captureException(error)
}
