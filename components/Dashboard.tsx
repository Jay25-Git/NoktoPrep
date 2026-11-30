import type { CodingStats, Goal, Item, Profile } from '@/lib/types'
import { COLORS, addDays, clock, toMin } from '@/lib/time'
import { DAY_NAMES, type DoneSet, doneKey, isNow, scheduled, streak, weekday } from '@/lib/schedule'
import { dueLabel, goalStats, isTaskGoal, nextTask } from '@/lib/goals'
import Avatar from './Avatar'
import Heatmap from './Heatmap'
import { GREEN } from '@/lib/stats'

type Props = {
  me?: Profile
  people: Profile[]
  items: Item[]
  goals: Goal[]
  done: DoneSet
  today: string
  now: Date
  onOpen: (item: Item) => void
  onToggle: (item: Item) => void
  onGoalStep: (goal: Goal) => void
  onGo: (view: 'today' | 'goals' | 'stats' | 'coding') => void
  coding?: CodingStats | null
}

const tickDay = (i: Item, d: string) => (i.repeat_daily ? d : (i.day ?? d))

function greeting(h: number) {
  if (h < 5) return 'Up late'
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function Ring({ pct, color, size = 76 }: { pct: number; color: string; size?: number }) {
  const r = size / 2 - 7
  const c = 2 * Math.PI * r
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="ring" aria-hidden>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line)" strokeWidth="8" />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={color}
        strokeWidth="8"
        strokeLinecap="round"
        strokeDasharray={c}
        strokeDashoffset={c * (1 - pct / 100)}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central" className="ringtxt">
        {pct}%
      </text>
    </svg>
  )
}

