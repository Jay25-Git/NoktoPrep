export type Profile = {
  id: string
  name: string
  color: string
  avatar_url?: string | null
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
