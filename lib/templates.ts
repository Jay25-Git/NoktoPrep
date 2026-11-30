import type { Item } from './types'

type T = Pick<Item, 'title' | 'start_time' | 'end_time' | 'repeat_days' | 'color' | 'remind_minutes'> & { checklist?: Item['checklist'] }
const WEEKDAYS = [0, 1, 2, 3, 4]
const ALL = [0, 1, 2, 3, 4, 5, 6]

export const TEMPLATES: Record<'student' | 'developer' | 'blank', { label: string; blurb: string; items: T[] }> = {
  student: {
    label: 'Student',
    blurb: 'College days, study blocks, revision and sleep.',
    items: [
      { title: 'Wake up & get ready', start_time: '06:30', end_time: '07:15', repeat_days: ALL, color: 4, remind_minutes: 0 },
      { title: 'College', start_time: '09:00', end_time: '16:00', repeat_days: WEEKDAYS, color: 2, remind_minutes: 30 },
      { title: 'Study block', start_time: '18:00', end_time: '20:00', repeat_days: ALL, color: 0, remind_minutes: 10 },
      { title: 'Solve 1 DSA problem', start_time: '20:30', end_time: '21:15', repeat_days: ALL, color: 1, remind_minutes: 10 },
      { title: 'Revise today’s notes', start_time: '21:30', end_time: '22:00', repeat_days: WEEKDAYS, color: 3, remind_minutes: 5 },
      { title: 'Phone down, sleep', start_time: '23:00', end_time: '23:15', repeat_days: ALL, color: 5, remind_minutes: 10 },
    ],
  },
  developer: {
    label: 'Developer',
    blurb: 'DSA practice, deep work, open source and the gym.',
    items: [
      { title: 'Solve 1 LeetCode', start_time: '07:00', end_time: '08:00', repeat_days: ALL, color: 1, remind_minutes: 10 },
      { title: 'Deep work', start_time: '10:00', end_time: '13:00', repeat_days: WEEKDAYS, color: 0, remind_minutes: 5, checklist: [{ t: 'Pick today’s one main task', d: false }] },
      { title: 'Open source', start_time: '15:00', end_time: '17:00', repeat_days: WEEKDAYS, color: 3, remind_minutes: 10, checklist: [{ t: 'Check PR reviews', d: false }, { t: 'Push one commit', d: false }] },
      { title: 'Gym', start_time: '18:30', end_time: '19:30', repeat_days: [0, 1, 2, 3, 4, 5], color: 4, remind_minutes: 15 },
      { title: 'Read', start_time: '22:00', end_time: '22:30', repeat_days: ALL, color: 2, remind_minutes: 0 },
    ],
  },
  blank: { label: 'Start blank', blurb: 'An empty board. Add your own tiles.', items: [] },
}
