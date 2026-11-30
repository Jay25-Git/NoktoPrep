import type { CodingStats, DayCounts, Profile } from '@/lib/types'
import { addDays } from '@/lib/time'
import CountHeatmap from './CountHeatmap'

type Props = {
  stats: CodingStats | null
  loading: boolean
  error: string
  today: string
  me?: Profile
  onRefresh: () => void
  onLink: () => void
}

const LC = { easy: '#1cb8b8', medium: '#ffb800', hard: '#f63737' }
const CF_RANK: Record<string, string> = {
  newbie: '#808080', pupil: '#008000', specialist: '#03a89e', expert: '#3b5bdb', 'candidate master': '#aa00aa',
  master: '#ff8c00', 'international master': '#ff8c00', grandmaster: '#ff3333', 'international grandmaster': '#ff3333', 'legendary grandmaster': '#ff3333',
}
const CC_STAR = ['#666666', '#666666', '#1e7d22', '#3366cc', '#684273', '#ffbf00', '#ff7f00', '#d0011b']
const BETA_TIP = 'Beta: this site has no official API, so NoktoPrep reads your public profile. It may pause if the site changes.'
const Beta = () => <span className="beta" title={BETA_TIP}>Beta</span>
const safeHttps = (u: string) => (/^https:\/\//.test(u) ? u : undefined)

function merge(...all: (DayCounts | undefined)[]) {
  const out: DayCounts = {}
  for (const d of all) if (d) for (const [k, v] of Object.entries(d)) out[k] = (out[k] ?? 0) + v
  return out
}
function streakOf(days: DayCounts, today: string) {
  let n = 0
  let d = days[today] ? today : addDays(today, -1)
  while ((days[d] ?? 0) > 0 && n < 3660) {
    n++
    d = addDays(d, -1)
  }
  return n
}

function RatingChart({ history }: { history: { contest: string; rating: number; at: string }[] }) {
  if (history.length < 2) return <p className="note">Play two or more rated contests to see your rating graph.</p>
  const W = 600, H = 170, P = 8
  const rs = history.map((h) => h.rating)
  const lo = Math.min(...rs) - 50, hi = Math.max(...rs) + 50
  const x = (i: number) => P + (i / (history.length - 1)) * (W - 2 * P)
  const y = (r: number) => H - P - ((r - lo) / (hi - lo)) * (H - 2 * P)
  const pts = history.map((h, i) => `${x(i)},${y(h.rating)}`).join(' ')
  return (
    <div className="cf-chart">
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" role="img" aria-label={`Rating from ${rs[0]} to ${rs[rs.length - 1]} over ${history.length} contests`}>
        <polyline points={`${x(0)},${H - P} ${pts} ${x(history.length - 1)},${H - P}`} fill="var(--cf-fill)" stroke="none" />
        <polyline points={pts} fill="none" stroke="var(--wine)" strokeWidth="2.5" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
      </svg>
      <div className="cf-axis"><span>{history[0].at}</span><span>{hi - 50} max · {lo + 50} min</span><span>{history[history.length - 1].at}</span></div>
    </div>
  )
}

export default function Coding({ stats, loading, error, today, me, onRefresh, onLink }: Props) {
  const linked = {
    github: me?.github_username,
    leetcode: me?.leetcode_username,
    codeforces: me?.codeforces_handle,
    codechef: me?.codechef_handle,
  }
  const none = !linked.github && !linked.leetcode && !linked.codeforces && !linked.codechef
  const gh = stats?.github?.ok ? stats.github.data : null
  const lc = stats?.leetcode?.ok ? stats.leetcode.data : null
  const cf = stats?.codeforces?.ok ? stats.codeforces.data : null
  const cc = stats?.codechef?.ok ? stats.codechef.data : null
  const errors = [stats?.github, stats?.leetcode, stats?.codeforces, stats?.codechef].filter((r) => r && !r.ok).map((r) => (r as { error: string }).error)
  const all = merge(gh?.days, lc?.days, cf?.days, cc?.days)
  const codingStreak = streakOf(all, today)
  const activeYear = Object.entries(all).filter(([d, n]) => n > 0 && d >= addDays(today, -364)).length

  if (none)
    return (
      <div className="st-card co-empty">
        <h3>Link your coding profiles</h3>
        <p>Add your GitHub, LeetCode, Codeforces and CodeChef usernames and NoktoPrep pulls in your public stats: contribution graphs, problems solved, streaks and rating. No passwords needed.</p>
        <button className="go" onClick={onLink}>Add usernames</button>
      </div>
    )

  return (
    <div className="st co">
      <div className="co-bar">
        <div className="co-links">
          {(['github', 'leetcode', 'codeforces', 'codechef'] as const).map((p) => (
            <span key={p} className={`co-chip${linked[p] ? ' on' : ''}`}>
              {{ github: 'GitHub', leetcode: 'LeetCode', codeforces: 'Codeforces', codechef: 'CodeChef' }[p]}
              {(p === 'leetcode' || p === 'codechef') && <Beta />}
              {linked[p] ? <b>@{linked[p]}</b> : <em>not linked</em>}
            </span>
          ))}
          <button className="link" onClick={onLink}>Edit usernames</button>
        </div>
        <button className="co-refresh" onClick={onRefresh} disabled={loading}>{loading ? 'Loading…' : 'Refresh'}</button>
      </div>
      {error && <div className="error">{error}</div>}
      {errors.map((e) => <div className="error" key={e}>{e}</div>)}
      {loading && !stats && <p className="empty">Fetching your stats…</p>}

      {stats && (
        <>
          <div className="st-kpis">
            <div className="st-kpi hot"><b>{codingStreak}</b><span>day coding streak</span><small>any platform</small></div>
            <div className="st-kpi"><b>{activeYear}</b><span>active days</span><small>last 12 months</small></div>
            {gh && <div className="st-kpi"><b>{gh.total}</b><span>GitHub contributions</span><small>{gh.thisWeek} this week</small></div>}
            {lc && <div className="st-kpi"><b>{lc.solved.all}</b><span>LeetCode solved</span><small>{lc.solved.easy} E · {lc.solved.medium} M · {lc.solved.hard} H</small></div>}
            {cf && <div className="st-kpi"><b style={{ color: CF_RANK[cf.rank ?? ''] }}>{cf.rating ?? '–'}</b><span>Codeforces rating</span><small>{cf.rank ?? 'unrated'}</small></div>}
            {cc && <div className="st-kpi"><b style={{ color: CC_STAR[cc.stars ?? 0] }}>{cc.rating ?? '–'}</b><span>CodeChef rating</span><small>{cc.stars ? `${cc.stars}★` : 'unrated'}</small></div>}
          </div>

          <div className="st-card">
            <header><h3>All coding activity</h3><small>GitHub contributions + LeetCode, Codeforces and CodeChef submissions</small></header>
            <CountHeatmap days={all} today={today} unit="activity" />
          </div>

          {gh && (
            <div className="st-card">
              <header>
                <h3>GitHub <a className="co-handle" href={`https://github.com/${encodeURIComponent(gh.username)}`} target="_blank" rel="noopener noreferrer">@{gh.username}</a></h3>
                <small>{gh.total} contributions in the last year</small>
              </header>
              <div className="co-mini">
                <span><b>{gh.today}</b> today</span>
                <span><b>{gh.thisWeek}</b> this week</span>
                <span><b>{gh.streak}</b> day streak</span>
                <span><b>{gh.bestStreak}</b> best streak</span>
                {gh.publicRepos != null && <span><b>{gh.publicRepos}</b> repos</span>}
              </div>
              <CountHeatmap days={gh.days} today={today} unit="contribution" />
              {gh.repos.length > 0 && (
                <>
                  <h4 className="co-sub">Recently pushed</h4>
                  <ul className="co-repos">
                    {gh.repos.map((r) => (
                      <li key={r.name}>
                        <a href={safeHttps(r.url)} target="_blank" rel="noopener noreferrer">{r.name}</a>
                        <span>{r.description ?? ''}</span>
                        <small>{[r.language, r.stars ? `★ ${r.stars}` : '', new Date(r.pushedAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })].filter(Boolean).join(' · ')}</small>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          {lc && (
            <div className="st-card">
              <header>
                <h3>LeetCode <Beta /> <a className="co-handle" href={`https://leetcode.com/u/${encodeURIComponent(lc.username)}/`} target="_blank" rel="noopener noreferrer">@{lc.username}</a></h3>
                <small>{lc.ranking ? `Rank ${lc.ranking.toLocaleString('en-IN')}` : ''}</small>
              </header>
              <div className="lc">
                <div className="lc-ring">
                  {(() => {
                    const r = 70, c = 2 * Math.PI * r, tot = lc.totals.all || 1
                    let off = 0
                    const segs = (['easy', 'medium', 'hard'] as const).map((k) => {
                      const len = (lc.solved[k] / tot) * c
                      const s = <circle key={k} cx="90" cy="90" r={r} fill="none" stroke={LC[k]} strokeWidth="12" strokeDasharray={`${len} ${c - len}`} strokeDashoffset={-off} transform="rotate(-90 90 90)" />
                      off += len
                      return s
                    })
                    return (
                      <svg width="180" height="180" viewBox="0 0 180 180" role="img" aria-label={`${lc.solved.all} of ${lc.totals.all} solved`}>
                        <circle cx="90" cy="90" r={r} fill="none" stroke="var(--g0)" strokeWidth="12" />
                        {segs}
                        <text x="50%" y="46%" textAnchor="middle" dominantBaseline="central" className="st-donut-big">{lc.solved.all}</text>
                        <text x="50%" y="64%" textAnchor="middle" dominantBaseline="central" className="st-donut-small">of {lc.totals.all} solved</text>
                      </svg>
                    )
                  })()}
                </div>
                <ul className="lc-diff">
                  {(['easy', 'medium', 'hard'] as const).map((k) => (
                    <li key={k}>
                      <span style={{ color: LC[k] }}>{k[0].toUpperCase() + k.slice(1)}</span>
                      <b>{lc.solved[k]}<small>/{lc.totals[k]}</small></b>
                      <span className="lc-bar"><span style={{ width: `${lc.totals[k] ? (lc.solved[k] / lc.totals[k]) * 100 : 0}%`, background: LC[k] }} /></span>
                    </li>
                  ))}
                </ul>
                <div className="co-mini col">
                  <span><b>{lc.today}</b> submissions today</span>
                  <span><b>{lc.streak}</b> day streak</span>
                  <span><b>{lc.activeDays}</b> active days</span>
                </div>
              </div>
              <CountHeatmap days={lc.days} today={today} unit="submission" />
              {lc.recent.length > 0 && (
                <>
                  <h4 className="co-sub">Recently solved</h4>
                  <ul className="co-list">
                    {lc.recent.map((r) => (
                      <li key={r.slug + r.at}>
                        <a href={`https://leetcode.com/problems/${r.slug}/`} target="_blank" rel="noopener noreferrer">{r.title}</a>
                        <small>{r.at === today ? 'Today' : new Date(r.at + 'T00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</small>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}

          {cf && (
            <div className="st-card">
              <header>
                <h3>Codeforces <a className="co-handle" href={`https://codeforces.com/profile/${encodeURIComponent(cf.handle)}`} target="_blank" rel="noopener noreferrer">@{cf.handle}</a></h3>
                <small style={{ color: CF_RANK[cf.rank ?? ''] }}>{cf.rank ?? 'unrated'}</small>
              </header>
              <div className="co-mini">
                <span><b style={{ color: CF_RANK[cf.rank ?? ''] }}>{cf.rating ?? '–'}</b> rating</span>
                <span><b style={{ color: CF_RANK[cf.maxRank ?? ''] }}>{cf.maxRating ?? '–'}</b> max ({cf.maxRank ?? '–'})</span>
                <span><b>{cf.contests}</b> contests</span>
                <span><b>{cf.solved}</b> solved</span>
                <span><b>{cf.today}</b> AC today</span>
              </div>
              <RatingChart history={cf.history} />
              <CountHeatmap days={cf.days} today={today} unit="accepted submission" />
            </div>
          )}
          {cc && (
            <div className="st-card">
              <header>
                <h3>CodeChef <Beta /> <a className="co-handle" href={`https://www.codechef.com/users/${encodeURIComponent(cc.handle)}`} target="_blank" rel="noopener noreferrer">@{cc.handle}</a></h3>
                <small style={{ color: CC_STAR[cc.stars ?? 0], fontWeight: 700 }}>{cc.stars ? `${cc.stars}★` : 'unrated'}</small>
              </header>
              <div className="co-mini">
                <span><b style={{ color: CC_STAR[cc.stars ?? 0] }}>{cc.rating ?? '–'}</b> rating</span>
                <span><b>{cc.highest ?? '–'}</b> highest</span>
                <span><b>{cc.globalRank?.toLocaleString('en-IN') ?? '–'}</b> global rank</span>
                <span><b>{cc.countryRank?.toLocaleString('en-IN') ?? '–'}</b> country rank</span>
                <span><b>{cc.solved ?? '–'}</b> solved</span>
                <span><b>{cc.contests}</b> contests</span>
              </div>
              <RatingChart history={cc.history} />
              <CountHeatmap days={cc.days} today={today} unit="submission" />
            </div>
          )}
          {(lc || cc) && <p className="note">LeetCode and CodeChef are in beta: they don’t offer an official way to read stats, so these numbers can pause if those sites change. GitHub and Codeforces use official APIs.</p>}
          <p className="note">Updated {new Date(stats.fetchedAt).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}. Stats are cached for about 30 minutes.</p>
        </>
      )}
    </div>
  )
}
