// Server-only: fetches public coding stats. Usernames come from the signed-in user's own profile
// (validated by DB constraints and again here) and are URL-encoded, so no arbitrary URLs are fetched.
import 'server-only'
import type { CodeChefStats, CodeforcesStats, DayCounts, GitHubStats, LeetCodeStats, PlatformResult } from './types'

const CACHE_SECONDS = 1800 // 30 minutes per username
const TIMEOUT_MS = 9000
const UA = 'NoktoPrep (personal dashboard)'

export const USERNAME_RULES = {
  github: /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/,
  leetcode: /^[A-Za-z0-9_-]{1,40}$/,
  codeforces: /^[A-Za-z0-9_.-]{3,24}$/,
  codechef: /^[A-Za-z0-9_]{3,30}$/,
}

/** Shift a UTC timestamp (seconds) into the viewer's local date. tzOffset = Date#getTimezoneOffset() minutes. */
const localDay = (sec: number, tzOffset: number) => new Date((sec - tzOffset * 60) * 1000).toISOString().slice(0, 10)
const addDays = (day: string, n: number) => {
  const d = new Date(day + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function streaks(days: DayCounts, today: string) {
  let current = 0
  let d = days[today] ? today : addDays(today, -1)
  while (days[d] && current < 3660) {
    current++
    d = addDays(d, -1)
  }
  let best = 0
  let run = 0
  for (const day of Object.keys(days).sort()) {
    if (days[day] > 0 && run > 0 && days[addDays(day, -1)] > 0) run++
    else run = days[day] > 0 ? 1 : 0
    best = Math.max(best, run)
  }
  return { current, best: Math.max(best, current) }
}

const sumSince = (days: DayCounts, since: string) =>
  Object.entries(days).reduce((a, [d, n]) => (d >= since ? a + n : a), 0)

async function getJson(url: string, init: RequestInit = {}) {
  const res = await fetch(url, {
    ...init,
    headers: { 'User-Agent': UA, Accept: 'application/json', ...(init.headers ?? {}) },
    signal: AbortSignal.timeout(TIMEOUT_MS),
    next: { revalidate: CACHE_SECONDS },
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

const fail = (platform: string, e: unknown): PlatformResult<never> => {
  const msg = e instanceof Error ? e.message : String(e)
  if (/not found|404|null user/i.test(msg)) return { ok: false, error: `No ${platform} account with that username.` }
  if (/403|429|rate/i.test(msg)) return { ok: false, error: `${platform} is limiting requests right now. Try again in a bit.` }
  const beta = platform === 'LeetCode' || platform === 'CodeChef' ? ' (beta integration)' : ''
  return { ok: false, error: `Couldn’t reach ${platform} right now${beta}.` }
}

// ---------------- GitHub ----------------
export async function fetchGitHub(username: string, today: string): Promise<PlatformResult<GitHubStats>> {
  if (!USERNAME_RULES.github.test(username)) return { ok: false, error: 'That doesn’t look like a GitHub username.' }
  const u = encodeURIComponent(username)
  try {
    const token = process.env.GITHUB_TOKEN
    const days: DayCounts = {}
    if (token) {
      // Accurate and includes private contributions you've chosen to show on your profile.
      const q = `query($login:String!){user(login:$login){contributionsCollection{contributionCalendar{weeks{contributionDays{date contributionCount}}}}}}`
      const res = await fetch('https://api.github.com/graphql', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', 'User-Agent': UA },
        body: JSON.stringify({ query: q, variables: { login: username } }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
        next: { revalidate: CACHE_SECONDS },
      })
      const j = await res.json()
      const weeks = j?.data?.user?.contributionsCollection?.contributionCalendar?.weeks
      if (!weeks) throw new Error('not found')
      for (const w of weeks) for (const d of w.contributionDays) days[d.date] = d.contributionCount
    } else {
      // No token needed: read the public contribution graph shown on github.com/<user>.
      const res = await fetch(`https://github.com/users/${u}/contributions`, {
        headers: { 'User-Agent': UA, Accept: 'text/html' },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        next: { revalidate: CACHE_SECONDS },
      })
      if (res.status === 404) throw new Error('not found')
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const html = await res.text()
      const idToDate: Record<string, string> = {}
      for (const m of html.matchAll(/<td\b[^>]*\bdata-date="(\d{4}-\d{2}-\d{2})"[^>]*>/g)) {
        const id = /\bid="([^"]+)"/.exec(m[0])?.[1]
        const level = Number(/\bdata-level="(\d)"/.exec(m[0])?.[1] ?? 0)
        days[m[1]] = level > 0 ? 1 : 0 // fallback if tooltips are missing
        if (id) idToDate[id] = m[1]
      }
      for (const m of html.matchAll(/<tool-tip\b[^>]*\bfor="([^"]+)"[^>]*>([^<]*)<\/tool-tip>/g)) {
        const date = idToDate[m[1]]
        if (!date) continue
        const n = /^(\d+)\s+contribution/i.exec(m[2].trim())
        days[date] = n ? Number(n[1]) : 0
      }
      if (!Object.keys(days).length) throw new Error('not found')
    }

    let publicRepos: number | undefined
    let followers: number | undefined
    let repos: GitHubStats['repos'] = []
    try {
      const auth: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
      const [user, list] = await Promise.all([
        getJson(`https://api.github.com/users/${u}`, { headers: auth }),
        getJson(`https://api.github.com/users/${u}/repos?sort=pushed&per_page=6&type=owner`, { headers: auth }),
      ])
      publicRepos = user.public_repos
      followers = user.followers
      repos = (Array.isArray(list) ? list : []).filter((r) => !r.fork).slice(0, 5).map((r) => ({
        name: String(r.name),
        url: String(r.html_url),
        description: r.description ? String(r.description).slice(0, 140) : null,
        language: r.language ? String(r.language) : null,
        stars: Number(r.stargazers_count) || 0,
        pushedAt: String(r.pushed_at),
      }))
    } catch {
      // The REST API allows 60 requests/hour without a token; the graph still works without it.
    }

    const s = streaks(days, today)
    return {
      ok: true,
      data: {
        username,
        total: sumSince(days, addDays(today, -364)),
        today: days[today] ?? 0,
        thisWeek: sumSince(days, addDays(today, -6)),
        streak: s.current,
        bestStreak: s.best,
        days,
        publicRepos,
        followers,
        repos,
      },
    }
  } catch (e) {
    return fail('GitHub', e)
  }
}

// ---------------- LeetCode ----------------
const LC_QUERY = `query noktoprep($username: String!) {
  allQuestionsCount { difficulty count }
  matchedUser(username: $username) {
    username
    profile { ranking }
    submitStatsGlobal { acSubmissionNum { difficulty count } }
    userCalendar { streak totalActiveDays submissionCalendar }
  }
  recentAcSubmissionList(username: $username, limit: 6) { title titleSlug timestamp }
}`

export async function fetchLeetCode(username: string, today: string, tzOffset: number): Promise<PlatformResult<LeetCodeStats>> {
  if (!USERNAME_RULES.leetcode.test(username)) return { ok: false, error: 'That doesn’t look like a LeetCode username.' }
  try {
    const j = await getJson('https://leetcode.com/graphql', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Referer: `https://leetcode.com/u/${encodeURIComponent(username)}/` },
      body: JSON.stringify({ query: LC_QUERY, variables: { username } }),
    })
    const m = j?.data?.matchedUser
    if (!m) throw new Error('not found')
    const pick = (arr: { difficulty: string; count: number }[] | undefined, d: string) =>
      Number(arr?.find((x) => x.difficulty === d)?.count ?? 0)
    const ac = m.submitStatsGlobal?.acSubmissionNum
    const all = j.data.allQuestionsCount
    const days: DayCounts = {}
    try {
      const cal = JSON.parse(m.userCalendar?.submissionCalendar || '{}') as Record<string, number>
      // LeetCode buckets by UTC day; keep that date as-is.
      for (const [ts, n] of Object.entries(cal)) days[new Date(Number(ts) * 1000).toISOString().slice(0, 10)] = Number(n)
    } catch {}
    const recent = (j.data.recentAcSubmissionList ?? []).map((r: { title: string; titleSlug: string; timestamp: string }) => ({
      title: String(r.title),
      slug: String(r.titleSlug).replace(/[^a-z0-9-]/gi, ''),
      at: localDay(Number(r.timestamp), tzOffset),
    }))
    const s = streaks(days, today)
    return {
      ok: true,
      data: {
        username: String(m.username),
        ranking: m.profile?.ranking ?? null,
        solved: { all: pick(ac, 'All'), easy: pick(ac, 'Easy'), medium: pick(ac, 'Medium'), hard: pick(ac, 'Hard') },
        totals: { all: pick(all, 'All'), easy: pick(all, 'Easy'), medium: pick(all, 'Medium'), hard: pick(all, 'Hard') },
        streak: Math.max(Number(m.userCalendar?.streak ?? 0), s.current),
        activeDays: Number(m.userCalendar?.totalActiveDays ?? Object.keys(days).length),
        today: days[today] ?? 0,
        days,
        recent,
      },
    }
  } catch (e) {
    return fail('LeetCode', e)
  }
}

