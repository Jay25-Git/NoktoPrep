'use client'

import { useEffect, useMemo, useState } from 'react'
import { createClient } from '@/lib/supabase/client'

const VAPID = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? ''

function b64ToBytes(b64: string) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}
const deviceName = () => {
  const ua = navigator.userAgent
  const os = /android/i.test(ua) ? 'Android' : /iphone|ipad/i.test(ua) ? 'iPhone' : /windows/i.test(ua) ? 'Windows' : /mac/i.test(ua) ? 'Mac' : 'Device'
  const br = /edg\//i.test(ua) ? 'Edge' : /chrome/i.test(ua) ? 'Chrome' : /firefox/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : 'Browser'
  return `${br} on ${os}`
}

type State = 'loading' | 'unsupported' | 'ios-install' | 'not-configured' | 'denied' | 'off' | 'on'

export default function NotificationSettings({
  userId,
  evening,
  eveningTime,
  onEvening,
  onEveningTime,
}: {
  userId: string
  evening: boolean
  eveningTime: string
  onEvening: (v: boolean) => void
  onEveningTime: (v: string) => void
}) {
  const supabase = useMemo(() => createClient(), [])
  const [state, setState] = useState<State>('loading')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    ;(async () => {
      const ios = /iphone|ipad|ipod/i.test(navigator.userAgent)
      const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true
      if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
        setState(ios && !standalone ? 'ios-install' : 'unsupported')
        return
      }
      if (!VAPID) return setState('not-configured')
      if (Notification.permission === 'denied') return setState('denied')
      const reg = await navigator.serviceWorker.getRegistration()
      const sub = await reg?.pushManager.getSubscription()
      setState(sub ? 'on' : 'off')
    })()
  }, [])

  const turnOn = async () => {
    setBusy(true)
    setMsg('')
    try {
      const perm = await Notification.requestPermission()
      if (perm !== 'granted') {
        setState(perm === 'denied' ? 'denied' : 'off')
        return
      }
      const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.register('/sw.js'))
      await navigator.serviceWorker.ready
      const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(VAPID) }))
      const j = sub.toJSON() as { endpoint: string; keys: { p256dh: string; auth: string } }
      await supabase.from('push_subscriptions').delete().eq('endpoint', j.endpoint)
      const { error } = await supabase.from('push_subscriptions').insert({ user_id: userId, endpoint: j.endpoint, p256dh: j.keys.p256dh, auth: j.keys.auth, device: deviceName() })
      if (error) throw error
      setState('on')
      setMsg('Notifications are on for this device.')
    } catch (e) {
      setMsg(`Couldn’t turn on notifications: ${(e as Error).message}`)
    } finally {
      setBusy(false)
    }
  }

  const turnOff = async () => {
    setBusy(true)
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    if (sub) {
      await supabase.from('push_subscriptions').delete().eq('endpoint', sub.endpoint)
      await sub.unsubscribe()
    }
    setState('off')
    setMsg('Notifications are off for this device.')
    setBusy(false)
  }

  const test = async () => {
    setBusy(true)
    setMsg('')
    const r = await fetch('/api/push/test', { method: 'POST' })
    const j = await r.json().catch(() => ({}))
    setMsg(r.ok ? `Sent to ${j.sent} device${j.sent === 1 ? '' : 's'}. It should pop up in a few seconds.` : j.error || 'Couldn’t send a test.')
    setBusy(false)
  }

  return (
    <div className="setblock">
      {state === 'loading' && <p className="note">Checking this device…</p>}
      {state === 'unsupported' && <p className="note">This browser can’t show notifications. Try Chrome, Edge or Firefox.</p>}
      {state === 'ios-install' && <p className="note">On iPhone, first add NoktoPrep to your Home Screen (Share → Add to Home Screen), open it from there, then turn notifications on here.</p>}
      {state === 'not-configured' && <p className="note">Notifications aren’t set up on the server yet (the VAPID keys are missing). See the README.</p>}
      {state === 'denied' && <p className="note">Notifications are blocked for this site. Allow them in your browser’s site settings (the icon left of the address bar), then reload.</p>}
      {(state === 'off' || state === 'on') && (
        <div className="photo-btns">
          {state === 'off' ? (
            <button type="button" onClick={turnOn} disabled={busy}>{busy ? 'Turning on…' : 'Turn on for this device'}</button>
          ) : (
            <>
              <button type="button" onClick={test} disabled={busy}>Send a test</button>
              <button type="button" className="ghost" onClick={turnOff} disabled={busy}>Turn off here</button>
            </>
          )}
        </div>
      )}
      {msg && <p className="note">{msg}</p>}
      <label className="checkrow">
        <input type="checkbox" checked={evening} onChange={(e) => onEvening(e.target.checked)} />
        <span>Evening check-in if things are still unticked, at</span>
        <input className="fi timein" type="time" value={eveningTime.slice(0, 5)} onChange={(e) => e.target.value && onEveningTime(e.target.value)} aria-label="Evening check-in time" />
      </label>
      <p className="note">Each tile can have its own reminder (in the tile’s details). Tiles need a start time to get one.</p>
    </div>
  )
}
