'use client'

import { useEffect, useRef, useState } from 'react'
import type { Goal, GoalTask, Profile } from '@/lib/types'
import { COLORS } from '@/lib/time'
import { dueLabel, goalStats, isTaskGoal } from '@/lib/goals'
import Avatar from './Avatar'

export type NewGoal = Pick<Goal, 'title' | 'target' | 'unit' | 'deadline' | 'owner' | 'color' | 'kind' | 'tasks'>

type Props = {
  goals: Goal[]
  people: Profile[]
  today: string
  defaultOwner: string
  onAdd: (g: NewGoal) => Promise<boolean>
  onUpdate: (id: string, patch: Partial<Goal>) => void
  onDelete: (id: string) => void
}

export default function Goals({ goals, people, today, defaultOwner, onAdd, onUpdate, onDelete }: Props) {
  const [kind, setKind] = useState<Goal['kind']>('tasks')
  const [title, setTitle] = useState('')
  const [target, setTarget] = useState('10')
  const [unit, setUnit] = useState('')
  const [deadline, setDeadline] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [formError, setFormError] = useState('')

  const add = async (e: React.FormEvent) => {
    e.preventDefault()
    const t = title.trim()
    const n = parseInt(target, 10)
    if (!t) return setFormError('Give the goal a name.')
    if (kind === 'count' && !(n >= 1)) return setFormError('Target must be 1 or more.')
    setFormError('')
    setBusy(true)
    const ok = await onAdd({
      title: t.slice(0, 80),
      kind,
      tasks: [],
      target: kind === 'count' ? Math.min(n, 100000) : 1,
      unit: kind === 'count' ? unit.trim().slice(0, 20) : '',
      deadline: deadline || null,
      owner: defaultOwner,
      color: goals.length % 6,
    })
    setBusy(false)
    if (ok) {
      setTitle('')
      setUnit('')
      setDeadline('')
      setTarget('10')
    }
  }

  const active = goals.filter((g) => !goalStats(g).complete)
  const finished = goals.filter((g) => goalStats(g).complete)

  const card = (g: Goal) => (
    <GoalCard
      key={g.id}
      goal={g}
      owner={people.find((p) => p.id === g.owner)}
      today={today}
      editing={open === g.id}
      onToggleEdit={() => setOpen(open === g.id ? null : g.id)}
      onUpdate={(patch) => onUpdate(g.id, patch)}
      editor={
        <GoalEditor
          key={g.id}
          goal={g}
          people={people}
          onUpdate={(patch) => onUpdate(g.id, patch)}
          onDelete={() => {
            setOpen(null)
            onDelete(g.id)
          }}
        />
      }
    />
  )

  return (
    <div>
      <form className={`gform ${kind}`} onSubmit={add}>
        <div className="seg gkind" role="group" aria-label="Goal type">
          <button type="button" aria-pressed={kind === 'tasks'} onClick={() => setKind('tasks')}>Task list</button>
          <button type="button" aria-pressed={kind === 'count'} onClick={() => setKind('count')}>Number</button>
        </div>
        <input
          className="fi gname"
          placeholder={kind === 'tasks' ? 'New goal, e.g. Get into GSoC 2027' : 'New goal, e.g. Merge PRs'}
          aria-label="Goal"
          maxLength={80}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        {kind === 'count' && (
          <>
            <input className="fi" type="number" min={1} aria-label="Target" value={target} onChange={(e) => setTarget(e.target.value)} />
            <input className="fi" placeholder="Unit, e.g. PRs" aria-label="Unit" maxLength={20} value={unit} onChange={(e) => setUnit(e.target.value)} />
          </>
        )}
        <input className="fi" type="date" aria-label="Deadline (optional)" title="Deadline (optional)" value={deadline} onChange={(e) => setDeadline(e.target.value)} />
        <button className="go" disabled={busy}>{busy ? 'Adding…' : 'Add goal'}</button>
      </form>
      <p className="note">
        {kind === 'tasks'
          ? 'Task list: add the steps inside the goal after creating it. Progress fills as you tick them.'
          : 'Number: count up to a target with + and −.'}
      </p>
      {formError && <p className="note" style={{ color: 'var(--danger)' }}>{formError}</p>}

      {!goals.length && <p className="empty">No goals yet. Try “Get into GSoC 2027” as a task list, or “Read 12 books” as a number.</p>}
      {active.length > 0 && (
        <section>
          <h2>In progress <small>{active.length}</small></h2>
          <div className="goals">{active.map(card)}</div>
        </section>
      )}
      {finished.length > 0 && (
        <section>
          <h2>Reached <small>{finished.length}</small></h2>
          <div className="goals">{finished.map(card)}</div>
        </section>
      )}
    </div>
  )
}