// ---------------- Codeforces ----------------
export async function fetchCodeforces(handle: string, today: string, tzOffset: number): Promise<PlatformResult<CodeforcesStats>> {
  if (!USERNAME_RULES.codeforces.test(handle)) return { ok: false, error: 'That doesn’t look like a Codeforces handle.' }
  const h = encodeURIComponent(handle)
  try {
    const info = await getJson(`https://codeforces.com/api/user.info?handles=${h}`).catch((e) => {
      throw /400/.test(String(e)) ? new Error('not found') : e
    })
    const u = info?.result?.[0]
    if (!u) throw new Error('not found')
    const [rating, status] = await Promise.all([
      getJson(`https://codeforces.com/api/user.rating?handle=${h}`).catch(() => ({ result: [] })),
      getJson(`https://codeforces.com/api/user.status?handle=${h}&from=1&count=3000`).catch(() => ({ result: [] })),
    ])
    const solvedSet = new Set<string>()
    const days: DayCounts = {}
    for (const s of status.result ?? []) {
      if (s.verdict !== 'OK') continue
      solvedSet.add(`${s.problem?.contestId}-${s.problem?.index}`)
      const d = localDay(Number(s.creationTimeSeconds), tzOffset)
      days[d] = (days[d] ?? 0) + 1
    }
    const history = (rating.result ?? []).map((r: { contestName: string; newRating: number; ratingUpdateTimeSeconds: number }) => ({
      contest: String(r.contestName),
      rating: Number(r.newRating),
      at: localDay(Number(r.ratingUpdateTimeSeconds), tzOffset),
    }))
    return {
      ok: true,
      data: {
        handle: String(u.handle),
        rating: u.rating ?? null,
        maxRating: u.maxRating ?? null,
        rank: u.rank ?? null,
        maxRank: u.maxRank ?? null,
        contests: history.length,
        solved: solvedSet.size,
        today: days[today] ?? 0,
        days,
        history: history.slice(-30),
      },
    }
  } catch (e) {
    return fail('Codeforces', e)
  }
}

