'use client'

import { useMemo, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { avatarPath, squareImage } from '@/lib/avatar'
import type { Profile } from '@/lib/types'
import Avatar from './Avatar'
import CalendarSettings, { GOOGLE_ICS } from './CalendarSettings'
import NotificationSettings from './NotificationSettings'
import DangerZone from './DangerZone'

export const PERSON_COLORS = ['#7a1430', '#c2416b', '#b08d57', '#8e5a7a', '#4f6577', '#c76b4e']
const MAX_INPUT_BYTES = 15 * 1024 * 1024
const RULES = {
  github: { re: /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/, label: 'GitHub' },
  leetcode: { re: /^[A-Za-z0-9_-]{1,40}$/, label: 'LeetCode' },
  codeforces: { re: /^[A-Za-z0-9_.-]{3,24}$/, label: 'Codeforces' },
  codechef: { re: /^[A-Za-z0-9_]{3,30}$/, label: 'CodeChef' },
}
/** Accepts a username or a pasted profile link and returns just the username. */
function cleanHandle(v: string) {
  const t = v.trim().replace(/\/+$/, '')
  const m = /(?:github\.com|leetcode\.com\/(?:u\/)?|codeforces\.com\/profile|codechef\.com\/users)\/([^/?#\s]+)/i.exec(t)
  return (m ? m[1] : t).replace(/^@/, '')
}

type Props = {
  profile: Profile
  email?: string
  onSave: (patch: Partial<Omit<Profile, 'id' | 'created_at'>>) => void
  onClose: () => void
}

export default function ProfileSettings({ profile, email, onSave, onClose }: Props) {
  const supabase = useMemo(() => createClient(), [])
  const [name, setName] = useState(profile.name)
  const [color, setColor] = useState(profile.color)
  const [photo, setPhoto] = useState<string | null>(profile.avatar_url ?? null)
  const [gh, setGh] = useState(profile.github_username ?? '')
  const [lc, setLc] = useState(profile.leetcode_username ?? '')
  const [cf, setCf] = useState(profile.codeforces_handle ?? '')
  const [cc, setCc] = useState(profile.codechef_handle ?? '')
  const [evening, setEvening] = useState(!!profile.evening_checkin)
  const [eveningTime, setEveningTime] = useState((profile.evening_time ?? '21:00').slice(0, 5))
  const [icsUrl, setIcsUrl] = useState(profile.google_ics_url ?? '')
  const [busy, setBusy] = useState<'' | 'upload' | 'remove'>('')
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  const preview: Profile = { ...profile, name: name || profile.name, color, avatar_url: photo }

  const removeFile = async (url: string | null | undefined) => {
    const path = avatarPath(url)
    if (path) await supabase.storage.from('avatars').remove([path])
  }

  const upload = async (file: File) => {
    setError('')
    if (!file.type.startsWith('image/')) return setError('Pick an image file (JPG, PNG or WebP).')
    if (file.size > MAX_INPUT_BYTES) return setError('That photo is over 15 MB. Pick a smaller one.')
    setBusy('upload')
    try {
      const blob = await squareImage(file)
      const ext = blob.type === 'image/webp' ? 'webp' : 'jpg'
      const path = `${profile.id}/${crypto.randomUUID()}.${ext}`
      const { error: upErr } = await supabase.storage.from('avatars').upload(path, blob, {
        contentType: blob.type,
        cacheControl: '31536000',
      })
      if (upErr) throw upErr
      const url = supabase.storage.from('avatars').getPublicUrl(path).data.publicUrl
      const { error: dbErr } = await supabase.from('profiles').update({ avatar_url: url }).eq('id', profile.id)
      if (dbErr) {
        await supabase.storage.from('avatars').remove([path])
        throw dbErr
      }
      await removeFile(photo)
      setPhoto(url)
      onSave({ avatar_url: url })
    } catch (e) {
      const msg = e instanceof Error ? e.message : String((e as { message?: string })?.message ?? e)
      setError(
        /bucket|not found|avatar_url|row-level/i.test(msg)
          ? `Couldn’t upload: ${msg}. Run supabase/migrations/006_profile_photos.sql in the Supabase SQL Editor.`
          : `Couldn’t upload: ${msg}`,
      )
    } finally {
      setBusy('')
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const removePhoto = async () => {
    setError('')
    setBusy('remove')
    const { error: dbErr } = await supabase.from('profiles').update({ avatar_url: null }).eq('id', profile.id)
    if (dbErr) {
      setError(`Couldn’t remove: ${dbErr.message}`)
    } else {
      await removeFile(photo)
      setPhoto(null)
      onSave({ avatar_url: null })
    }
    setBusy('')
  }

  return (
    <div className="modal" role="dialog" aria-modal="true" aria-labelledby="ps-title" onClick={onClose}>
      <form
        className="sheet"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault()
          const n = name.trim()
          if (!n) return setError('Your name can’t be empty.')
          const handles = { github: cleanHandle(gh), leetcode: cleanHandle(lc), codeforces: cleanHandle(cf), codechef: cleanHandle(cc) }
          for (const [k, v] of Object.entries(handles) as [keyof typeof RULES, string][]) {
            if (v && !RULES[k].re.test(v)) return setError(`That ${RULES[k].label} username doesn’t look right. Use just the username, e.g. “Jay25-Git”.`)
          }
          if (icsUrl && !GOOGLE_ICS.test(icsUrl)) return setError('The Google Calendar link should be the “secret address in iCal format” ending in /basic.ics.')
          onSave({
            evening_checkin: evening,
            evening_time: eveningTime,
            google_ics_url: icsUrl || null,
            name: n.slice(0, 30),
            color,
            github_username: handles.github || null,
            leetcode_username: handles.leetcode || null,
            codeforces_handle: handles.codeforces || null,
            codechef_handle: handles.codechef || null,
          })
          onClose()
        }}
      >
        <h2 id="ps-title">Your profile<span className="dot" aria-hidden /></h2>

        <div className="photo-row">
          <button
            type="button"
            className="photo-pick"
            onClick={() => fileRef.current?.click()}
            disabled={!!busy}
            aria-label={photo ? 'Change profile photo' : 'Add profile photo'}
          >
            <Avatar profile={preview} size={96} />
            <span className="photo-edit">{busy === 'upload' ? '…' : 'Edit'}</span>
          </button>
          <div className="photo-actions">
            <b>{preview.name}</b>
            {email && <span className="photo-mail">{email}</span>}
            <div className="photo-btns">
              <button type="button" onClick={() => fileRef.current?.click()} disabled={!!busy}>
                {busy === 'upload' ? 'Uploading…' : photo ? 'Change photo' : 'Upload photo'}
              </button>
              {photo && (
                <button type="button" className="ghost" onClick={removePhoto} disabled={!!busy}>
                  {busy === 'remove' ? 'Removing…' : 'Remove'}
                </button>
              )}
            </div>
            <span className="note">Square crop, any image up to 15 MB.</span>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp,image/heic,image/heif"
            hidden
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) upload(f)
            }}
          />
        </div>

        <label className="fl" htmlFor="ps-name">Name</label>
        <input id="ps-name" className="fi" value={name} maxLength={30} onChange={(e) => setName(e.target.value)} />
        <div className="fl">Your colour</div>
        <div className="sw">
          {PERSON_COLORS.map((c) => (
            <button type="button" key={c} style={{ ['--c' as string]: c }} aria-pressed={color === c} aria-label={`Colour ${c}`} onClick={() => setColor(c)} />
          ))}
        </div>
        <p className="note">Used for your progress ring and charts, and behind your initial when there’s no photo.</p>

        <div className="fl">Coding profiles</div>
        <p className="note" style={{ marginTop: 0 }}>Public stats only. Paste a username or your profile link.</p>
        <div className="handles">
          <label htmlFor="ps-gh">GitHub</label>
          <input id="ps-gh" className="fi" placeholder="e.g. Jay25-Git" value={gh} maxLength={120} autoComplete="off" spellCheck={false} onChange={(e) => setGh(e.target.value)} />
          <label htmlFor="ps-lc">LeetCode <span className="beta">Beta</span></label>
          <input id="ps-lc" className="fi" placeholder="your LeetCode username" value={lc} maxLength={120} autoComplete="off" spellCheck={false} onChange={(e) => setLc(e.target.value)} />
          <label htmlFor="ps-cf">Codeforces</label>
          <input id="ps-cf" className="fi" placeholder="your Codeforces handle" value={cf} maxLength={120} autoComplete="off" spellCheck={false} onChange={(e) => setCf(e.target.value)} />
          <label htmlFor="ps-cc">CodeChef <span className="beta">Beta</span></label>
          <input id="ps-cc" className="fi" placeholder="your CodeChef username" value={cc} maxLength={120} autoComplete="off" spellCheck={false} onChange={(e) => setCc(e.target.value)} />
        </div>

        <div className="fl">Notifications</div>
        <NotificationSettings userId={profile.id} evening={evening} eveningTime={eveningTime} onEvening={setEvening} onEveningTime={setEveningTime} />

        <div className="fl">Google Calendar</div>
        <CalendarSettings userId={profile.id} token={profile.calendar_token} icsUrl={icsUrl} onIcsUrl={setIcsUrl} onToken={(t) => onSave({ calendar_token: t })} />

        <div className="fl">Account</div>
        <DangerZone />

        {error && <div className="error" role="alert" style={{ marginTop: 12 }}>{error}</div>}
        <div className="sheetfoot">
          <button type="button" onClick={onClose}>Close</button>
          <button className="go" disabled={!!busy}>Save</button>
        </div>
      </form>
    </div>
  )
}
