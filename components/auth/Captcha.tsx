'use client'

import { useEffect, useRef } from 'react'

const SITE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY
type TS = { render: (el: HTMLElement, o: Record<string, unknown>) => string; remove: (id: string) => void }

/**
 * Cloudflare Turnstile "not a robot" check. Renders nothing unless NEXT_PUBLIC_TURNSTILE_SITE_KEY is set.
 * It adds a hidden "cf-turnstile-response" field to the surrounding form, which the server passes to Supabase.
 */
export default function Captcha() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!SITE_KEY || !ref.current) return
    let id: string | null = null
    const draw = () => {
      const t = (window as unknown as { turnstile?: TS }).turnstile
      if (t && ref.current && !id) id = t.render(ref.current, { sitekey: SITE_KEY, theme: 'auto', size: 'flexible' })
    }
    if ((window as unknown as { turnstile?: TS }).turnstile) draw()
    else {
      let s = document.querySelector<HTMLScriptElement>('script[data-turnstile]')
      if (!s) {
        s = document.createElement('script')
        s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
        s.async = true
        s.dataset.turnstile = '1'
        document.head.appendChild(s)
      }
      s.addEventListener('load', draw)
    }
    return () => {
      const t = (window as unknown as { turnstile?: TS }).turnstile
      if (t && id) t.remove(id)
    }
  }, [])
  if (!SITE_KEY) return null
  return <div ref={ref} className="captcha" />
}