function GoalCard({
  goal: g,
  owner,
  today,
  editing,
  onToggleEdit,
  onUpdate,
  editor,
}: {
  goal: Goal
  owner?: Profile
  today: string
  editing: boolean
  onToggleEdit: () => void
  onUpdate: (patch: Partial<Goal>) => void
  editor: React.ReactNode
}) {
  const stats = goalStats(g)
  const due = g.deadline && !stats.complete ? dueLabel(g.deadline, today) : null
  const tasksMode = isTaskGoal(g)
  return (
    <div className={`goal${stats.complete ? ' complete' : ''}`} style={{ ['--c' as string]: COLORS[g.color] ?? COLORS[2] }}>
      <div className="gtop">
        <button className="gtitle" onClick={onToggleEdit} aria-expanded={editing}>
          <b>{g.title}</b>
          <span className="meta">
            <Avatar profile={owner} />
            {owner?.name ?? 'Someone'}
            {due && <span className={due.late ? 'late' : ''}> · {due.text}</span>}
            {stats.complete && ' · reached'}
          </span>
        </button>
        {!tasksMode && (
          <div className="gstep">
            <button aria-label={`Take one off ${g.title}`} disabled={g.progress <= 0} onClick={() => onUpdate({ progress: g.progress - 1 })}>
              −
            </button>
            <button aria-label={`Add one to ${g.title}`} onClick={() => onUpdate({ progress: g.progress + 1 })}>
              +
            </button>
          </div>
        )}
      </div>
      <div className="gbar" aria-hidden>
        <span style={{ width: `${stats.pct}%` }} />
      </div>
      <div className="gnum">
        <b>{stats.done}</b> / {stats.total} {tasksMode ? (stats.total === 1 ? 'task' : 'tasks') : g.unit}
        <span>{stats.pct}%</span>
      </div>
      {tasksMode && <TaskList goal={g} today={today} onChange={(tasks) => onUpdate({ tasks })} />}
      {editing && editor}
    </div>
  )
}

