'use client'

import { useState } from 'react'
import type { Item, Profile } from '@/lib/types'
import { COLORS, dayLabel, timeInput, toMin } from '@/lib/time'
import { ALL_DAYS, DAY_LETTERS, DAY_NAMES, WEEKDAYS, WEEKEND, repeatLabel, sameDays } from '@/lib/schedule'
import Avatar from './Avatar'

type Props = {
  item: Item
  day: string
  today: string
  people: Profile[]
  done: boolean
  onToggle: () => void
  onUpdate: (patch: Partial<Item>) => void
  onDelete: () => void
  onClose: () => void
  onCopyTo: (owner: string) => void
  streak: number
}

export default function Detail({ item, day, today, people, done, onToggle, onUpdate, onDelete, onClose, onCopyTo, streak }: Props) {
  const [title, setTitle] = useState(item.title)
  const [note, setNote] = useState(item.note)
  const [newEntry, setNewEntry] = useState('')
  const [armed, setArmed] = useState(false)
  const [timeError, setTimeError] = useState('')
  const color = COLORS[item.color] ?? COLORS[2]
  const [copied, setCopied] = useState('')
  const days = item.repeat_days?.length ? item.repeat_days : ALL_DAYS
  const repeatIs = (set: number[]) => item.repeat_daily && sameDays(days, set)
  const toggleDay = (k: number) => {
    const next = days.includes(k) ? days.filter((d) => d !== k) : [...days, k].sort()
    if (next.length) onUpdate({ repeat_daily: true, repeat_days: next })
  }

  const setTimes = (start: string | null, end: string | null) => {
    if (start && end && toMin(end)! <= toMin(start)!) {
      setTimeError('End time must be after the start time.')
      return
    }
    setTimeError('')
    onUpdate({ start_time: start, end_time: end })
  }

  return (
    <>
      <div className="dtop">
        <span className="av" style={{ background: color }} />
        <span style={{ fontSize: 14, color: 'var(--mute)' }}>
          {item.repeat_daily ? `Repeats ${repeatLabel(item)} · ${dayLabel(day, today)}` : dayLabel(item.day ?? today, today)}
        </span>
        <button className="x" onClick={onClose} aria-label="Close">×</button>
      </div>

      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <button className="ck" style={{ ['--c' as string]: color }} onClick={onToggle} aria-label="Toggle done">
          <i className={done ? 'on' : ''} />
        </button>
        <input
          className="ttl"
          value={title}
          maxLength={80}
          aria-label="Title"
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => {
            const t = title.trim()
            if (t && t !== item.title) onUpdate({ title: t })
            else setTitle(item.title)
          }}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      </div>

      <div className="fl">Time</div>
      <div className="two">
        <input
          className="fi"
          type="time"
          aria-label="Start"
          defaultValue={timeInput(item.start_time)}
          onChange={(e) => setTimes(e.target.value || null, item.end_time)}
        />
        <input
          className="fi"
          type="time"
          aria-label="End"
          defaultValue={timeInput(item.end_time)}
          onChange={(e) => setTimes(item.start_time, e.target.value || null)}
        />
      </div>
      {timeError && <p className="note" style={{ color: 'var(--danger)' }}>{timeError}</p>}

      <div className="fl">Remind me</div>
      <div className="seg">
        {[
          { v: null, l: 'Off' },
          { v: 0, l: 'At start' },
          { v: 5, l: '5 min' },
          { v: 10, l: '10 min' },
          { v: 30, l: '30 min' },
        ].map((o) => (
          <button key={String(o.v)} aria-pressed={(item.remind_minutes ?? null) === o.v} onClick={() => onUpdate({ remind_minutes: o.v })}>
            {o.l}
          </button>
        ))}
      </div>
      {item.remind_minutes != null && !item.start_time && <p className="note">Add a start time to get this reminder.</p>}

      <div className="fl">Repeat</div>
      <div className="seg">
        <button aria-pressed={repeatIs(ALL_DAYS)} onClick={() => onUpdate({ repeat_daily: true, repeat_days: ALL_DAYS })}>Every day</button>
        <button aria-pressed={repeatIs(WEEKDAYS)} onClick={() => onUpdate({ repeat_daily: true, repeat_days: WEEKDAYS })}>Weekdays</button>
        <button aria-pressed={repeatIs(WEEKEND)} onClick={() => onUpdate({ repeat_daily: true, repeat_days: WEEKEND })}>Weekends</button>
        <button aria-pressed={!item.repeat_daily} onClick={() => onUpdate({ repeat_daily: false, day: item.day ?? day })}>
          One day
        </button>
      </div>
      {item.repeat_daily && (
        <div className="dayschips" role="group" aria-label="Repeat on these days">
          {DAY_LETTERS.map((l, k) => (
            <button key={k} aria-pressed={days.includes(k)} aria-label={DAY_NAMES[k]} onClick={() => toggleDay(k)}>
              {l}
            </button>
          ))}
        </div>
      )}
      {item.repeat_daily && streak >= 1 && (
        <p className="note">{streak === 1 ? 'Done 1 day in a row' : `${streak}-day streak`}. Keep it going.</p>
      )}
      {!item.repeat_daily && (
        <input
          className="fi"
          type="date"
          aria-label="Date"
          style={{ marginTop: 8 }}
          defaultValue={item.day ?? day}
          onChange={(e) => e.target.value && onUpdate({ day: e.target.value })}
        />
      )}

      <div className="fl">Whose</div>
      <div className="seg">
        {people.map((p) => (
          <button key={p.id} aria-pressed={item.owner === p.id} onClick={() => onUpdate({ owner: p.id })}>
            <Avatar profile={p} />
            {p.name}
          </button>
        ))}
      </div>

      {people.filter((p) => p.id !== item.owner).length > 0 && (
        <div className="seg" style={{ marginTop: 8 }}>
          {people
            .filter((p) => p.id !== item.owner)
            .map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  onCopyTo(p.id)
                  setCopied(p.name)
                }}
              >
                + Copy to {p.name}
              </button>
            ))}
        </div>
      )}
      {copied && <p className="note">Copied to {copied}’s plan.</p>}

      <div className="fl">Colour</div>
      <div className="sw">
        {COLORS.map((c, k) => (
          <button
            key={c}
            style={{ ['--c' as string]: c }}
            aria-pressed={item.color === k}
            aria-label={`Colour ${k + 1}`}
            onClick={() => onUpdate({ color: k })}
          />
        ))}
      </div>

      <div className="fl">Notes</div>
      <textarea
        value={note}
        maxLength={1000}
        placeholder="Add a note"
        onChange={(e) => setNote(e.target.value)}
        onBlur={() => note !== item.note && onUpdate({ note })}
      />

      <div className="fl">Checklist</div>
      <ul className="items">
        {item.checklist.map((x, k) => (
          <li key={k} className={x.d ? 'on' : ''}>
            <button
              className="bx"
              aria-label={`Tick ${x.t}`}
              onClick={() => onUpdate({ checklist: item.checklist.map((y, j) => (j === k ? { ...y, d: !y.d } : y)) })}
            >
              <i />
            </button>
            <span>{x.t}</span>
            <button
              className="rm"
              aria-label={`Remove ${x.t}`}
              onClick={() => onUpdate({ checklist: item.checklist.filter((_, j) => j !== k) })}
            >
              ×
            </button>
          </li>
        ))}
      </ul>
      <form
        className="subadd"
        onSubmit={(e) => {
          e.preventDefault()
          const t = newEntry.trim()
          if (!t) return
          onUpdate({ checklist: [...item.checklist, { t: t.slice(0, 80), d: false }] })
          setNewEntry('')
        }}
      >
        <input className="fi" placeholder="Add an item" maxLength={80} value={newEntry} onChange={(e) => setNewEntry(e.target.value)} />
        <button>Add</button>
      </form>

      <button className="del" onClick={() => (armed ? onDelete() : setArmed(true))}>
        {armed ? 'Tap again to delete' : 'Delete'}
      </button>
    </>
  )
}
