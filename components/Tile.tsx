import type { Item, Profile } from '@/lib/types'
import { COLORS, ap, clock, hm, toMin } from '@/lib/time'
import { repeatLabel } from '@/lib/schedule'
import Avatar from './Avatar'

type Props = {
  item: Item
  owner?: Profile
  done: boolean
  selected: boolean
  now?: boolean
  streak?: number
  onToggle: () => void
  onOpen: () => void
}

export default function Tile({ item, owner, done, selected, now, streak = 0, onToggle, onOpen }: Props) {
  const s = toMin(item.start_time)
  const e = toMin(item.end_time)
  const ticked = item.checklist.filter((x) => x.d).length
  const repeat = repeatLabel(item)
  return (
    <div
      className={`tile${done ? ' done' : ''}${now ? ' now' : ''}`}
      style={{ ['--c' as string]: COLORS[item.color] ?? COLORS[2] }}
      aria-current={selected}
    >
      <button className="ck" onClick={onToggle} aria-label={`Mark ${item.title} ${done ? 'not done' : 'done'}`}>
        <i className={done ? 'on' : ''} />
      </button>
      <button className="body" onClick={onOpen}>
        {now && !done && <span className="badge">Now</span>}
        <span className="tm">
          {s != null ? (
            <>
              {hm(s)}
              <small>{ap(s)}</small>
              {e != null && <small className="to"> – {clock(e)}</small>}
            </>
          ) : (
            <small>Anytime</small>
          )}
        </span>
        <span className="ti">{item.title}</span>
        <span className="meta">
          <Avatar profile={owner} />
          {owner?.name ?? 'Someone'}
          {repeat && ` · ${repeat}`}
          {item.checklist.length > 0 && ` · ${ticked}/${item.checklist.length}`}
        </span>
        {streak >= 2 && <span className="streak">{streak}-day streak</span>}
      </button>
    </div>
  )
}