export default function Dashboard({ me, people, items, goals, done, today, now, onOpen, onToggle, onGoalStep, onGo, coding }: Props) {
  const nowMin = now.getHours() * 60 + now.getMinutes()
  const isDone = (i: Item, d: string) => done.has(doneKey(i.id, tickDay(i, d)))
  const planFor = (owner: string | null, d: string) =>
    items.filter((i) => (owner == null || i.owner === owner) && scheduled(i, d))

  // ---- today per person ----
  const personToday = people.map((p) => {
    const plan = planFor(p.id, today)
    const ticked = plan.filter((i) => isDone(i, today)).length
    const current = plan.find((i) => isNow(i, nowMin))
    const next = plan
      .filter((i) => !isDone(i, today) && (toMin(i.start_time) ?? -1) > nowMin)
      .sort((a, b) => toMin(a.start_time)! - toMin(b.start_time)!)[0]
    return { p, total: plan.length, ticked, pct: plan.length ? Math.round((ticked / plan.length) * 100) : 0, current, next }
  })
  const allTotal = personToday.reduce((a, r) => a + r.total, 0)
  const allDone = personToday.reduce((a, r) => a + r.ticked, 0)

  // ---- up next ----
  const upcoming = items
    .filter((i) => people.some((p) => p.id === i.owner) && scheduled(i, today) && !isDone(i, today))
    .filter((i) => {
      const e = toMin(i.end_time)
      const s = toMin(i.start_time)
      return s == null || (e ?? s + 1) > nowMin
    })
    .sort((a, b) => (toMin(a.start_time) ?? 9999) - (toMin(b.start_time) ?? 9999))
    .slice(0, 6)

  // ---- goals ----
  const ownerIds = new Set(people.map((p) => p.id))
  const activeGoals = goals
    .filter((g) => ownerIds.has(g.owner) && !goalStats(g).complete)
    .sort((a, b) => (a.deadline ?? '9999').localeCompare(b.deadline ?? '9999'))
  const reached = goals.filter((g) => ownerIds.has(g.owner) && goalStats(g).complete).length

  // ---- week + heatmap ----
  const week = Array.from({ length: 7 }, (_, k) => addDays(today, k - 6))
  const dayScore = (owner: string | null, d: string) => {
    const plan = planFor(owner, d).filter((i) => i.created_at.slice(0, 10) <= d)
    return { total: plan.length, ticked: plan.filter((i) => isDone(i, d)).length }
  }
  const weekRows = people.map((p) => {
    const rows = week.map((d) => dayScore(p.id, d))
    const t = rows.reduce((a, r) => a + r.total, 0)
    const k = rows.reduce((a, r) => a + r.ticked, 0)
    return { p, rows, pct: t ? Math.round((k / t) * 100) : 0 }
  })

  // ---- streaks ----
  const streaks = items
    .filter((i) => ownerIds.has(i.owner))
    .map((i) => ({ i, n: streak(i, today, done), p: people.find((p) => p.id === i.owner) }))
    .filter((x) => x.n >= 2)
    .sort((a, b) => b.n - a.n)
    .slice(0, 5)
  const bestStreak = streaks[0]?.n ?? 0
  const weekAll = (() => {
    const t = weekRows.reduce((a, r) => a + r.rows.reduce((x, y) => x + y.total, 0), 0)
    const k = weekRows.reduce((a, r) => a + r.rows.reduce((x, y) => x + y.ticked, 0), 0)
    return t ? Math.round((k / t) * 100) : 0
  })()

  return (
    <div className="dash">
      {/* hero */}
      <section className="hero">
        <div className="hello">
          <h2>
            {greeting(now.getHours())}
            {me ? `, ${me.name}` : ''}
          </h2>
          <p>
            {allTotal
              ? allDone === allTotal
                ? `Everything for today is done, all ${allTotal}.`
                : `${allDone} of ${allTotal} things done today. ${allTotal - allDone} to go.`
              : 'Nothing planned for today yet.'}
          </p>
          <div className="kpis">
            <div><b>{weekAll}%</b><span>this week</span></div>
            <div><b>{bestStreak}</b><span>best streak</span></div>
            <div><b>{activeGoals.length}</b><span>goals active</span></div>
            <div><b>{reached}</b><span>goals reached</span></div>
          </div>
        </div>
        <div className="people">
          {personToday.map(({ p, total, ticked, pct, current, next }) => (
            <div className="pcard" key={p.id}>
              <Ring pct={pct} color={p.color} />
              <div className="pinfo">
                <b>
                  <Avatar profile={p} />
                  {p.name}
                </b>
                <span>{total ? `${ticked} of ${total} done` : 'Nothing planned'}</span>
                {current ? (
                  <span className="pnow">
                    Now: <button onClick={() => onOpen(current)}>{current.title}</button>
                  </span>
                ) : next ? (
                  <span className="pnext">
                    Next: <button onClick={() => onOpen(next)}>{next.title}</button> at {clock(toMin(next.start_time)!)}
                  </span>
                ) : total ? (
                  <span className="pnext">Nothing else timed today</span>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>

      <div className="dgrid">
        {/* up next */}
        <section className="dcard">
          <header>
            <h3>Up next</h3>
            <button onClick={() => onGo('today')}>All of today</button>
          </header>
          {upcoming.length ? (
            <ul className="next">
              {upcoming.map((i) => {
                const s = toMin(i.start_time)
                const owner = people.find((p) => p.id === i.owner)
                const live = isNow(i, nowMin)
                return (
                  <li key={i.id} style={{ ['--c' as string]: COLORS[i.color] ?? COLORS[2] }}>
                    <button className="ck" onClick={() => onToggle(i)} aria-label={`Mark ${i.title} done`}>
                      <i />
                    </button>
                    <button className="nbody" onClick={() => onOpen(i)}>
                      <span className="ntime">{s != null ? clock(s) : 'Any'}</span>
                      <span className="ntitle">
                        {i.title}
                        {live && <em>Now</em>}
                      </span>
                      <Avatar profile={owner} />
                    </button>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="empty">Nothing left for today.</p>
          )}
        </section>

        {/* goals */}
        <section className="dcard">
          <header>
            <h3>Goals</h3>
            <button onClick={() => onGo('goals')}>All goals</button>
          </header>
          {activeGoals.length ? (
            <ul className="dgoals">
              {activeGoals.slice(0, 4).map((g) => {
                const st = goalStats(g)
                const owner = people.find((p) => p.id === g.owner)
                const due = g.deadline ? dueLabel(g.deadline, today) : null
                const tasksMode = isTaskGoal(g)
                const next = tasksMode ? nextTask(g) : undefined
                return (
                  <li key={g.id} style={{ ['--c' as string]: COLORS[g.color] ?? COLORS[2] }}>
                    <div className="dgtop">
                      <Avatar profile={owner} />
                      <b>{g.title}</b>
                      {(!tasksMode || next) && (
                        <button
                          onClick={() => onGoalStep(g)}
                          aria-label={tasksMode ? `Tick ${next!.t}` : `Add one to ${g.title}`}
                        >
                          {tasksMode ? 'Done ✓' : '+1'}
                        </button>
                      )}
                    </div>
                    {tasksMode && (
                      <div className="dgnext">{next ? <>Next: {next.t}</> : 'Add tasks to this goal on the Goals page'}</div>
                    )}
                    <div className="gbar" aria-hidden><span style={{ width: `${st.pct}%` }} /></div>
                    <div className="dgmeta">
                      {st.done} / {st.total} {tasksMode ? 'tasks' : g.unit}
                      {due && <span className={due.late ? 'late' : ''}>{due.text}</span>}
                    </div>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="empty">
              No active goals. <button className="link" onClick={() => onGo('goals')}>Add one</button>
            </p>
          )}
        </section>

        {/* week */}
        <section className="dcard">
          <header>
            <h3>This week</h3>
            <button onClick={() => onGo('stats')}>Stats</button>
          </header>
          <div className="wk">
            {week.map((d, k) => (
              <div className="wkday" key={d}>
                <div className="wkbars">
                  {weekRows.map(({ p, rows }) => {
                    const r = rows[k]
                    const h = r.total ? Math.max((r.ticked / r.total) * 100, 4) : 0
                    return (
                      <span key={p.id} title={`${p.name}: ${r.ticked}/${r.total}`}>
                        <i style={{ height: `${h}%`, background: GREEN }} />
                      </span>
                    )
                  })}
                </div>
                <small>{d === today ? 'Today' : DAY_NAMES[weekday(d)]}</small>
              </div>
            ))}
          </div>
          <div className="legend">
            {weekRows.map(({ p, pct }) => (
              <span key={p.id}>
                <i style={{ background: GREEN }} />
                {p.name} {pct}%
              </span>
            ))}
          </div>
        </section>

        {/* heatmap */}
        <section className="dcard">
          <header>
            <h3>Consistency</h3>
            <small>last 20 weeks</small>
          </header>
          <Heatmap items={items} done={done} owner={null} today={today} weeks={20} />
        </section>

        {/* coding */}
        {coding !== undefined && (
          <section className="dcard wide">
            <header>
              <h3>Coding today</h3>
              <button onClick={() => onGo('coding')}>All coding stats</button>
            </header>
            {!coding ? (
              <p className="empty">Loading your GitHub and LeetCode stats…</p>
            ) : (
              <div className="co-today">
                {coding.github?.ok && (
                  <div>
                    <small>GitHub</small>
                    <b>{coding.github.data.today}</b>
                    <span>contributions today · {coding.github.data.streak}-day streak</span>
                  </div>
                )}
                {coding.leetcode?.ok && (
                  <div>
                    <small>LeetCode</small>
                    <b>{coding.leetcode.data.today}</b>
                    <span>submissions today · {coding.leetcode.data.solved.all} solved</span>
                  </div>
                )}
                {coding.codeforces?.ok && (
                  <div>
                    <small>Codeforces</small>
                    <b>{coding.codeforces.data.rating ?? '–'}</b>
                    <span>rating · {coding.codeforces.data.solved} solved</span>
                  </div>
                )}
                {coding.codechef?.ok && (
                  <div>
                    <small>CodeChef</small>
                    <b>{coding.codechef.data.rating ?? '–'}</b>
                    <span>{coding.codechef.data.stars ? `${coding.codechef.data.stars}★ · ` : ''}{coding.codechef.data.today} submissions today</span>
                  </div>
                )}
                {[coding.github, coding.leetcode, coding.codeforces, coding.codechef].every((r) => !r || !r.ok) && (
                  <p className="empty">Couldn’t load stats. Open Coding to see why.</p>
                )}
              </div>
            )}
          </section>
        )}

        {/* streaks */}
        <section className="dcard wide">
          <header>
            <h3>Top streaks</h3>
          </header>
          {streaks.length ? (
            <ol className="board">
              {streaks.map(({ i, n, p }, k) => (
                <li key={i.id}>
                  <span className="rank">{k + 1}</span>
                  <Avatar profile={p} />
                  <button onClick={() => onOpen(i)}>{i.title}</button>
                  <b>{n} days</b>
                </li>
              ))}
            </ol>
          ) : (
            <p className="empty">Tick a routine two days in a row to start a streak.</p>
          )}
        </section>
      </div>
    </div>
  )
}
