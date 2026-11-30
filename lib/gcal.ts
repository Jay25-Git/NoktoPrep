import 'server-only'
import ical, { type VEvent } from 'node-ical'
import type { CalendarEvent } from './types'

export const GOOGLE_ICS = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[A-Za-z0-9%._@-]+\/[A-Za-z0-9_-]+\/basic\.ics$/

const fmt = (d: Date, tz: string) => {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d)
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '00'
  return { day: `${g('year')}-${g('month')}-${g('day')}`, time: `${g('hour')}:${g('minute')}` }
}
/** All-day dates are floating; read their calendar date, not a moment in time. */
const dateOnly = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** Reads the user's private Google Calendar iCal link and returns events between two dates (inclusive), in their timezone. */
export async function googleEvents(url: string, from: string, to: string, tz: string): Promise<CalendarEvent[]> {
  if (!GOOGLE_ICS.test(url)) throw new Error('bad url')
  const res = await fetch(url, { headers: { Accept: 'text/calendar' }, signal: AbortSignal.timeout(10000), next: { revalidate: 900 } })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const text = await res.text()
  if (text.length > 5_000_000) throw new Error('calendar too large')
  const data = ical.sync.parseICS(text)
  const lo = new Date(`${from}T00:00:00Z`).getTime() - 864e5
  const hi = new Date(`${to}T23:59:59Z`).getTime() + 864e5
  const out: CalendarEvent[] = []

  const push = (uid: string, title: string, start: Date, end: Date | undefined, allDay: boolean) => {
    if (allDay) {
      const day = dateOnly(start)
      if (day >= from && day <= to) out.push({ id: `${uid}-${day}`, title, day, start: null, end: null, allDay: true })
      return
    }
    const s = fmt(start, tz)
    const e = end ? fmt(end, tz) : null
    if (s.day < from || s.day > to) return
    out.push({ id: `${uid}-${start.getTime()}`, title, day: s.day, start: s.time, end: e && e.day === s.day ? e.time : null, allDay: false })
  }

  const titleOf = (x: unknown) => {
    const t = typeof x === 'string' ? x : (x as { val?: string } | undefined)?.val
    return (t ?? 'Busy').slice(0, 120) || 'Busy'
  }
  for (const v of Object.values(data)) {
    if (!v || v.type !== 'VEVENT') continue
    const ev = v as VEvent
    if ((ev as { status?: string }).status === 'CANCELLED') continue
    // Handles repeating events, skipped dates (EXDATE) and moved occurrences (RECURRENCE-ID).
    let instances
    try {
      instances = ical.expandRecurringEvent(ev, { from: new Date(lo), to: new Date(hi), maxIterations: 5000 })
    } catch {
      continue
    }
    for (const inst of instances) {
      if ((inst.event as { status?: string }).status === 'CANCELLED') continue
      push(ev.uid, titleOf(inst.summary ?? ev.summary), inst.start, inst.end, inst.isFullDay)
    }
    if (out.length > 400) break
  }
  return out.sort((a, b) => (a.day + (a.start ?? '')).localeCompare(b.day + (b.start ?? '')))
}
