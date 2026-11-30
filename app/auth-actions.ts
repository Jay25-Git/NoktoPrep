'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { passwordProblem, safeNext, siteOrigin } from '@/lib/auth'

export type AuthState = { error?: string; ok?: string; email?: string } | null

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
/** Token from the optional Cloudflare Turnstile check (only present when it's set up). */
const captcha = (form: FormData) => String(form.get('cf-turnstile-response') ?? '') || undefined
const CAPTCHA_MSG = 'Please complete the “I’m not a robot” check and try again.'

export async function login(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const password = String(form.get('password') ?? '')
  if (!email || !password) return { error: 'Enter your email and password.', email }
  const supabase = await createClient()
  const { error } = await supabase.auth.signInWithPassword({ email, password, options: { captchaToken: captcha(form) } })
  if (error) {
    if (/captcha/i.test(error.message)) return { error: CAPTCHA_MSG, email }
    if (/confirm/i.test(error.message)) return { error: 'Please confirm your email first. Check your inbox (and spam) for the link.', email }
    return { error: 'That email and password don’t match an account.', email }
  }
  redirect(safeNext(form.get('next')))
}

export async function signup(_prev: AuthState, form: FormData): Promise<AuthState> {
  const name = String(form.get('name') ?? '').trim().slice(0, 30)
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  const password = String(form.get('password') ?? '')
  if (!name) return { error: 'Tell us your name.', email }
  if (!EMAIL.test(email)) return { error: 'Enter a valid email address.', email }
  const pw = passwordProblem(password)
  if (pw) return { error: pw, email }
  if (form.get('terms') !== 'on') return { error: 'Please agree to the Terms and Privacy Policy.', email }

  const supabase = await createClient()
  const origin = await siteOrigin()
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/callback?next=/welcome`, data: { name }, captchaToken: captcha(form) },
  })
  if (error) {
    if (/captcha/i.test(error.message)) return { error: CAPTCHA_MSG, email }
    if (/rate|too many/i.test(error.message)) return { error: 'Too many attempts. Please wait a minute and try again.', email }
    if (/signups? not allowed|disabled/i.test(error.message)) return { error: 'Sign-ups are closed right now.', email }
    if (/password/i.test(error.message)) return { error: error.message, email }
    return { error: 'Couldn’t create your account. Please try again.', email }
  }
  // Email confirmation off: the user is signed in already.
  if (data.session) redirect('/welcome')
  // Same message whether or not the email was already registered (no account enumeration).
  redirect(`/check-email?email=${encodeURIComponent(email)}`)
}

export async function forgotPassword(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  if (!EMAIL.test(email)) return { error: 'Enter a valid email address.', email }
  const supabase = await createClient()
  const origin = await siteOrigin()
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${origin}/auth/callback?next=/reset`, captchaToken: captcha(form) })
  if (error && /captcha/i.test(error.message)) return { error: CAPTCHA_MSG, email }
  if (error && /rate|too many/i.test(error.message)) return { error: 'Too many requests. Please wait a minute and try again.', email }
  return { ok: 'If there’s an account with that email, a reset link is on its way. Check your inbox and spam.', email }
}

export async function resendConfirmation(_prev: AuthState, form: FormData): Promise<AuthState> {
  const email = String(form.get('email') ?? '').trim().toLowerCase()
  if (!EMAIL.test(email)) return { error: 'Enter the email you signed up with.', email }
  const supabase = await createClient()
  const origin = await siteOrigin()
  const { error } = await supabase.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${origin}/auth/callback?next=/welcome`, captchaToken: captcha(form) } })
  if (error && /captcha/i.test(error.message)) return { error: CAPTCHA_MSG, email }
  if (error && /rate|too many|seconds/i.test(error.message)) return { error: 'Please wait a minute before asking for another email.', email }
  return { ok: 'Sent again. It can take a minute to arrive.', email }
}

export async function updatePassword(_prev: AuthState, form: FormData): Promise<AuthState> {
  const password = String(form.get('password') ?? '')
  const confirm = String(form.get('confirm') ?? '')
  const pw = passwordProblem(password)
  if (pw) return { error: pw }
  if (password !== confirm) return { error: 'The two passwords don’t match.' }
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return { error: 'This reset link has expired. Ask for a new one.' }
  const { error } = await supabase.auth.updateUser({ password })
  if (error) return { error: /same|different/i.test(error.message) ? 'Choose a password you haven’t used before.' : 'Couldn’t update your password. Try again.' }
  redirect('/?pw=updated')
}
