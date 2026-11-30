'use client'

import { useMemo, useRef, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { avatarPath, squareImage } from '@/lib/avatar'
import type { Profile } from '@/lib/types'
import Avatar from './Avatar'

export const PERSON_COLORS = ['#7a1430', '#c2416b', '#b08d57', '#8e5a7a', '#4f6577', '#c76b4e']
const MAX_INPUT_BYTES = 15 * 1024 * 1024

type Props = {
  profile: Profile
  email?: string
  onSave: (patch: Partial<Pick<Profile, 'name' | 'color' | 'avatar_url'>>) => void
  onClose: () => void
}

export default function ProfileSettings({ profile, email, onSave, onClose }: Props) {
  const supabase = useMemo(() => createClient(), [])
  const [name, setName] = useState(profile.name)
  const [color, setColor] = useState(profile.color)
  const [photo, setPhoto] = useState<string | null>(profile.avatar_url ?? null)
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
          onSave({ name: n.slice(0, 30), color })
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
        {error && <div className="error" role="alert" style={{ marginTop: 12 }}>{error}</div>}
        <div className="sheetfoot">
          <button type="button" onClick={onClose}>Close</button>
          <button className="go" disabled={!!busy}>Save</button>
        </div>
      </form>
    </div>
  )
}
