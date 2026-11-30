'use client'

import { useActionState } from 'react'
import { login } from './actions'
import ThemeToggle from '@/components/ThemeToggle'

export default function LoginPage() {
  const [error, action, pending] = useActionState(login, null)

  return (
    <div className="login">
      <ThemeToggle className="login-toggle" />
      <form action={action}>
        <h1>NoktoPrep<span className="dot" aria-hidden /></h1>
        <p className="eyebrow">Routines · goals · streaks</p>
        <p>Sign in to your shared day planner.</p>
        {error && <div className="error" role="alert">{error}</div>}
        <label htmlFor="email">Email</label>
        <input className="fi" id="email" name="email" type="email" autoComplete="email" required />
        <label htmlFor="password">Password</label>
        <input className="fi" id="password" name="password" type="password" autoComplete="current-password" required />
        <button className="go" disabled={pending}>{pending ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  )
}
