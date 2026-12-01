'use client'

import { useEffect, useRef, useState } from 'react'
import { COLORS } from '@/lib/time'
import type { PlanGoal, PlanResult, PlanTile } from '@/app/api/ai/plan/route'

const EXAMPLES = [
  'Wake up at 6, gym 6:30 to 7:30 on weekdays, drink water every 2 hours',
  'Solve 1 LeetCode every morning at 9 and a Codeforces contest on Sundays at 8pm',
  'Get into GSoC 2027 by March 20, read 20 pages before bed',
]
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

const clock = (t: string | null) => {
  if (!t) return ''
  const [h, m] = t.split(':').map(Number)
  const ap = h < 12 ? 'am' : 'pm'
  const hh = h % 12 || 12
  return m ? `${hh}:${String(m).padStart(2, '0')}${ap}` : `${hh}${ap}`
}
const daysLabel = (t: PlanTile) => {
  if (t.when === 'once') return t.date ?? 'One day'
  const d = t.days
  if (d.length === 7) return 'Every day'
  if (d.join() === '0,1,2,3,4') return 'Weekdays'
  if (d.join() === '5,6') return 'Weekends'
  return d.map((x) => DAYS[x]).join(', ')
}
const shortDate = (iso: string | null) => (iso ? new Date(iso + 'T00:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short' }) : '')

type Props = {
  open: boolean
  /** Text typed elsewhere (e.g. the dashboard box): fill it in and plan straight away. */
  seed?: string
  today: string
  onClose: () => void
  onAddTile: (t: PlanTile) => Promise<boolean>
  onAddGoal: (g: PlanGoal) => Promise<boolean>
}

export default function AiPlanner({ open, seed = '', today, onClose, onAddTile, onAddGoal }: Props) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [result, setResult] = useState<PlanResult | null>(null)
  const [pickT, setPickT] = useState<boolean[]>([])
  const [pickG, setPickG] = useState<boolean[]>([])
  const box = useRef<HTMLTextAreaElement>(null)

  useEffect(() => {
    if (open) setTimeout(() => box.current?.focus(), 250)
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && open && onClose()
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [open, onClose])

  const seeded = useRef('')
  useEffect(() => {
    if (!open || !seed || seeded.current === seed) return
    seeded.current = seed
    setText(seed)
    setResult(null)
    run(seed)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, seed])
  useEffect(() => {
    if (!open) seeded.current = ''
  }, [open])

  const reset = () => {
    setResult(null)
    setError('')
  }

  const generate = (e?: React.FormEvent) => {
    e?.preventDefault()
    run(text)
  }
  const run = async (text: string) => {
    if (text.trim().length < 3 || busy) return
    setBusy(true)
    setError('')
    setResult(null)
    window.dispatchEvent(new CustomEvent('nok', { detail: 'think' }))
    try {
      const res = await fetch('/api/ai/plan', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text, today }) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Something went wrong. Try again.')
      const r = data as PlanResult
      setResult(r)
      setPickT(r.tiles.map(() => true))
      setPickG(r.goals.map(() => true))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
      window.dispatchEvent(new CustomEvent('nok', { detail: 'idle' }))
    }
  }

  const count = pickT.filter(Boolean).length + pickG.filter(Boolean).length

  const save = async () => {
    if (!result || !count) return
    setSaving(true)
    let failed = 0
    for (const [i, t] of result.tiles.entries()) if (pickT[i] && !(await onAddTile(t))) failed++
    for (const [i, g] of result.goals.entries()) if (pickG[i] && !(await onAddGoal(g))) failed++
    setSaving(false)
    if (failed) return setError(`${failed} couldn’t be added. The rest are on your board.`)
    setText('')
    reset()
    onClose()
    window.dispatchEvent(new CustomEvent('nok', { detail: 'happy' }))
  }

  return (
    <>
      <div className={`ai-scrim${open ? ' on' : ''}`} onClick={onClose} />
      <div className={`ai-sheet${open ? ' on' : ''}`} role="dialog" aria-modal="true" aria-labelledby="ai-title" aria-hidden={!open}>
        <span className="grab" aria-hidden />
        <div className="ai-head">
          <h2 id="ai-title">
            <span className="ai-spark" aria-hidden>✦</span> Plan with NOK
          </h2>
          <button type="button" className="x" onClick={onClose} aria-label="Close">×</button>
        </div>

        {!result && (
          <form onSubmit={generate}>
            <p className="note">Describe your routine or a goal in your own words. You’ll see a preview before anything is added.</p>
            <textarea
              ref={box}
              className="fi ai-text"
              rows={4}
              maxLength={600}
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) generate()
              }}
              placeholder="e.g. Gym at 6:30am on weekdays, LeetCode every morning, finish my GSoC proposal by March"
              disabled={busy}
            />
            <div className="ai-examples">
              {EXAMPLES.map((x) => (
                <button key={x} type="button" className="chip" onClick={() => setText(x)} disabled={busy}>
                  {x}
                </button>
              ))}
            </div>
            {error && <p className="error">{error}</p>}
            <button className="go ai-go" disabled={busy || text.trim().length < 3}>
              {busy ? <span className="ai-dots">Planning</span> : 'Make my plan'}
            </button>
            <p className="ai-fine">Uses AI · 25 requests a day · Check times before adding</p>
          </form>
        )}

        {result && (
          <div className="ai-preview">
            {result.note && <p className="note ai-note">{result.note}</p>}
            {result.tiles.length > 0 && (
              <>
                <h3>Tiles · {result.tiles.length}</h3>
                <ul className="ai-list">
                  {result.tiles.map((t, i) => (
                    <li key={i} style={{ ['--c' as string]: COLORS[t.color] ?? COLORS[0], ['--i' as string]: i }}>
                      <label>
                        <input type="checkbox" checked={pickT[i]} onChange={() => setPickT((p) => p.map((v, j) => (j === i ? !v : v)))} />
                        <span className="ai-tile">
                          <b>{t.title}</b>
                          <small>
                            {t.start ? `${clock(t.start)}${t.end ? `–${clock(t.end)}` : ''} · ` : 'Anytime · '}
                            {daysLabel(t)}
                            {t.remind !== null ? ` · reminder ${t.remind ? `${t.remind} min before` : 'at start'}` : ''}
                          </small>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {result.goals.length > 0 && (
              <>
                <h3>Goals · {result.goals.length}</h3>
                <ul className="ai-list">
                  {result.goals.map((g, i) => (
                    <li key={i} className="goal-row" style={{ ['--i' as string]: result.tiles.length + i }}>
                      <label>
                        <input type="checkbox" checked={pickG[i]} onChange={() => setPickG((p) => p.map((v, j) => (j === i ? !v : v)))} />
                        <span className="ai-tile">
                          <b>{g.title}</b>
                          <small>
                            {g.tasks.length} steps{g.deadline ? ` · by ${shortDate(g.deadline)}` : ''}
                          </small>
                          {g.tasks.length > 0 && (
                            <ol>
                              {g.tasks.map((k, j) => (
                                <li key={j}>
                                  {k.t}
                                  {k.due && <em>{shortDate(k.due)}</em>}
                                </li>
                              ))}
                            </ol>
                          )}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {error && <p className="error">{error}</p>}
            <div className="ai-actions">
              <button type="button" className="ghost-btn" onClick={reset} disabled={saving}>
                Change request
              </button>
              <button type="button" className="go" onClick={save} disabled={saving || !count}>
                {saving ? 'Adding…' : `Add ${count} to my board`}
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  )
}
