import type { Item } from './types'
import { scheduled } from './schedule'
import { toMin, clock } from './time'

export type DueNotice = { kind: 'tile' | 'evening'; ref: string; day: string; title: string; body: string; url: string; tag: string }

/** The viewer's local date and minutes-since-midnight in their timezone. */
export function localNow(now: Date, tz: string) {
  let parts: Intl.DateTimeFormatPart[]
  try {
    parts = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now)
  } catch {
    return localNow(now, 'Asia/Kolkata')
  }
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00'
  return { day: `${get('year')}-${get('month')}-${get('day')}`, minutes: Number(get('hour')) * 60 + Number(get('minute')) }
}

/**
 * What should be sent right now. `windowMin` should match how often the cron runs (it runs every 5 minutes;
 * we use a 10-minute window so a late run doesn't miss anything; the send log stops duplicates).
 */
export function dueNotices(opts: {
  now: Date
  tz: string
  items: Item[]
  doneToday: Set<string>
  eveningCheckin: boolean
  eveningTime: string
  windowMin?: number
}): DueNotice[] {
  const { now, tz, items, doneToday, eveningCheckin, eveningTime } = opts
  const W = opts.windowMin ?? 10
  const { day, minutes } = localNow(now, tz)
  const out: DueNotice[] = []
  const todays = items.filter((i) => scheduled(i, day))

  for (const i of todays) {
    if (i.remind_minutes == null) continue
    const start = toMin(i.start_time)
    if (start == null) continue
    const fireAt = start - i.remind_minutes
    if (fireAt < 0) continue
    if (minutes < fireAt || minutes >= fireAt + W) continue
    if (doneToday.has(i.id)) continue
    const end = toMin(i.end_time)
    const when = `${clock(start)}${end != null ? `–${clock(end)}` : ''}`
    out.push({
      kind: 'tile',
      ref: i.id,
      day,
      title: i.remind_minutes === 0 ? `Now: ${i.title}` : `${i.title} in ${i.remind_minutes} min`,
      body: i.remind_minutes === 0 ? `Scheduled ${when}. Tap to open your day.` : `Starts at ${when}.`,
      url: '/?view=today',
      tag: `tile-${i.id}-${day}`,
    })
  }

  if (eveningCheckin) {
    const at = toMin(eveningTime) ?? 21 * 60
    if (minutes >= at && minutes < at + W) {
      const left = todays.filter((i) => !doneToday.has(i.id))
      if (left.length) {
        const names = left.slice(0, 3).map((i) => i.title).join(', ')
        out.push({
          kind: 'evening',
          ref: 'evening',
          day,
          title: `${left.length} thing${left.length === 1 ? '' : 's'} left today`,
          body: left.length > 3 ? `${names} and ${left.length - 3} more.` : `${names}.`,
          url: '/?view=today',
          tag: `evening-${day}`,
        })
      }
    }
  }
  return out
}
