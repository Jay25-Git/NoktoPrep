import type { CalendarEvent, Item, Profile } from '@/lib/types'
import { COLORS, addDays, clock, toMin } from '@/lib/time'
import Avatar from './Avatar'

type Props = {
  day: string
  today: string
  items: Item[]
  people: Profile[]
  isDone: (item: Item) => boolean
  onPickDay: (day: string) => void
  onOpen: (item: Item) => void
  nowMin?: number
  events?: CalendarEvent[]
  eventsOwner?: string
}

const PX_PER_MIN = 1

export default function DayView({ day, today, items, people, isDone, onPickDay, onOpen, nowMin, events = [], eventsOwner }: Props) {
  const timed = items.filter((i) => i.start_time && i.end_time)
  const dayEvents = events.filter((e) => e.day === day)
  const timedEvents = dayEvents.filter((e) => !e.allDay && e.start)
  const allDay = dayEvents.filter((e) => e.allDay)
  let lo = 6 * 60
  let hi = 23 * 60
  for (const e of timedEvents) {
    lo = Math.min(lo, Math.floor(toMin(e.start)! / 60) * 60)
    hi = Math.max(hi, Math.ceil((toMin(e.end) ?? toMin(e.start)! + 30) / 60) * 60)
  }
  for (const i of timed) {
    lo = Math.min(lo, Math.floor(toMin(i.start_time)! / 60) * 60)
    hi = Math.max(hi, Math.ceil(toMin(i.end_time)! / 60) * 60)
  }
  const y = (m: number) => (m - lo) * PX_PER_MIN
  const height = (hi - lo) * PX_PER_MIN
  const columns = `52px ${people.map(() => 'minmax(0,1fr)').join(' ')}`
  const hours: number[] = []
  for (let m = lo; m <= hi; m += 60) hours.push(m)
  const days = Array.from({ length: 7 }, (_, k) => addDays(today, k - 1))

  return (
    <>
      <div className="strip">
        {days.map((d) => {
          const date = new Date(d + 'T00:00')
          return (
            <button key={d} aria-pressed={d === day} onClick={() => onPickDay(d)}>
              {date.toLocaleDateString('en-IN', { weekday: 'short' })}
              <b>{date.getDate()}</b>
            </button>
          )
        })}
      </div>
      {allDay.length > 0 && (
        <div className="gcal-allday">
          {allDay.map((e) => <span key={e.id} className="gcal-chip" title="From Google Calendar">{e.title}</span>)}
        </div>
      )}
      <div className="cal" style={{ gridTemplateColumns: columns }}>
        <span className="colh" />
        {people.map((p) => (
          <span className="colh" key={p.id}>
            <Avatar profile={p} />
            {p.name}
          </span>
        ))}
      </div>
      <div className="cal" style={{ gridTemplateColumns: columns, height: height + 20, marginTop: 12 }}>
        {hours.map((m) => (
          <div className="hr" key={m} style={{ top: y(m) }}>
            <span>{clock(m)}</span>
          </div>
        ))}
        {day === today && nowMin != null && nowMin >= lo && nowMin <= hi && (
          <div className="nowline" style={{ top: y(nowMin) }}>
            <span>{clock(nowMin)}</span>
          </div>
        )}
        {people.map((p, k) => (
          <div className="col" key={p.id} style={{ gridColumn: k + 2, height }}>
            {p.id === eventsOwner &&
              timedEvents.map((e) => {
                const a = toMin(e.start)!
                const b = toMin(e.end) ?? a + 30
                const h = Math.max((b - a) * PX_PER_MIN - 3, 22)
                return (
                  <div key={e.id} className="gcal-block" style={{ top: y(a) + 1, height: h }} title="From Google Calendar (read-only)">
                    <b>{e.title}</b>
                    {h > 36 && <span>{clock(a)} – {clock(b)} · Google</span>}
                  </div>
                )
              })}
            {timed
              .filter((i) => i.owner === p.id)
              .map((i) => {
                const a = toMin(i.start_time)!
                const b = toMin(i.end_time)!
                const h = Math.max((b - a) * PX_PER_MIN - 3, 24)
                return (
                  <button
                    key={i.id}
                    className={`ct${isDone(i) ? ' done' : ''}`}
                    style={{ ['--c' as string]: COLORS[i.color] ?? COLORS[2], top: y(a) + 1, height: h }}
                    onClick={() => onOpen(i)}
                  >
                    <b>{i.title}</b>
                    {h > 38 && <span>{clock(a)} – {clock(b)}</span>}
                  </button>
                )
              })}
          </div>
        ))}
      </div>
      {items.length > timed.length && (
        <p className="note">Things without a start and end time only show on the tile boards.</p>
      )}
    </>
  )
}
