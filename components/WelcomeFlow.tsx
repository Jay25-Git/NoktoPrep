'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { TEMPLATES } from '@/lib/templates'
import { iso } from '@/lib/time'
import { PERSON_COLORS } from './ProfileSettings'
import ThemeToggle from './ThemeToggle'

type Key = keyof typeof TEMPLATES

export default function WelcomeFlow({ userId, initialName, initialColor }: { userId: string; initialName: string; initialColor: string }) {
  const supabase = useMemo(() => createClient(), [])
  const router = useRouter()
  const [step, setStep] = useState(1)
  const [name, setName] = useState(initialName)
  const [color, setColor] = useState(PERSON_COLORS.includes(initialColor) ? initialColor : PERSON_COLORS[0])
  const [pick, setPick] = useState<Key>('developer')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const finish = async () => {
    setBusy(true)
    setError('')
    let tz = 'Asia/Kolkata'
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone || tz
    } catch {}
    const { error: pErr } = await supabase.from('profiles').update({ name: name.trim().slice(0, 30) || 'Friend', color, tz }).eq('id', userId)
    if (pErr) {
      setBusy(false)
      return setError(`Couldn’t save: ${pErr.message}`)
    }
    const items = TEMPLATES[pick].items
    if (items.length) {
      const today = iso(new Date())
      const { error: iErr } = await supabase.from('items').insert(
        items.map((t) => ({ owner: userId, title: t.title, start_time: t.start_time, end_time: t.end_time, repeat_daily: true, repeat_days: t.repeat_days, day: today, color: t.color, remind_minutes: t.remind_minutes, checklist: t.checklist ?? [] })),
      )
      if (iErr) {
        setBusy(false)
        return setError(`Couldn’t add the starter routine: ${iErr.message}`)
      }
    }
    await supabase.from('profiles').update({ onboarded: true }).eq('id', userId)
    router.replace('/?view=today&welcome=1')
    router.refresh()
  }

  return (
    <div className="login">
      <ThemeToggle className="login-toggle" />
      <div className="auth-card welcome">
        <p className="eyebrow">Step {step} of 2</p>
        {step === 1 ? (
          <>
            <h1 className="auth-title">Welcome to NoktoPrep<span className="dot" aria-hidden /></h1>
            <p className="auth-sub">Let’s set you up. It takes 20 seconds.</p>
            <label htmlFor="w-name">What should we call you?</label>
            <input id="w-name" className="fi" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} autoFocus />
            <label>Pick your colour</label>
            <div className="sw">
              {PERSON_COLORS.map((c) => (
                <button type="button" key={c} style={{ ['--c' as string]: c }} aria-pressed={color === c} aria-label={`Colour ${c}`} onClick={() => setColor(c)} />
              ))}
            </div>
            <button className="go" onClick={() => (name.trim() ? setStep(2) : setError('Add your name to continue.'))}>Continue</button>
          </>
        ) : (
          <>
            <h1 className="auth-title">Start with a routine</h1>
            <p className="auth-sub">You can change or delete every tile later.</p>
            <div className="tpl-list" role="radiogroup" aria-label="Starter routine">
              {(Object.keys(TEMPLATES) as Key[]).map((k) => (
                <button key={k} type="button" role="radio" aria-checked={pick === k} className="tpl" onClick={() => setPick(k)}>
                  <b>{TEMPLATES[k].label}</b>
                  <span>{TEMPLATES[k].blurb}</span>
                  {TEMPLATES[k].items.length > 0 && <small>{TEMPLATES[k].items.map((i) => i.title).join(' · ')}</small>}
                </button>
              ))}
            </div>
            <div className="welcome-actions">
              <button type="button" className="ghost-btn" onClick={() => setStep(1)}>Back</button>
              <button className="go" onClick={finish} disabled={busy}>{busy ? 'Setting up…' : 'Start planning'}</button>
            </div>
            <p className="note">Next, link GitHub or LeetCode and turn on reminders from <b>Edit profile</b>.</p>
          </>
        )}
        {error && <div className="error" role="alert" style={{ marginTop: 12 }}>{error}</div>}
      </div>
    </div>
  )
}
