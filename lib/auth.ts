import 'server-only'
import { headers } from 'next/headers'

/** Only same-site paths like "/welcome"; never "//evil.com" or full URLs (prevents open redirects). */
export function safeNext(next: unknown, fallback = '/') {
  const n = typeof next === 'string' ? next : ''
  return /^\/(?![/\\])[A-Za-z0-9/_\-?=&.%]*$/.test(n) ? n : fallback
}

/** The site's own origin for links in emails. Supabase also checks these against its Redirect URLs allow-list. */
export async function siteOrigin() {
  const fixed = process.env.NEXT_PUBLIC_SITE_URL
  if (fixed && /^https?:\/\/[^/]+$/.test(fixed)) return fixed
  const h = await headers()
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000'
  const proto = h.get('x-forwarded-proto') ?? (host.startsWith('localhost') || host.startsWith('127.') ? 'http' : 'https')
  return `${proto}://${host}`
}

/** Password rule shown to users: 8+ characters with a letter and a number. */
export function passwordProblem(pw: string) {
  if (pw.length < 8) return 'Use at least 8 characters.'
  if (pw.length > 72) return 'Use 72 characters or fewer.'
  if (!/[A-Za-z]/.test(pw) || !/[0-9]/.test(pw)) return 'Use at least one letter and one number.'
  return null
}
