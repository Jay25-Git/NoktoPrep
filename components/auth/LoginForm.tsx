'use client'

import Link from 'next/link'
import { useActionState, useState } from 'react'
import { login, type AuthState } from '@/app/auth-actions'
import GoogleButton from '../GoogleButton'
import Captcha from './Captcha'

export default function LoginForm({ notice, next }: { notice?: string; next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, null)
  const [show, setShow] = useState(false)
  return (
    <>
      {notice && !state && <div className="error" role="alert">{notice}</div>}
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      <GoogleButton next={next || '/'} />
      <div className="or"><span>or</span></div>
      <form action={action}>
        <input type="hidden" name="next" value={next || '/'} />
        <label htmlFor="email">Email</label>
        <input className="fi" id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.email} />
        <div className="label-row">
          <label htmlFor="password">Password</label>
          <Link href="/forgot" className="link small">Forgot password?</Link>
        </div>
        <div className="pw">
          <input className="fi" id="password" name="password" type={show ? 'text' : 'password'} autoComplete="current-password" required />
          <button type="button" className="pw-eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button>
        </div>
        <Captcha />
        <button className="go" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </>
  )
}
