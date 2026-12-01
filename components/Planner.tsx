'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { loadBoard } from '@/lib/board'
import type { Board, CalendarEvent, CodingStats, Goal, Item, Profile } from '@/lib/types'
import { PARTS, addDays, clock, dayLabel, iso, partOf, toMin } from '@/lib/time'
import { goalStats, isTaskGoal, nextTask } from '@/lib/goals'
import { ALL_DAYS, buildDoneSet, doneKey, isNow, scheduled, streak } from '@/lib/schedule'
import Avatar from './Avatar'
import Coding from './Coding'
import Dashboard from './Dashboard'
import DayView from './DayView'
import Detail from './Detail'
import Goals, { type NewGoal } from './Goals'
import { icons } from './Icons'
import ProfileSettings from './ProfileSettings'
import AiPlanner from './AiPlanner'
import Nok from './Nok'
import type { PlanGoal, PlanTile } from '@/app/api/ai/plan/route'
import ThemeToggle from './ThemeToggle'
import PwaSetup from './PwaSetup'
import Progress from './Progress'
import Stats from './Stats'
import Tile from './Tile'

type View = 'dash' | 'coding' | 'today' | 'tomorrow' | 'week' | 'day' | 'goals' | 'stats'
const TITLES: Record<View, string> = {
  dash: 'Dashboard',
  coding: 'Coding',
  today: 'Today',
  tomorrow: 'Tomorrow',
  week: 'Next 7 days',
  day: 'Day view',
  goals: 'Goals',
  stats: 'Stats',
}

const hmLabel = (t: string | null) => {
  const m = toMin(t)
  return m == null ? '' : clock(m)
}
const byTime = (a: Item, b: Item) => (toMin(a.start_time) ?? 9999) - (toMin(b.start_time) ?? 9999)
type DbError = { message: string } | null

