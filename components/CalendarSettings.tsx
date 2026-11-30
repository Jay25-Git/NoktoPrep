'use client'

import { useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

export const GOOGLE_ICS = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[A-Za-z0-9%._@-]+\/[A-Za-z0-9_-]+\/basic\.ics$/

export default function CalendarSettings({
  userId,
  token,
  icsUrl,
  onIcsUrl,
  onToken,
}: {
  userId: string
  token?: string
  icsUrl: string
  onIcsUrl: (v: string) => void
  onToken: (t: string) => void
}) {
  const supabase = useMemo(() => createClient(), [])
  const [copied, setCopied] = useState(false)
  const [msg, setMsg] = useState('')
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const feed = token ? `${origin}/api/calendar/feed/${token}.ics` : ''
  const isLocal = /localhost|127\.0\.0\.1/.test(origin)
  const googleAdd = feed ? `https://calendar.google.com/calendar/render?cid=${encodeURIComponent(feed.replace(/^https?:/, 'webcal:'))}` : ''

  const reset = async () => {
    const t = crypto.randomUUID()
    const { error } = await supabase.from('profiles').update({ calendar_token: t }).eq('id', userId)
    if (error) return setMsg(`Couldn’t reset: ${error.message}`)
    onToken(t)
    setMsg('New link made. The old link stops working; add the new one to Google Calendar.')
  }

  return (
    <div className="setblock">
      <p className="setlabel">Your tiles → Google Calendar</p>
      {!token ? (
        <p className="note">Run supabase/migrations/010_notifications_calendar.sql to turn this on.</p>
      ) : (
        <>
          <div className="copyrow">
            <input className="fi" readOnly value={feed} aria-label="Your private calendar link" onFocus={(e) => e.target.select()} />
            <button
              type="button"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(feed)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                } catch {}
              }}
            >
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          {isLocal ? (
            <p className="note">Google can’t reach localhost. Use this from your live Netlify site.</p>
          ) : (
            <p className="note">
              <a className="link" href={googleAdd} target="_blank" rel="noopener noreferrer">Add to Google Calendar</a>, or in Google Calendar: Other calendars → + → From URL → paste. Google refreshes it every few hours.
            </p>
          )}
          <p className="note">Keep this link private: anyone with it can see your tiles. <button type="button" className="link" onClick={reset}>Make a new link</button></p>
        </>
      )}

      <p className="setlabel">Google Calendar → your Day view</p>
      <input
        className="fi"
        placeholder="https://calendar.google.com/calendar/ical/…/basic.ics"
        value={icsUrl}
        onChange={(e) => onIcsUrl(e.target.value.trim())}
        aria-label="Google Calendar secret iCal address"
        spellCheck={false}
        autoComplete="off"
      />
      <p className="note">
        In Google Calendar on a computer: Settings → click your calendar → <b>Integrate calendar</b> → copy <b>Secret address in iCal format</b> and paste it here. Your events show in Today and Day view (read-only).
      </p>
      {icsUrl && !GOOGLE_ICS.test(icsUrl) && <p className="note" style={{ color: 'var(--danger)' }}>That isn’t a Google “secret address in iCal format” link (it should end in /basic.ics).</p>}
      {msg && <p className="note">{msg}</p>}
    </div>
  )
}
