// Netlify Scheduled Function: every 5 minutes, ask the app to send any due reminders.
// Needs the CRON_SECRET environment variable (the same value the app uses).
export default async () => {
  const base = process.env.URL
  const secret = process.env.CRON_SECRET
  if (!base || !secret) {
    console.log('reminders-cron: URL or CRON_SECRET missing')
    return new Response('not configured', { status: 500 })
  }
  const res = await fetch(`${base}/api/cron/reminders`, { method: 'POST', headers: { Authorization: `Bearer ${secret}` } })
  console.log('reminders-cron:', res.status, await res.text())
  return new Response('ok')
}

export const config = { schedule: '*/5 * * * *' }