export default function Planner({ userId, userEmail, initial }: { userId: string; userEmail?: string; initial: Board }) {
  const supabase = useMemo(() => createClient(), [])
  const [board, setBoard] = useState(initial)
  const [now, setNow] = useState<Date | null>(null)
  const [view, setView] = useState<View>('dash')
  const [who, setWho] = useState<string>('all')
  const [calDay, setCalDay] = useState('')
  const [sel, setSel] = useState<{ id: string; day: string } | null>(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [editingProfile, setEditingProfile] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  const [aiOpen, setAiOpen] = useState(false)
  const [aiSeed, setAiSeed] = useState('')
  const [dashAsk, setDashAsk] = useState('')
  const openAi = (seed = '') => {
    setAiSeed(seed)
    setMoreOpen(false)
    setAiOpen(true)
  }
  const [coding, setCoding] = useState<CodingStats | null>(null)
  const [codingLoading, setCodingLoading] = useState(false)
  const [codingError, setCodingError] = useState('')
  const [gEvents, setGEvents] = useState<CalendarEvent[]>([])
  const [gError, setGError] = useState('')

  // The clock comes from the viewer's device; it ticks every minute so "Now" and the day roll over.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const v = params.get('view')
    if (v && v in TITLES) setView(v as View)
    if (params.get('pw') === 'updated') setNotice('Your password was updated.')
    if (params.get('welcome')) setNotice('You’re all set. Tap a tile to edit it, or add your own above.')
    if (params.size) window.history.replaceState(null, '', window.location.pathname)
    const d = new Date()
    setNow(d)
    setCalDay(iso(d))
    const t = setInterval(() => setNow(new Date()), 60_000)
    return () => clearInterval(t)
  }, [])
  const today = now ? iso(now) : null
  const nowMin = now ? now.getHours() * 60 + now.getMinutes() : 0

  const refetch = useCallback(async () => {
    try {
      setBoard(await loadBoard(supabase))
    } catch {
      setError('Couldn’t load the latest changes. Check your connection.')
    }
  }, [supabase])

  const meProfile = board.profiles.find((p) => p.id === userId)
  const codingKey = [meProfile?.github_username, meProfile?.leetcode_username, meProfile?.codeforces_handle, meProfile?.codechef_handle].join('|')
  const hasCoding = codingKey.replace(/\|/g, '') !== ''
  const loadCoding = useCallback(async () => {
    const t = iso(new Date())
    setCodingLoading(true)
    setCodingError('')
    try {
      const res = await fetch(`/api/coding?today=${t}&tzo=${new Date().getTimezoneOffset()}`, { cache: 'no-store' })
      if (!res.ok) throw new Error(String(res.status))
      setCoding(await res.json())
    } catch {
      setCodingError('Couldn’t load your coding stats. Check your connection and try Refresh.')
    } finally {
      setCodingLoading(false)
    }
  }, [])
  // Load once usernames exist and you open the Dashboard or Coding page; reload when usernames change.
  const loadedFor = useRef('')
  useEffect(() => {
    if (!hasCoding || (view !== 'dash' && view !== 'coding')) return
    if (loadedFor.current === codingKey) return
    loadedFor.current = codingKey
    loadCoding()
  }, [view, codingKey, hasCoding, loadCoding])

  // Keep your timezone up to date so reminders arrive at your local time.
  useEffect(() => {
    if (!meProfile) return
    let tz = ''
    try {
      tz = Intl.DateTimeFormat().resolvedOptions().timeZone
    } catch {}
    if (tz && meProfile.tz !== undefined && meProfile.tz !== tz && /^[A-Za-z_]+(\/[A-Za-z0-9_+-]+){0,2}$/.test(tz)) {
      supabase.from('profiles').update({ tz }).eq('id', userId).then(() => {})
    }
  }, [meProfile, supabase, userId])

  // Google Calendar events (read-only) for yesterday through the next week.
  const icsUrl = meProfile?.google_ics_url ?? ''
  useEffect(() => {
    if (!icsUrl || !['dash', 'today', 'tomorrow', 'day'].includes(view)) return
    const t = iso(new Date())
    const from = addDays(t, -1)
    const to = addDays(t, 8)
    let gone = false
    fetch(`/api/calendar/events?from=${from}&to=${to}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((j) => {
        if (gone) return
        if (j.error) setGError(j.error)
        else {
          setGError('')
          setGEvents(j.events ?? [])
        }
      })
      .catch(() => !gone && setGError('Couldn’t load Google Calendar.'))
    return () => {
      gone = true
    }
  }, [icsUrl, view])

  // Live sync: any change by either of you reloads the board.
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => {
    const later = () => {
      clearTimeout(timer.current)
      timer.current = setTimeout(refetch, 250)
    }
    const channel = supabase.channel('noktoprep-board')
    for (const table of ['items', 'completions', 'profiles', 'goals']) {
      channel.on('postgres_changes', { event: '*', schema: 'public', table }, later)
    }
    channel.subscribe()
    return () => {
      clearTimeout(timer.current)
      supabase.removeChannel(channel)
    }
  }, [supabase, refetch])

  const run = async (request: PromiseLike<{ error: DbError }>) => {
    const { error } = await request
    if (error) {
      const hint = /repeat_days|goals|kind|tasks/.test(error.message)
        ? ' Run the files in supabase/migrations (002, then 004) in the Supabase SQL Editor.'
        : ''
      setError(`Couldn’t save: ${error.message}.${hint}`)
      refetch()
    }
  }

  const profileOf = (id: string) => board.profiles.find((p) => p.id === id)
  const done = useMemo(() => buildDoneSet(board.completions), [board.completions])
  const tickDay = (i: Item, d: string) => (i.repeat_daily ? d : (i.day ?? d))
  const isDone = (i: Item, d: string) => done.has(doneKey(i.id, tickDay(i, d)))
  const mine = (o: { owner: string }) => who === 'all' || o.owner === who
  const dayItems = (d: string) => board.items.filter((i) => mine(i) && scheduled(i, d)).sort(byTime)

  // ---- items ----
  const toggle = (i: Item, d: string) => {
    const day = tickDay(i, d)
    if (isDone(i, d)) {
      setBoard((b) => ({ ...b, completions: b.completions.filter((c) => !(c.item_id === i.id && c.day === day)) }))
      run(supabase.from('completions').delete().eq('item_id', i.id).eq('day', day))
    } else {
      setBoard((b) => ({ ...b, completions: [...b.completions, { item_id: i.id, day, done_by: userId }] }))
      run(supabase.from('completions').insert({ item_id: i.id, day, done_by: userId }))
    }
  }

  const updateItem = (id: string, patch: Partial<Item>) => {
    setBoard((b) => ({ ...b, items: b.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) }))
    run(supabase.from('items').update(patch).eq('id', id))
  }

  const removeItem = (id: string) => {
    setSel(null)
    setBoard((b) => ({ ...b, items: b.items.filter((i) => i.id !== id) }))
    run(supabase.from('items').delete().eq('id', id))
  }

  const insertItem = async (row: Partial<Item>) => {
    const { data, error } = await supabase.from('items').insert(row).select().single()
    if (error || !data) {
      setError(`Couldn’t add that: ${error?.message ?? 'unknown error'}`)
      return null
    }
    setBoard((b) => ({ ...b, items: [...b.items, data as Item] }))
    return data as Item
  }

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    const title = draft.trim()
    if (!title || !today) return
    const day = view === 'tomorrow' ? addDays(today, 1) : view === 'day' ? calDay : today
    const row = await insertItem({
      owner: who === 'all' ? userId : who,
      title: title.slice(0, 80),
      repeat_daily: true,
      repeat_days: ALL_DAYS,
      day,
      color: board.items.length % 6,
    })
    if (row) {
      setDraft('')
      setSel({ id: row.id, day })
    }
  }

  const copyTo = (i: Item, owner: string) => {
    insertItem({
      owner,
      title: i.title,
      start_time: i.start_time,
      end_time: i.end_time,
      repeat_daily: i.repeat_daily,
      repeat_days: i.repeat_days?.length ? i.repeat_days : ALL_DAYS,
      day: i.day,
      color: i.color,
      note: i.note,
      checklist: i.checklist.map((x) => ({ ...x, d: false })),
    })
  }

  // ---- goals ----
  const addGoal = async (g: NewGoal) => {
    const { data, error } = await supabase.from('goals').insert(g).select().single()
    if (error || !data) {
      run(Promise.resolve({ error: error ?? { message: 'unknown error' } }))
      return false
    }
    setBoard((b) => ({ ...b, goals: [...b.goals, data as Goal] }))
    return true
  }
  // ---- AI planner: add what the user accepted from the preview ----
  const addAiTile = async (t: PlanTile) => {
    const row = await insertItem({
      owner: userId,
      title: t.title,
      start_time: t.start,
      end_time: t.end,
      repeat_daily: t.when === 'repeat',
      repeat_days: t.when === 'repeat' ? t.days : ALL_DAYS,
      day: t.when === 'once' ? t.date : today,
      color: t.color,
      // Only send the reminder column when there is one, so this works even before the reminders migration.
      ...(t.remind !== null ? { remind_minutes: t.remind } : {}),
    })
    return !!row
  }
  const addAiGoal = (g: PlanGoal) =>
    addGoal({
      title: g.title,
      kind: 'tasks',
      tasks: g.tasks.map((k) => ({ t: k.t, d: false, due: k.due })),
      target: 1,
      unit: '',
      deadline: g.deadline,
      owner: userId,
      color: board.goals.length % 6,
    })

  const updateGoal = (id: string, patch: Partial<Goal>) => {
    setBoard((b) => ({ ...b, goals: b.goals.map((g) => (g.id === id ? { ...g, ...patch } : g)) }))
    run(supabase.from('goals').update(patch).eq('id', id))
  }
  const removeGoal = (id: string) => {
    setBoard((b) => ({ ...b, goals: b.goals.filter((g) => g.id !== id) }))
    run(supabase.from('goals').delete().eq('id', id))
  }
  /** Dashboard quick action: +1 for number goals, tick the next task for task-list goals. */
  const stepGoal = (g: Goal) => {
    if (isTaskGoal(g)) {
      const next = nextTask(g)
      if (next) updateGoal(g.id, { tasks: g.tasks.map((t, i) => (i === next.i ? { ...t, d: true } : t)) })
    } else updateGoal(g.id, { progress: g.progress + 1 })
  }

  // ---- profile ----
  const saveProfile = (patch: Partial<Omit<Profile, 'id' | 'created_at'>>) => {
    setBoard((b) => ({ ...b, profiles: b.profiles.map((p) => (p.id === userId ? { ...p, ...patch } : p)) }))
    // The photo is already saved by the profile dialog; everything else is written here.
    const { avatar_url: _photo, ...rest } = patch
    if (Object.keys(rest).length) run(supabase.from('profiles').update(rest).eq('id', userId))
  }

  if (!today) return <div className="loading">Loading your day…</div>

  const people = who === 'all' ? board.profiles : board.profiles.filter((p) => p.id === who)
  const me = profileOf(userId)
  const selected = sel ? board.items.find((i) => i.id === sel.id) : undefined
  const showDetail = !!selected && view !== 'goals' && view !== 'stats' && view !== 'coding'

  const tile = (i: Item, d: string) => (
    <Tile
      key={`${i.id}-${d}`}
      item={i}
      owner={profileOf(i.owner)}
      done={isDone(i, d)}
      selected={sel?.id === i.id && sel.day === d}
      now={d === today && isNow(i, nowMin)}
      streak={d === today ? streak(i, today, done) : 0}
      onToggle={() => toggle(i, d)}
      onOpen={() => setSel({ id: i.id, day: d })}
    />
  )

  const progressFor = (d: string) =>
    people.map((p) => {
      const plan = board.items.filter((i) => i.owner === p.id && scheduled(i, d))
      return { profile: p, total: plan.length, done: plan.filter((i) => isDone(i, d)).length }
    })

  const eventsFor = (d: string) => {
    const evs = gEvents.filter((e) => e.day === d)
    if (!evs.length) return null
    return (
      <section>
        <h2>From Google Calendar <small>{evs.length}</small></h2>
        <ul className="gcal-list">
          {evs.map((e) => (
            <li key={e.id}>
              <span className="gcal-time">{e.allDay ? 'All day' : `${hmLabel(e.start)}${e.end ? ` – ${hmLabel(e.end)}` : ''}`}</span>
              <span>{e.title}</span>
            </li>
          ))}
        </ul>
      </section>
    )
  }

  const boardFor = (d: string) => {
    const its = dayItems(d)
    if (!its.length) return <>{eventsFor(d)}<p className="empty">Nothing planned. Add something above.</p></>
    return <>{eventsFor(d)}{PARTS.map((part, k) => {
      const group = its.filter((i) => partOf(i.start_time) === k)
      if (!group.length) return null
      return (
        <section key={part}>
          <h2>{part} <small>{group.length}</small></h2>
          <div className="tiles">{group.map((i) => tile(i, d))}</div>
        </section>
      )
    })}</>
  }

  const weekBoard = () => {
    const repeating = board.items.filter((i) => mine(i) && i.repeat_daily).sort(byTime)
    const days = Array.from({ length: 7 }, (_, k) => addDays(today, k))
    const sections = days
      .map((d) => ({ d, group: board.items.filter((i) => mine(i) && !i.repeat_daily && i.day === d).sort(byTime) }))
      .filter((s) => s.group.length)
    if (!repeating.length && !sections.length) return <p className="empty">Nothing planned this week.</p>
    return (
      <>
        {repeating.length > 0 && (
          <section>
            <h2>Routine <small>{repeating.length}</small></h2>
            <div className="tiles">{repeating.map((i) => tile(i, today))}</div>
          </section>
        )}
        {sections.map(({ d, group }) => (
          <section key={d}>
            <h2>{dayLabel(d, today)} <small>{group.length}</small></h2>
            <div className="tiles">{group.map((i) => tile(i, d))}</div>
          </section>
        ))}
      </>
    )
  }

  const sub =
    view === 'today'
      ? now!.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })
      : view === 'day'
        ? dayLabel(calDay, today)
        : view === 'goals'
          ? `${board.goals.filter((g) => mine(g) && !goalStats(g).complete).length} in progress`
          : view === 'stats'
            ? 'Last 7 days'
            : ''

  const navButton = (v: View, label: string, count?: number) => (
    <button
      className="nav"
      aria-current={view === v}
      onClick={() => {
        setView(v)
        if (v === 'goals' || v === 'stats' || v === 'coding') setSel(null)
      }}
    >
      {icons[v]}
      {label}
      {count != null && <span className="n">{count}</span>}
    </button>
  )

  const go = (v: View) => {
    setView(v)
    setMoreOpen(false)
    if (v === 'goals' || v === 'stats' || v === 'coding') setSel(null)
    window.scrollTo({ top: 0 })
  }
  const MORE: View[] = ['tomorrow', 'week', 'day', 'stats']
  const tab = (v: View | 'more', label: string, badge?: number) => {
    const active = v === 'more' ? MORE.includes(view) || moreOpen : view === v && !moreOpen
    return (
      <button
        type="button"
        className="mtab"
        aria-current={active ? 'page' : undefined}
        onClick={() => (v === 'more' ? setMoreOpen((o) => !o) : go(v))}
      >
        <span className="mtab-ic">
          {v === 'more' ? (
            <svg viewBox="0 0 24 24" aria-hidden><circle cx="5" cy="12" r="1.6" /><circle cx="12" cy="12" r="1.6" /><circle cx="19" cy="12" r="1.6" /></svg>
          ) : (
            icons[v]
          )}
          {!!badge && <i className="mtab-n">{badge}</i>}
        </span>
        {label}
      </button>
    )
  }

  const plannerView = view === 'today' || view === 'tomorrow' || view === 'week' || view === 'day'

  return (
    <>
      <div className={`app${showDetail ? ' with-detail' : ''}`}>
        <header className="mtop">
          <div className="brand">NoktoPrep<span className="dot" aria-hidden /></div>
          <div className="mtop-r">
            <ThemeToggle />
            {me && (
              <button type="button" className="mtop-me" onClick={() => setEditingProfile(true)} aria-label="Edit your profile">
                <Avatar profile={me} size={34} />
              </button>
            )}
          </div>
        </header>
        <nav className="side">
          <div className="brand">NoktoPrep<span className="dot" aria-hidden /></div>
          {navButton('dash', 'Dashboard')}
          {navButton('coding', 'Coding')}
          {navButton('today', 'Today', dayItems(today).length)}
          {navButton('tomorrow', 'Tomorrow', dayItems(addDays(today, 1)).length)}
          {navButton('week', 'Next 7 days')}
          {navButton('day', 'Day view')}
          {navButton('goals', 'Goals', board.goals.filter((g) => mine(g) && !goalStats(g).complete).length)}
          {navButton('stats', 'Stats')}
          <button type="button" className="ai-nav" onClick={() => openAi()}>
            <span className="ai-nav-ic" aria-hidden>✦</span>
            Plan with AI
            <kbd>New</kbd>
          </button>
          {board.profiles.length > 1 && (
            <>
              <div className="lab">Whose</div>
              <button className="nav" aria-current={who === 'all'} onClick={() => setWho('all')}>
                <span className="av" style={{ background: 'linear-gradient(135deg,#c2416b 50%,#b08d57 50%)' }} aria-hidden />
                Everyone
              </button>
              {board.profiles.map((p) => (
                <button key={p.id} className="nav" aria-current={who === p.id} onClick={() => setWho(p.id)}>
                  <Avatar profile={p} />
                  {p.name}
                  {p.id === userId && <span className="n">you</span>}
                </button>
              ))}
            </>
          )}
          <PwaSetup />
          {gError && (view === 'today' || view === 'day') && <p className="note side-note">{gError}</p>}
          <div className="me">
            {me && (
              <button type="button" className="meprofile" onClick={() => setEditingProfile(true)} aria-label="Edit your profile">
                <Avatar profile={me} size={36} />
                <span>
                  <b>{me.name}</b>
                  <small>Edit profile</small>
                </span>
              </button>
            )}
            <div className="me-row">
              <ThemeToggle />
              <form action="/auth/signout" method="post">
                <button className="signout">Sign out</button>
              </form>
            </div>
          </div>
        </nav>

        <main>
          {notice && (
            <div className="okmsg" role="status">
              {notice}
              <button onClick={() => setNotice('')}>Dismiss</button>
            </div>
          )}
          {error && (
            <div className="error" role="alert">
              {error}
              <button onClick={() => setError('')}>Dismiss</button>
            </div>
          )}
          <div className="head">
            <h1>{TITLES[view]}<span className="dot" aria-hidden /></h1>
            <span className="sub">{sub}</span>
          </div>

          {plannerView && (
            <form className="add" onSubmit={add}>
              <input
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                placeholder="+ Add a daily thing, e.g. Gym"
                aria-label="New item"
                maxLength={80}
              />
              <button>Add</button>
              <button type="button" className="ai-btn" onClick={() => openAi()} aria-label="Plan with AI">
                <span aria-hidden>✦</span>
                <span className="ai-btn-t">Plan with AI</span>
              </button>
            </form>
          )}

          {view === 'dash' && (
            <form
              className="ai-ask"
              onSubmit={(e) => {
                e.preventDefault()
                openAi(dashAsk.trim())
                setDashAsk('')
              }}
            >
              <span className="ai-ask-ic" aria-hidden>✦</span>
              <input
                value={dashAsk}
                onChange={(e) => setDashAsk(e.target.value)}
                placeholder="Tell AI your plan… e.g. gym at 6, LeetCode daily, GSoC by March"
                aria-label="Describe your plan for the AI"
                maxLength={600}
              />
              <button>Plan it</button>
            </form>
          )}
          {view === 'dash' && (
            <Dashboard
              me={me}
              people={people}
              items={board.items}
              goals={board.goals}
              done={done}
              today={today}
              now={now!}
              onOpen={(i) => setSel({ id: i.id, day: today })}
              onToggle={(i) => toggle(i, today)}
              onGoalStep={stepGoal}
              coding={hasCoding ? coding : undefined}
              onGo={(v) => {
                setView(v)
                if (v !== 'today') setSel(null)
              }}
            />
          )}
          {view === 'today' && (
            <>
              <Progress rows={progressFor(today)} />
              {boardFor(today)}
            </>
          )}
          {view === 'tomorrow' && boardFor(addDays(today, 1))}
          {view === 'week' && weekBoard()}
          {view === 'day' && (
            <>
              <Progress rows={progressFor(calDay)} />
              <DayView
                day={calDay}
                today={today}
                items={dayItems(calDay)}
                people={people}
                isDone={(i) => isDone(i, calDay)}
                onPickDay={setCalDay}
                onOpen={(i) => setSel({ id: i.id, day: calDay })}
                nowMin={nowMin}
                events={gEvents}
                eventsOwner={userId}
              />
            </>
          )}
          {view === 'goals' && (
            <Goals
              goals={board.goals.filter(mine)}
              people={board.profiles}
              today={today}
              defaultOwner={who === 'all' ? userId : who}
              onAdd={addGoal}
              onUpdate={updateGoal}
              onDelete={removeGoal}
            />
          )}
          {view === 'coding' && (
            <Coding
              stats={coding}
              loading={codingLoading}
              error={codingError}
              today={today}
              me={me}
              onRefresh={loadCoding}
              onLink={() => setEditingProfile(true)}
            />
          )}
          {view === 'stats' && <Stats today={today} people={people} items={board.items} done={done} />}
        </main>

        <aside className={`detail${showDetail ? ' on' : ''}`}>
          {showDetail && selected && sel ? (
            <Detail
              key={selected.id}
              item={selected}
              day={sel.day}
              today={today}
              people={board.profiles}
              done={isDone(selected, sel.day)}
              streak={streak(selected, today, done)}
              onToggle={() => toggle(selected, sel.day)}
              onUpdate={(patch) => updateItem(selected.id, patch)}
              onDelete={() => removeItem(selected.id)}
              onClose={() => setSel(null)}
              onCopyTo={(owner) => copyTo(selected, owner)}
            />
          ) : (
            <p className="dz">
              {plannerView || view === 'dash' ? 'Tap a tile to see its details and checklist.' : 'Pick a tile on Today to see its details.'}
            </p>
          )}
        </aside>
      </div>
      <div className={`scrim${showDetail ? ' on' : ''}`} onClick={() => setSel(null)} />
      <Nok onClick={() => openAi()} label="NOK: plan with AI" />
      {today && <AiPlanner open={aiOpen} seed={aiSeed} today={today} onClose={() => setAiOpen(false)} onAddTile={addAiTile} onAddGoal={addAiGoal} />}
      {!aiOpen && !(showDetail && sel) && !editingProfile && (
        <button type="button" className="ai-fab" onClick={() => openAi()} aria-label="Plan with AI">
          <span className="ai-fab-ic" aria-hidden>✦</span>
          <span className="ai-fab-t">Ask NOK</span>
        </button>
      )}
      <nav className="mtabs" aria-label="Main">
        {tab('dash', 'Home')}
        {tab('today', 'Today', today ? dayItems(today).filter((i) => !isDone(i, today)).length : 0)}
        {tab('goals', 'Goals')}
        {tab('coding', 'Coding')}
        {tab('more', 'More')}
      </nav>
      <div className={`mmore-scrim${moreOpen ? ' on' : ''}`} onClick={() => setMoreOpen(false)} />
      <div className={`mmore${moreOpen ? ' on' : ''}`} role="dialog" aria-modal="true" aria-label="More" aria-hidden={!moreOpen}>
        <span className="grab" aria-hidden />
        <div className="mmore-grid">
          {MORE.map((v) => (
            <button key={v} type="button" className="mmore-btn" aria-current={view === v ? 'page' : undefined} onClick={() => go(v)}>
              {icons[v]}
              <span>{TITLES[v]}</span>
            </button>
          ))}
        </div>
        <div className="mmore-list">
          {me && (
            <button type="button" className="mmore-row" onClick={() => { setMoreOpen(false); setEditingProfile(true) }}>
              <Avatar profile={me} size={36} />
              <span><b>{me.name}</b><small>Profile, reminders, calendar, account</small></span>
            </button>
          )}
          <PwaSetup />
          <form action="/auth/signout" method="post">
            <button className="mmore-row signout-row">Sign out</button>
          </form>
        </div>
      </div>
      {editingProfile && me && (
        <ProfileSettings profile={me} email={userEmail} onSave={saveProfile} onClose={() => setEditingProfile(false)} />
      )}
    </>
  )
}
