export type Profile = {
  id: string
  name: string
  color: string
  avatar_url?: string | null
  github_username?: string | null
  leetcode_username?: string | null
  codeforces_handle?: string | null
  codechef_handle?: string | null
  tz?: string
  evening_checkin?: boolean
  evening_time?: string
  calendar_token?: string
  google_ics_url?: string | null
  onboarded?: boolean
  created_at: string
}

export type ChecklistEntry = { t: string; d: boolean }

export type Item = {
  id: string
  owner: string
  title: string
  start_time: string | null
  end_time: string | null
  repeat_daily: boolean
  /** Weekdays it repeats on, 0 = Mon ... 6 = Sun */
  repeat_days: number[]
  day: string | null
  color: number
  note: string
  checklist: ChecklistEntry[]
  /** minutes before start to notify; 0 = at start; null = off */
  remind_minutes?: number | null
  created_at: string
}

export type Completion = {
  item_id: string
  day: string
  done_by: string | null
}

export type GoalTask = { t: string; d: boolean; due?: string | null }

export type Goal = {
  id: string
  owner: string
  title: string
  target: number
  progress: number
  unit: string
  deadline: string | null
  color: number
  note: string
  /** 'count' = number target (+/-), 'tasks' = a checklist of steps */
  kind: 'count' | 'tasks'
  tasks: GoalTask[]
  created_at: string
}

export type Board = {
  profiles: Profile[]
  items: Item[]
  completions: Completion[]
  goals: Goal[]
}

/** Daily activity counts keyed by YYYY-MM-DD */
export type DayCounts = Record<string, number>

export type GitHubStats = {
  username: string
  total: number
  today: number
  thisWeek: number
  streak: number
  bestStreak: number
  days: DayCounts
  publicRepos?: number
  followers?: number
  repos: { name: string; url: string; description: string | null; language: string | null; stars: number; pushedAt: string }[]
}

export type LeetCodeStats = {
  username: string
  ranking: number | null
  solved: { all: number; easy: number; medium: number; hard: number }
  totals: { all: number; easy: number; medium: number; hard: number }
  streak: number
  activeDays: number
  today: number
  days: DayCounts
  recent: { title: string; slug: string; at: string }[]
}

export type CodeforcesStats = {
  handle: string
  rating: number | null
  maxRating: number | null
  rank: string | null
  maxRank: string | null
  contests: number
  solved: number
  today: number
  days: DayCounts
  history: { contest: string; rating: number; at: string }[]
}

export type CodeChefStats = {
  handle: string
  rating: number | null
  stars: number | null
  highest: number | null
  globalRank: number | null
  countryRank: number | null
  solved: number | null
  contests: number
  today: number
  days: DayCounts
  history: { contest: string; rating: number; at: string }[]
}

export type PlatformResult<T> = { ok: true; data: T } | { ok: false; error: string } | null

export type CodingStats = {
  github: PlatformResult<GitHubStats>
  leetcode: PlatformResult<LeetCodeStats>
  codeforces: PlatformResult<CodeforcesStats>
  codechef: PlatformResult<CodeChefStats>
  fetchedAt: string
}

export type CalendarEvent = {
  id: string
  title: string
  day: string
  start: string | null
  end: string | null
  allDay: boolean
}
