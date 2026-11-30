import type { SupabaseClient } from '@supabase/supabase-js'

/**
 * Per-user rate limit stored in Postgres (works across serverless instances).
 * Returns true when the caller should be blocked. If the database function isn't installed yet,
 * it lets the request through rather than breaking the app.
 */
export async function rateLimited(supabase: SupabaseClient, action: string, max: number, windowSeconds: number) {
  const { data, error } = await supabase.rpc('check_rate_limit', { p_action: action, p_max: max, p_window_seconds: windowSeconds })
  if (error) return false
  return data === false
}
