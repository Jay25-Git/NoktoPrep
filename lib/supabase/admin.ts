import 'server-only'
import { createClient } from '@supabase/supabase-js'
import { supabaseEnv } from './env'

/** Service-role client: bypasses row level security. Server-only (cron + calendar feed). Never import in client code. */
export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!key) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set')
  return createClient(supabaseEnv().url, key, { auth: { persistSession: false, autoRefreshToken: false } })
}
