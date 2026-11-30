import type { SupabaseClient } from '@supabase/supabase-js'
import type { Board } from './types'

/** Loads everyone's profiles, items, goals, and ticks from the last year. */
export async function loadBoard(supabase: SupabaseClient): Promise<Board> {
  const since = new Date(Date.now() - 372 * 864e5).toISOString().slice(0, 10)
  const [profiles, items, completions, goals] = await Promise.all([
    supabase.from('profiles').select('*').order('created_at'),
    supabase.from('items').select('*').order('created_at'),
    supabase.from('completions').select('*').gte('day', since),
    supabase.from('goals').select('*').order('created_at'),
  ])
  const error = profiles.error ?? items.error ?? completions.error
  if (error) throw new Error(error.message)
  return {
    profiles: profiles.data ?? [],
    items: items.data ?? [],
    completions: completions.data ?? [],
    // Goals stay empty (instead of breaking the app) until the 002 migration is run.
    goals: goals.error ? [] : (goals.data ?? []).map((g) => ({ kind: 'count', tasks: [], ...g })),
  }
}
