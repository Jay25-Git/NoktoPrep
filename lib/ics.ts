import type { Item } from './types'
import { ALL_DAYS, scheduled } from './schedule'
import { addDays } from './time'

const BYDAY = ['MO', 'TU', 'WE', 'TH', 'FR', 'SA', 'SU']

/** RFC 5545 text escaping. */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1')
/** Lines longer than 75 bytes are folded with CRLF + space. */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line)
  if (bytes.length <= 75) return line
  const out: string[] = []
  let cur = ''
  for (const ch of line) {
    if (new TextEncoder().encode(cur + ch).length > (out.length ? 74 : 75)) {
      out.push(cur)
      cur = ch
    } else cur += ch
  }
  out.push(cur)
  return out.join('\r\n ')
}
const ymd = (day: string) => day.replace(/-/g, '')
const hms = (t: string) => t.slice(0, 5).replace(':', '') + '00'
const stampNow = () => new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z')

/** First day on/after `from` this item happens on. */
function firstDay(i: Item, from: string) {
  let d = from
  for (let k = 0; k < 8; k++) {
    if (scheduled(i, d)) return d
    d = addDays(d, 1)
  }
  return from
}

/** A subscribable calendar of someone's tiles (Google Calendar: Other calendars → From URL). */
export function buildIcs(items: Item[], opts: { name: string; tz: string; today: string }) {
  const L: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//NoktoPrep//Planner//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${esc(`NoktoPrep · ${opts.name}`)}`,
    `X-WR-TIMEZONE:${opts.tz}`,
    'REFRESH-INTERVAL;VALUE=DURATION:PT1H',
    'X-PUBLISHED-TTL:PT1H',
  ]
  const stamp = stampNow()
  for (const i of items) {
    // One-off tiles from long ago aren't useful in a calendar.
    if (!i.repeat_daily && (!i.day || i.day < addDays(opts.today, -60))) continue
    const startDay = i.repeat_daily ? firstDay(i, i.created_at.slice(0, 10)) : (i.day as string)
    L.push('BEGIN:VEVENT', `UID:${i.id}@noktoprep`, `DTSTAMP:${stamp}`, fold(`SUMMARY:${esc(i.title)}`))
    if (i.start_time) {
      const end = i.end_time && i.end_time > i.start_time ? i.end_time : null
      L.push(`DTSTART;TZID=${opts.tz}:${ymd(startDay)}T${hms(i.start_time)}`)
      if (end) L.push(`DTEND;TZID=${opts.tz}:${ymd(startDay)}T${hms(end)}`)
      else L.push('DURATION:PT30M')
    } else {
      L.push(`DTSTART;VALUE=DATE:${ymd(startDay)}`, `DTEND;VALUE=DATE:${ymd(addDays(startDay, 1))}`)
    }
    if (i.repeat_daily) {
      const days = i.repeat_days?.length ? [...i.repeat_days].sort() : ALL_DAYS
      L.push(days.length === 7 ? 'RRULE:FREQ=DAILY' : `RRULE:FREQ=WEEKLY;BYDAY=${days.map((d) => BYDAY[d]).join(',')}`)
    }
    if (i.note) L.push(fold(`DESCRIPTION:${esc(i.note.slice(0, 500))}`))
    if (i.remind_minutes != null && i.start_time) {
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', fold(`DESCRIPTION:${esc(i.title)}`), `TRIGGER:-PT${i.remind_minutes}M`, 'END:VALARM')
    }
    L.push('END:VEVENT')
  }
  L.push('END:VCALENDAR')
  return L.join('\r\n') + '\r\n'
}
