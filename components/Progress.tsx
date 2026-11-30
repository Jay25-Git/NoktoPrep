import type { Profile } from '@/lib/types'
import Avatar from './Avatar'

export type PersonProgress = { profile: Profile; done: number; total: number }

/** One bar per person: how much of today's plan is ticked off. */
export default function Progress({ rows }: { rows: PersonProgress[] }) {
  if (!rows.some((r) => r.total)) return null
  return (
    <div className="progress">
      {rows.map(({ profile, done, total }) => {
        const pct = total ? Math.round((done / total) * 100) : 0
        return (
          <div className="prow" key={profile.id}>
            <span className="pname">
              <Avatar profile={profile} />
              {profile.name}
            </span>
            <span className="pbar" aria-hidden>
              <span style={{ width: `${pct}%`, background: profile.color }} />
            </span>
            <span className="pnum">
              {total ? `${done} of ${total}` : 'Nothing planned'}
              {total > 0 && done === total && ' · all done'}
            </span>
          </div>
        )
      })}
    </div>
  )
}
