import type { Goal } from './types'

export const isTaskGoal = (g: Goal) => g.kind === 'tasks'

/** Progress for either kind of goal. */
export function goalStats(g: Goal) {
  if (isTaskGoal(g)) {
    const tasks = g.tasks ?? []
    const done = tasks.filter((t) => t.d).length
    const total = tasks.length
    return { done, total, pct: total ? Math.round((done / total) * 100) : 0, complete: total > 0 && done === total }
  }
  const pct = Math.min(100, Math.round((g.progress / g.target) * 100))
  return { done: g.progress, total: g.target, pct, complete: g.progress >= g.target }
}

/** First unticked task, soonest due first, else in list order. */
export function nextTask(g: Goal) {
  const open = (g.tasks ?? []).map((t, i) => ({ ...t, i })).filter((t) => !t.d)
  return open.sort((a, b) => (a.due ?? '9999').localeCompare(b.due ?? '9999') || a.i - b.i)[0]
}

export const daysBetween = (a: string, b: string) =>
  Math.round((new Date(b + 'T00:00').getTime() - new Date(a + 'T00:00').getTime()) / 864e5)

export function dueLabel(due: string, today: string) {
  const n = daysBetween(today, due)
  if (n > 1) return { text: `${n} days left`, late: false }
  if (n === 1) return { text: 'Due tomorrow', late: false }
  if (n === 0) return { text: 'Due today', late: false }
  return { text: `${-n} day${n === -1 ? '' : 's'} overdue`, late: true }
}
