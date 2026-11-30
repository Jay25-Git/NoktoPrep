import type { DayCounts } from '@/lib/types'
import { addDays } from '@/lib/time'
import { weekday } from '@/lib/schedule'
import { GREENS } from '@/lib/stats'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** GitHub-style graph from raw daily counts (GitHub contributions, LeetCode/Codeforces submissions). */
export default function CountHeatmap({ days, today, weeks = 53, unit = 'contribution' }: { days: DayCounts; today: string; weeks?: number; unit?: string }) {
  const end = addDays(today, 6 - weekday(today))
  const start = addDays(end, -(weeks * 7 - 1))
  const values = Object.entries(days).filter(([d]) => d >= start && d <= today).map(([, n]) => n).filter((n) => n > 0).sort((a, b) => a - b)
  // Quartile thresholds like GitHub, so one huge day doesn't wash out the rest.
  const q = (p: number) => values[Math.min(values.length - 1, Math.floor(values.length * p))] ?? 1
  const t1 = q(0.25), t2 = q(0.5), t3 = q(0.75)
  const lvl = (n: number) => (!n ? 0 : n <= t1 ? 1 : n <= t2 ? 2 : n <= t3 ? 3 : 4)
  const cols = Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => {
      const day = addDays(start, w * 7 + d)
      const n = days[day] ?? 0
      const nice = new Date(day + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
      return { day, future: day > today, lv: lvl(n), tip: `${n || 'No'} ${unit}${n === 1 ? '' : 's'} on ${nice}` }
    }),
  )
  const months = cols.map((col, w) => {
    const m = new Date(col[0].day + 'T00:00').getMonth()
    const prev = w ? new Date(cols[w - 1][0].day + 'T00:00').getMonth() : -1
    return m !== prev ? MONTHS[m] : ''
  })
  return (
    <div className="hm big">
      <div className="hm-scroll">
        <div className="hm-grid" style={{ gridTemplateColumns: `28px repeat(${weeks}, minmax(0, 1fr))` }}>
          <span />
          {months.map((m, w) => <span key={`m${w}`} className="hm-month">{m}</span>)}
          {[0, 1, 2, 3, 4, 5, 6].map((d) => (
            <div key={`r${d}`} style={{ display: 'contents' }}>
              <span className="hm-day">{['Mon', '', 'Wed', '', 'Fri', '', 'Sun'][d]}</span>
              {cols.map((col) => {
                const c = col[d]
                return (
                  <span
                    key={c.day}
                    className={`hm-cell${c.day === today ? ' today' : ''}${c.future ? ' future' : ''}`}
                    style={{ background: c.future ? 'transparent' : GREENS[c.lv] }}
                    title={c.future ? '' : c.tip}
                  />
                )
              })}
            </div>
          ))}
        </div>
      </div>
      <div className="hm-key">Less{GREENS.map((g) => <span key={g} style={{ background: g }} />)}More</div>
    </div>
  )
}