// ---------------- CodeChef ----------------
// No official public API, so this reads the public profile page. Every field is optional:
// if CodeChef changes its page, missing numbers show as "–" instead of breaking the app.
const num = (v: string | undefined | null) => {
  if (v == null) return null
  const n = Number(String(v).replace(/[^0-9]/g, ''))
  return Number.isFinite(n) && String(v).match(/\d/) ? n : null
}
/** Finds `var name = [ ... ];` in the page and parses the JSON array. */
function jsArray(html: string, name: string): unknown[] {
  const m = new RegExp(`(?:var|let|const)\\s+${name}\\s*=\\s*(\\[[\\s\\S]*?\\])\\s*;`).exec(html)
  if (!m) return []
  try {
    const v = JSON.parse(m[1])
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
const pad2 = (n: number | string) => String(n).padStart(2, '0')

export async function fetchCodeChef(handle: string, today: string): Promise<PlatformResult<CodeChefStats>> {
  if (!USERNAME_RULES.codechef.test(handle)) return { ok: false, error: 'That doesn’t look like a CodeChef username.' }
  try {
    const res = await fetch(`https://www.codechef.com/users/${encodeURIComponent(handle)}`, {
      headers: { 'User-Agent': UA, Accept: 'text/html' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: CACHE_SECONDS },
      redirect: 'follow',
    })
    if (res.status === 404) throw new Error('not found')
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    // A missing user redirects to the home page instead of a profile.
    if (!/\/users\//i.test(res.url || `/users/`)) throw new Error('not found')
    const html = await res.text()
    if (!/rating-number|user-details|userDailySubmissionsStats/i.test(html)) throw new Error('not found')

    const rating = num(/class="rating-number"[^>]*>\s*([0-9]+)/i.exec(html)?.[1])
    const stars = num(/class="rating"[^>]*>\s*([1-7])\s*(?:★|&#9733;|&\#x2605;)/i.exec(html)?.[1] ?? /([1-7])\s*(?:★|&#9733;)/.exec(html)?.[1])
    const highest = num(/Highest Rating\s*([0-9]+)/i.exec(html)?.[1])
    const ranks = [...html.matchAll(/class="rating-ranks"[\s\S]*?<\/div>/gi)].map((m) => m[0])
    const rankBlock = ranks[0] ?? ''
    const rankNums = [...rankBlock.matchAll(/<strong>\s*([0-9,]+)\s*<\/strong>/gi)].map((m) => num(m[1]))
    const solved = num(/Total Problems Solved:?\s*([0-9,]+)/i.exec(html)?.[1] ?? /Problems Solved[^0-9]{0,40}([0-9,]+)/i.exec(html)?.[1])

    const days: DayCounts = {}
    for (const d of jsArray(html, 'userDailySubmissionsStats') as { date?: string; value?: number }[]) {
      const parts = String(d?.date ?? '').split('-')
      if (parts.length !== 3) continue
      const key = `${parts[0]}-${pad2(parts[1])}-${pad2(parts[2])}`
      if (/^\d{4}-\d{2}-\d{2}$/.test(key)) days[key] = (days[key] ?? 0) + (Number(d.value) || 0)
    }
    const history = (jsArray(html, 'all_rating') as Record<string, string>[])
      .map((r) => ({
        contest: String(r.name ?? r.code ?? 'Contest').slice(0, 80),
        rating: Number(r.rating),
        at: r.getyear ? `${r.getyear}-${pad2(r.getmonth)}-${pad2(r.getday)}` : String(r.end_date ?? '').slice(0, 10),
      }))
      .filter((r) => Number.isFinite(r.rating) && r.rating > 0)

    if (rating == null && !history.length && !Object.keys(days).length) throw new Error('not found')
    return {
      ok: true,
      data: {
        handle,
        rating: rating ?? history.at(-1)?.rating ?? null,
        stars,
        highest: highest ?? (history.length ? Math.max(...history.map((h) => h.rating)) : null),
        globalRank: rankNums[0] ?? null,
        countryRank: rankNums[1] ?? null,
        solved,
        contests: history.length,
        today: days[today] ?? 0,
        days,
        history: history.slice(-30),
      },
    }
  } catch (e) {
    return fail('CodeChef', e)
  }
}
