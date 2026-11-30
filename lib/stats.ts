import type { Item } from './types'
import { addDays, partOf } from './time'
import { type DoneSet, doneKey, scheduled } from './schedule'

// Theme-aware (light: GitHub light greens, dark: GitHub dark greens) - see --g0..--g4 in globals.css
export const GREENS = ['var(--g0)', 'var(--g1)', 'var(--g2)', 'var(--g3)', 'var(--g4)']
export const GREEN = 'var(--green)'
export const GREEN_DARK = 'var(--green-strong)'

const tickDay = (i: Item, d: string) => (i.repeat_daily ? d : (i.day ?? d))

/** What was planned for `owner` on `day` (only things that existed by then), and how much got ticked. */
export function dayScore(items: Item[], done: DoneSet, owner: string | null, day: string) {
  const plan = items.filter(
    (i) => (owner == null || i.owner === owner) && scheduled(i, day) && i.created_at.slice(0, 10) <= day,
  )
  const ticked = plan.filter((i) => done.has(doneKey(i.id, tickDay(i, day)))).length
  return { total: plan.length, ticked }
}

/** 0-4 like GitHub: share of the day's plan that was done. */
export function level(total: number, ticked: number) {
  if (!ticked) return 0
  const r = total ? ticked / total : 1
  return r < 0.34 ? 1 : r < 0.67 ? 2 : r < 1 ? 3 : 4
}

/** Days in a row (ending today, or yesterday if today has nothing yet) with at least one tick. */
export function activeStreaks(items: Item[], done: DoneSet, owner: string | null, today: string, days = 371) {
  const active = (d: string) => dayScore(items, done, owner, d).ticked > 0
  let current = 0
  let d = active(today) ? today : addDays(today, -1)
  while (current < days && active(d)) {
    current++
    d = addDays(d, -1)
  }
  let best = 0
  let run = 0
  let activeDays = 0
  for (let k = days - 1; k >= 0; k--) {
    const day = addDays(today, -k)
    if (active(day)) {
      run++
      activeDays++
      best = Math.max(best, run)
    } else run = 0
  }
  return { current, best: Math.max(best, current), activeDays }
}

/** Planned vs done over a window, split by part of the day. */
export function windowSummary(items: Item[], done: DoneSet, owner: string | null, today: string, days: number) {
  const parts = [0, 1, 2, 3, 4].map(() => ({ total: 0, ticked: 0 }))
  let total = 0
  let ticked = 0
  for (let k = 0; k < days; k++) {
    const d = addDays(today, -k)
    for (const i of items) {
      if (owner != null && i.owner !== owner) continue
      if (!scheduled(i, d) || i.created_at.slice(0, 10) > d) continue
      const ok = done.has(doneKey(i.id, tickDay(i, d)))
      const p = parts[partOf(i.start_time)]
      p.total++
      total++
      if (ok) {
        p.ticked++
        ticked++
      }
    }
  }
  return { total, ticked, pct: total ? Math.round((ticked / total) * 100) : 0, parts }
}
