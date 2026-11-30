'use client'

import { useActionState, useState } from 'react'
import Captcha from './Captcha'
import { forgotPassword, resendConfirmation, updatePassword, type AuthState } from '@/app/auth-actions'

export function ForgotForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(forgotPassword, null)
  return (
    <form action={action}>
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      {state?.ok && <div className="okmsg" role="status">{state.ok}</div>}
      <label htmlFor="email">Email</label>
      <input className="fi" id="email" name="email" type="email" autoComplete="email" required defaultValue={state?.email} />
      <Captcha />
      <button className="go" disabled={pending}>{pending ? 'Sending…' : 'Send reset link'}</button>
    </form>
  )
}

export function ResendForm({ email }: { email: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(resendConfirmation, null)
  return (
    <form action={action} className="resend">
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      {state?.ok && <div className="okmsg" role="status">{state.ok}</div>}
      <input type="hidden" name="email" value={email} />
      <Captcha />
      <button className="ghost-btn" disabled={pending || !email}>{pending ? 'Sending…' : 'Didn’t get it? Send again'}</button>
    </form>
  )
}

export function ResetForm() {
  const [state, action, pending] = useActionState<AuthState, FormData>(updatePassword, null)
  const [show, setShow] = useState(false)
  return (
    <form action={action}>
      {state?.error && <div className="error" role="alert">{state.error}</div>}
      <label htmlFor="password">New password</label>
      <div className="pw">
        <input className="fi" id="password" name="password" type={show ? 'text' : 'password'} autoComplete="new-password" minLength={8} maxLength={72} required />
        <button type="button" className="pw-eye" onClick={() => setShow(!show)} aria-label={show ? 'Hide password' : 'Show password'}>{show ? 'Hide' : 'Show'}</button>
      </div>
      <label htmlFor="confirm">Type it again</label>
      <input className="fi" id="confirm" name="confirm" type={show ? 'text' : 'password'} autoComplete="new-password" required />
      <p className="note">8+ characters with a letter and a number.</p>
      <button className="go" disabled={pending}>{pending ? 'Saving…' : 'Save new password'}</button>
    </form>
  )
}
