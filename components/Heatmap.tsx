import type { Item } from '@/lib/types'
import { addDays } from '@/lib/time'
import type { DoneSet } from '@/lib/schedule'
import { weekday } from '@/lib/schedule'
import { GREENS, dayScore, level } from '@/lib/stats'

type Props = {
  items: Item[]
  done: DoneSet
  owner: string | null
  today: string
  weeks: number
  big?: boolean
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** GitHub-style contribution graph: columns are weeks (Mon-Sun), darker green = more of the plan done. */
export default function Heatmap({ items, done, owner, today, weeks, big }: Props) {
  const end = addDays(today, 6 - weekday(today))
  const start = addDays(end, -(weeks * 7 - 1))
  const cols = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(start, w * 7 + d)
      if (day > today) return { day, lv: -1, tip: '' }
      const s = dayScore(items, done, owner, day)
      const nice = new Date(day + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      return {
        day,
        lv: level(s.total, s.ticked),
        tip: s.total || s.ticked ? `${s.ticked} of ${s.total} done on ${nice}` : `Nothing planned on ${nice}`,
      }
    }),
  )
  // Month label above the first week that starts in a new month.
  const months = cols.map((col, w) => {
    const m = new Date(col[0].day + 'T00:00').getMonth()
    const prev = w ? new Date(cols[w - 1][0].day + 'T00:00').getMonth() : -1
    return m !== prev ? MONTHS[m] : ''
  })

  return (
    <div className={`hm${big ? ' big' : ''}`}>
      <div className="hm-scroll">
        <div className="hm-grid" style={{ gridTemplateColumns: `28px repeat(${weeks}, minmax(0, 1fr))` }}>
          <span />
          {months.map((m, w) => (
            <span key={`m${w}`} className="hm-month">{m}</span>
          ))}
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <div key={`r${d}`} className="hm-row" style={{ display: 'contents' }}>
              <span className="hm-day">{d % 2 === 0 ? ['Mon', '', 'Wed', '', 'Fri', '', 'Sun'][d] : ''}</span>
              {cols.map((col) => {
                const c = col[d]
                return (
                  <span
                    key={c.day}
                    className={`hm-cell${c.day === today ? ' today' : ''}${c.lv < 0 ? ' future' : ''}`}
                    style={{ background: c.lv < 0 ? 'transparent' : GREENS[c.lv] }}
                    title={c.tip}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="hm-key">
        Less
        {GREENS.map((g) => (
          <span key={g} style={{ background: g }} />
        ))}
        More
      </div>
    </div>
  )
}
