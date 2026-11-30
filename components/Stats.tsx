import type { Item, Profile } from '@/lib/types'
import { COLORS, PARTS, addDays } from '@/lib/time'
import { DAY_NAMES, type DoneSet, doneKey, scheduled, streak, weekday } from '@/lib/schedule'
import { GREEN, GREEN_DARK, activeStreaks, dayScore, windowSummary } from '@/lib/stats'
import Avatar from './Avatar'
import Heatmap from './Heatmap'

type Props = { today: string; people: Profile[]; items: Item[]; done: DoneSet }

const PART_COLORS = ['var(--g2)', 'var(--green)', 'var(--green-strong)', 'var(--g4)', 'var(--mute)']

function Donut({ pct, ticked, total }: { pct: number; ticked: number; total: number }) {
  const size = 200
  const r = 82
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="st-donut" role="img" aria-label={`${pct}% done in the last 30 days`}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--g0)" strokeWidth="14" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={GREEN}
        strokeWidth="14"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct / 100)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="46%" textAnchor="middle" dominantBaseline="central" className="st-donut-big">{pct}%</text>
      <text x="50%" y="64%" textAnchor="middle" dominantBaseline="central" className="st-donut-small">{ticked} / {total} done</text>
    </svg>
  )
}

export default function Stats({ today, people, items, done }: Props) {
  return (
    <div className="st">
      {people.map((p) => {
        const own = items.filter((i) => i.owner === p.id)
        const week = Array.from({ length: 7 }, (_, k) => addDays(today, k - 6))
        const weekRows = week.map((d) => ({ d, ...dayScore(items, done, p.id, d) }))
        const weekTicked = weekRows.reduce((a, r) => a + r.ticked, 0)
        const weekTotal = weekRows.reduce((a, r) => a + r.total, 0)
        const month = windowSummary(items, done, p.id, today, 30)
        const year = windowSummary(items, done, p.id, today, 371)
        const streaks = activeStreaks(items, done, p.id, today)
        const maxDay = Math.max(1, ...weekRows.map((r) => r.total))

        const routines = own
          .map((i) => {
            let planned = 0
            let ticked = 0
            for (let k = 0; k < 30; k++) {
              const d = addDays(today, -k)
              if (!scheduled(i, d) || i.created_at.slice(0, 10) > d) continue
              planned++
              if (done.has(doneKey(i.id, i.repeat_daily ? d : (i.day ?? d)))) ticked++
            }
            return { i, planned, ticked, pct: planned ? Math.round((ticked / planned) * 100) : 0, run: streak(i, today, done) }
          })
          .filter((r) => r.planned > 0)
          .sort((a, b) => b.pct - a.pct || b.planned - a.planned)

        return (
          <section className="st-person" key={p.id}>
            {people.length > 1 && (
              <h2 className="st-who">
                <Avatar profile={p} size={32} />
                {p.name}
              </h2>
            )}

            <div className="st-kpis">
              <div className="st-kpi">
                <b>{weekTicked}</b>
                <span>done this week</span>
                <small>{weekTotal ? `of ${weekTotal} planned` : 'nothing planned'}</small>
              </div>
              <div className="st-kpi">
                <b>{month.pct}%</b>
                <span>completion, 30 days</span>
                <small>{month.ticked} of {month.total}</small>
              </div>
              <div className="st-kpi hot">
                <b>{streaks.current}</b>
                <span>day streak</span>
                <small>days in a row with a tick</small>
              </div>
              <div className="st-kpi">
                <b>{streaks.best}</b>
                <span>best streak</span>
                <small>in the last year</small>
              </div>
              <div className="st-kpi">
                <b>{streaks.activeDays}</b>
                <span>active days</span>
                <small>in the last year</small>
              </div>
            </div>

            <div className="st-card">
              <header>
                <h3>{year.ticked} {year.ticked === 1 ? 'tick' : 'ticks'} in the last year</h3>
                <small>Darker green = more of that day’s plan done</small>
              </header>
              <Heatmap items={items} done={done} owner={p.id} today={today} weeks={53} big />
            </div>

            <div className="st-two">
              <div className="st-card">
                <header>
                  <h3>Last 7 days</h3>
                  <small>{weekTicked} of {weekTotal} done</small>
                </header>
                <div className="st-bars">
                  {weekRows.map((r) => {
                    const planH = (r.total / maxDay) * 100
                    const doneH = (r.ticked / maxDay) * 100
                    return (
                      <div className="st-bar" key={r.d}>
                        <span className="st-bar-num">{r.total ? `${r.ticked}/${r.total}` : '–'}</span>
                        <span className="st-bar-col">
                          <span className="plan" style={{ height: `${planH}%` }} />
                          <span className="did" style={{ height: `${doneH}%`, background: r.d === today ? GREEN_DARK : GREEN }} />
                        </span>
                        <span className="st-bar-lab">{r.d === today ? 'Today' : DAY_NAMES[weekday(r.d)]}</span>
                      </div>
                    )
                  })}
                </div>
              </div>

              <div className="st-card">
                <header>
                  <h3>Last 30 days</h3>
                  <small>by part of the day</small>
                </header>
                <div className="st-ring">
                  <Donut pct={month.pct} ticked={month.ticked} total={month.total} />
                  <ul className="st-parts">
                    {month.parts.map((pt, k) =>
                      pt.total ? (
                        <li key={PARTS[k]}>
                          <span className="st-part-name">
                            <i style={{ background: PART_COLORS[k] }} />
                            {PARTS[k]}
                          </span>
                          <b>{pt.ticked}<small>/{pt.total}</small></b>
                          <span className="st-part-bar">
                            <span style={{ width: `${Math.round((pt.ticked / pt.total) * 100)}%`, background: PART_COLORS[k] }} />
                          </span>
                        </li>
                      ) : null,
                    )}
                    {!month.total && <li className="note">Plan some tiles to see this.</li>}
                  </ul>
                </div>
              </div>
            </div>

            <div className="st-card">
              <header>
                <h3>Routines</h3>
                <small>last 30 days</small>
              </header>
              {routines.length ? (
                <ul className="st-routines">
                  {routines.map(({ i, planned, ticked, pct, run }) => (
                    <li key={i.id}>
                      <i className="st-dot" style={{ background: COLORS[i.color] ?? COLORS[2] }} />
                      <span className="st-r-title">{i.title}</span>
                      <span className="st-r-bar"><span style={{ width: `${pct}%` }} /></span>
                      <span className="st-r-num">{ticked}/{planned}</span>
                      <b className="st-r-pct">{pct}%</b>
                      <span className="st-r-streak">{run >= 2 ? `${run}-day streak` : ''}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty">Nothing planned in the last 30 days yet. Add tiles on Today to start tracking.</p>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}
