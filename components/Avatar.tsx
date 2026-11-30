import type { Profile } from '@/lib/types'

/** Profile photo if there is one, otherwise the first letter on the person's colour. */
export default function Avatar({ profile, size }: { profile?: Profile; size?: number }) {
  const name = profile?.name ?? '?'
  const style: React.CSSProperties = { background: profile?.color ?? '#888' }
  if (size) {
    style.width = size
    style.height = size
    style.fontSize = Math.round(size * 0.42)
  }
  if (profile?.avatar_url) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img className="av photo" src={profile.avatar_url} alt="" style={style} aria-hidden />
    )
  }
  return (
    <span className="av" style={style} aria-hidden>
      {name.charAt(0).toUpperCase()}
    </span>
  )
}
