import type { Completion, Item } from './types'
import { addDays, toMin } from './time'

export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6]
export const WEEKDAYS = [0, 1, 2, 3, 4]
export const WEEKEND = [5, 6]
export const DAY_LETTERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']
export const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** 0 = Monday ... 6 = Sunday */
export const weekday = (day: string) => (new Date(day + 'T00:00').getDay() + 6) % 7

const daysOf = (i: Item) => (i.repeat_days?.length ? i.repeat_days : ALL_DAYS)

/** Is this item on the plan for this date? */
export function scheduled(i: Item, day: string) {
  if (i.repeat_daily) return daysOf(i).includes(weekday(day))
  return i.day === day
}

export const sameDays = (a: number[], b: number[]) =>
  a.length === b.length && [...a].sort().every((v, k) => v === [...b].sort()[k])

export function repeatLabel(i: Item) {
  if (!i.repeat_daily) return ''
  const d = daysOf(i)
  if (sameDays(d, ALL_DAYS)) return 'every day'
  if (sameDays(d, WEEKDAYS)) return 'weekdays'
  if (sameDays(d, WEEKEND)) return 'weekends'
  return [...d].sort().map((k) => DAY_NAMES[k]).join(', ')
}

export type DoneSet = Set<string>
export const doneKey = (itemId: string, day: string) => `${itemId}|${day}`
export const buildDoneSet = (c: Completion[]): DoneSet => new Set(c.map((x) => doneKey(x.item_id, x.day)))

/** Days in a row this repeating item was done, counting only the days it is planned for.
 *  Today counts if ticked; an unticked today doesn't break the streak yet. */
export function streak(i: Item, today: string, done: DoneSet) {
  if (!i.repeat_daily) return 0
  const start = i.created_at.slice(0, 10)
  let d = today
  if (!done.has(doneKey(i.id, d))) d = addDays(d, -1)
  let n = 0
  for (let k = 0; k < 70 && d >= start; k++) {
    if (scheduled(i, d)) {
      if (done.has(doneKey(i.id, d))) n++
      else break
    }
    d = addDays(d, -1)
  }
  return n
}

/** Is "now" inside this item's time slot? */
export function isNow(i: Item, nowMin: number) {
  const s = toMin(i.start_time)
  const e = toMin(i.end_time)
  return s != null && e != null && s <= nowMin && nowMin < e
}