function TaskList({ goal, today, onChange }: { goal: Goal; today: string; onChange: (tasks: GoalTask[]) => void }) {
  const tasks = goal.tasks ?? []
  const [text, setText] = useState('')
  const [due, setDue] = useState('')
  const [showDone, setShowDone] = useState(false)
  const [ai, setAi] = useState<{ busy: boolean; error: string; list: GoalTask[]; pick: boolean[] }>({ busy: false, error: '', list: [], pick: [] })
  const suggest = async () => {
    setAi({ busy: true, error: '', list: [], pick: [] })
    try {
      const res = await fetch('/api/ai/goal', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: goal.title, deadline: goal.deadline, today, existing: tasks.map((x) => x.t) }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.')
      const list = (data.tasks as { t: string; due: string | null }[]).map((k) => ({ t: k.t, d: false, due: k.due }))
      setAi({ busy: false, error: '', list, pick: list.map(() => true) })
    } catch (e) {
      setAi({ busy: false, error: (e as Error).message, list: [], pick: [] })
    }
  }
  const openTasks = tasks.map((t, i) => ({ t, i })).filter((x) => !x.t.d)
  const doneTasks = tasks.map((t, i) => ({ t, i })).filter((x) => x.t.d)

  const row = ({ t, i }: { t: GoalTask; i: number }) => {
    const d = t.due && !t.d ? dueLabel(t.due, today) : null
    return (
      <li key={i} className={t.d ? 'on' : ''}>
        <button className="bx" aria-label={`${t.d ? 'Untick' : 'Tick'} ${t.t}`} onClick={() => onChange(tasks.map((x, j) => (j === i ? { ...x, d: !x.d } : x)))}>
          <i />
        </button>
        <span>
          {t.t}
          {d && <small className={`tdue${d.late ? ' late' : ''}`}>{d.text}</small>}
        </span>
        <button className="rm" aria-label={`Remove ${t.t}`} onClick={() => onChange(tasks.filter((_, j) => j !== i))}>
          ×
        </button>
      </li>
    )
  }

  return (
    <div className="gtasks">
      {tasks.length === 0 && <p className="note">No tasks yet. Add the first step below.</p>}
      <ul className="items">{openTasks.map(row)}</ul>
      {doneTasks.length > 0 && (
        <>
          <button className="showdone" onClick={() => setShowDone(!showDone)} aria-expanded={showDone}>
            {showDone ? 'Hide' : 'Show'} {doneTasks.length} done
          </button>
          {showDone && <ul className="items">{doneTasks.map(row)}</ul>}
        </>
      )}
      {ai.list.length > 0 ? (
        <div className="ai-steps">
          <p className="ai-steps-h"><span aria-hidden>✦</span> Suggested steps</p>
          <ul>
            {ai.list.map((k, i) => (
              <li key={i} style={{ ['--i' as string]: i }}>
                <label>
                  <input type="checkbox" checked={ai.pick[i]} onChange={() => setAi((a) => ({ ...a, pick: a.pick.map((v, j) => (j === i ? !v : v)) }))} />
                  <span>{k.t}{k.due && <small className="tdue">{dueLabel(k.due, today)?.text}</small>}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="ai-steps-act">
            <button type="button" className="ghost-btn" onClick={() => setAi({ busy: false, error: '', list: [], pick: [] })}>Cancel</button>
            <button
              type="button"
              className="go"
              disabled={!ai.pick.some(Boolean)}
              onClick={() => {
                onChange([...tasks, ...ai.list.filter((_, i) => ai.pick[i])])
                setAi({ busy: false, error: '', list: [], pick: [] })
              }}
            >
              Add {ai.pick.filter(Boolean).length} steps
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="ai-suggest" onClick={suggest} disabled={ai.busy}>
          <span aria-hidden>✦</span> {ai.busy ? 'Thinking…' : tasks.length ? 'Suggest more steps' : 'Suggest steps with AI'}
        </button>
      )}
      {ai.error && <p className="error">{ai.error}</p>}
      <form
        className="taskadd"
        onSubmit={(e) => {
          e.preventDefault()
          const v = text.trim()
          if (!v) return
          onChange([...tasks, { t: v.slice(0, 100), d: false, due: due || null }])
          setText('')
          setDue('')
        }}
      >
        <input className="fi" placeholder="Add a task, e.g. Write proposal" aria-label="New task" maxLength={100} value={text} onChange={(e) => setText(e.target.value)} />
        <input className="fi" type="date" aria-label="Task due date (optional)" title="Due date (optional)" value={due} onChange={(e) => setDue(e.target.value)} />
        <button>Add</button>
      </form>
    </div>
  )
}

function GoalEditor({
  goal,
  people,
  onUpdate,
  onDelete,
}: {
  goal: Goal
  people: Profile[]
  onUpdate: (patch: Partial<Goal>) => void
  onDelete: () => void
}) {
  const [title, setTitle] = useState(goal.title)
  const [note, setNote] = useState(goal.note)
  const [armed, setArmed] = useState(false)
  const [progress, setProgress] = useState(String(goal.progress))
  const progressRef = useRef<HTMLInputElement>(null)
  const tasksMode = isTaskGoal(goal)
  // Follow +/- taps (and your friend's changes) unless you're typing in the box.
  useEffect(() => {
    if (document.activeElement !== progressRef.current) setProgress(String(goal.progress))
  }, [goal.progress])

  return (
    <div className="gedit">
      <label className="fl" htmlFor={`gt-${goal.id}`}>Name</label>
      <input
        id={`gt-${goal.id}`}
        className="fi"
        value={title}
        maxLength={80}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => (title.trim() && title.trim() !== goal.title ? onUpdate({ title: title.trim() }) : setTitle(goal.title))}
      />
      <div className={tasksMode ? 'two' : 'three'}>
        {!tasksMode && (
          <>
            <div>
              <label className="fl" htmlFor={`gp-${goal.id}`}>Done so far</label>
              <input
                id={`gp-${goal.id}`}
                className="fi"
                type="number"
                min={0}
                ref={progressRef}
                value={progress}
                onChange={(e) => setProgress(e.target.value)}
                onBlur={() => {
                  const n = parseInt(progress, 10)
                  if (n >= 0 && n !== goal.progress) onUpdate({ progress: n })
                  else setProgress(String(goal.progress))
                }}
              />
            </div>
            <div>
              <label className="fl" htmlFor={`gg-${goal.id}`}>Target</label>
              <input
                id={`gg-${goal.id}`}
                className="fi"
                type="number"
                min={1}
                defaultValue={goal.target}
                onChange={(e) => {
                  const n = parseInt(e.target.value, 10)
                  if (n >= 1) onUpdate({ target: Math.min(n, 100000) })
                }}
              />
            </div>
          </>
        )}
        <div>
          <label className="fl" htmlFor={`gd-${goal.id}`}>Deadline</label>
          <input
            id={`gd-${goal.id}`}
            className="fi"
            type="date"
            defaultValue={goal.deadline ?? ''}
            onChange={(e) => onUpdate({ deadline: e.target.value || null })}
          />
        </div>
      </div>
      <div className="fl">Type</div>
      <div className="seg">
        <button aria-pressed={tasksMode} onClick={() => onUpdate({ kind: 'tasks' })}>Task list</button>
        <button aria-pressed={!tasksMode} onClick={() => onUpdate({ kind: 'count' })}>Number</button>
      </div>
      <div className="fl">Whose</div>
      <div className="seg">
        {people.map((p) => (
          <button key={p.id} aria-pressed={goal.owner === p.id} onClick={() => onUpdate({ owner: p.id })}>
            <Avatar profile={p} />
            {p.name}
          </button>
        ))}
      </div>
      <div className="fl">Colour</div>
      <div className="sw">
        {COLORS.map((c, k) => (
          <button key={c} style={{ ['--c' as string]: c }} aria-pressed={goal.color === k} aria-label={`Colour ${k + 1}`} onClick={() => onUpdate({ color: k })} />
        ))}
      </div>
      <div className="fl">Notes</div>
      <textarea value={note} maxLength={1000} placeholder="Why this goal, links, how you'll get there…" onChange={(e) => setNote(e.target.value)} onBlur={() => note !== goal.note && onUpdate({ note })} />
      <button className="del" onClick={() => (armed ? onDelete() : setArmed(true))}>
        {armed ? 'Tap again to delete' : 'Delete goal'}
      </button>
    </div>
  )
}
