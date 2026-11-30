import 'server-only'
import * as webpush from 'web-push'

let configured = false
export function pushReady() {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY
  const priv = process.env.VAPID_PRIVATE_KEY
  if (!pub || !priv) return false
  if (!configured) {
    webpush.setVapidDetails(process.env.VAPID_SUBJECT || 'mailto:hello@noktoprep.app', pub, priv)
    configured = true
  }
  return true
}

export type Sub = { id: string; endpoint: string; p256dh: string; auth: string }

/** Sends one notification. Returns 'gone' when the device unsubscribed, so the caller can delete it. */
export async function sendPush(sub: Sub, payload: { title: string; body: string; url?: string; tag?: string }) {
  try {
    await webpush.sendNotification({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, JSON.stringify(payload), { TTL: 60 * 30, urgency: 'high' })
    return 'sent' as const
  } catch (e) {
    const code = (e as { statusCode?: number }).statusCode
    return code === 404 || code === 410 ? ('gone' as const) : ('failed' as const)
  }
}
