'use client'

import { useState } from 'react'

export default function DangerZone() {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')

  const del = async () => {
    setBusy(true)
    setMsg('')
    const r = await fetch('/api/account/delete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: text }) })
    const j = await r.json().catch(() => ({}))
    if (r.ok) {
      window.location.href = '/login?error=' + encodeURIComponent('Your account and all its data were deleted.')
      return
    }
    setMsg(j.error || 'Couldn’t delete the account.')
    setBusy(false)
  }

  return (
    <div className="setblock">
      <p className="setlabel">Your data</p>
      <p className="note" style={{ margin: 0 }}>Download everything NoktoPrep stores about you (tiles, ticks, goals, settings) as a JSON file.</p>
      <div className="photo-btns">
        <a className="dl-btn" href="/api/account/export" download>Download my data</a>
      </div>
      <p className="setlabel danger">Delete account</p>
      {!open ? (
        <div className="photo-btns">
          <button type="button" className="ghost danger-btn" onClick={() => setOpen(true)}>Delete my account…</button>
        </div>
      ) : (
        <>
          <p className="note" style={{ margin: 0 }}>This permanently deletes your account, tiles, goals, stats links and photo. It can’t be undone. Type <b>DELETE</b> to confirm.</p>
          <div className="copyrow">
            <input className="fi" value={text} onChange={(e) => setText(e.target.value)} aria-label="Type DELETE to confirm" autoComplete="off" />
            <button type="button" className="danger-solid" disabled={text !== 'DELETE' || busy} onClick={del}>{busy ? 'Deleting…' : 'Delete forever'}</button>
          </div>
          <button type="button" className="link" onClick={() => { setOpen(false); setText('') }}>Cancel</button>
        </>
      )}
      {msg && <p className="note" style={{ color: 'var(--danger)' }}>{msg}</p>}
    </div>
  )
}
