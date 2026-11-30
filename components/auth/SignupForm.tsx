'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { signup, type AuthState } from '@/app/auth-actions'
import GoogleButton from '../GoogleButton'
import Captcha from './Captcha'

function strength(pw: string) {
  let s = 0
  if (pw.length >= 8) s++
  if (pw.length >= 12) s++
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw)) s++
  if (/[0-9]/.test(pw)) s++
  if (/[^A-Za-z0-9]/.test(pw)) s++
  return Math.min(4, s)
}
const LABELS = ['Too short', 'Weak', 'Okay', 'Good', 'Strong']

export default function SignupForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(signup, null)
  const [pw, setPw] = useState('')
  const [show, setShow] = useState(false)
  const s = pw ? strength(pw) : 0
  return (
    <>
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      <GoogleButton label="Sign up with Google" next="/welcome" />
      <div className="or"><span>or</span></div>
      <form action={action}>
        <label htmlFor="name">Your name</label>
        <input className="fi" id="name" name="name" autoComplete="given-name" maxLength={30} required />
        <label htmlFor="email">Email</label>
        <input className="fi" id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.email} />
        <label htmlFor="password">Password</label>
        <div className="pw">
          <input className="fi" id="password" name="password" type={show ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={72} required value={pw} onChange={(e) => setPw(e.target.value)} aria-describedby="pw-help" />
          <button type="button" className="pw-eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button>
        </div>
        <div className="pw-meter" aria-hidden><span style={{ width: `${(s / 4) * 100}%` }} data-s={s} /></div>
        <p className="note" id="pw-help">{pw ? LABELS[s] + '. ' : ''}8+ characters with a letter and a number.</p>
        <label className="checkrow">
          <input type="checkbox" name="terms" required />
          <span>I agree to the <Link href="/terms" className="link" target="_blank">Terms</Link> and <Link href="/privacy" className="link" target="_blank">Privacy Policy</Link>.</span>
        </label>
        <Captcha />
        <button className="go" disabled={pending}>{pending ? 'Creating account…' : 'Create account'}</button>
      </form>
    </>
  )
}
