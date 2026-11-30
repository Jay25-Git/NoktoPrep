// wine, rose, gold, mauve, slate, terracotta
export const COLORS = ['#8c1c3a', '#c2416b', '#b08d57', '#8e5a7a', '#4f6577', '#c76b4e']
export const PARTS = ['Morning', 'Afternoon', 'Evening', 'Night', 'Anytime'] as const

export const pad = (n: number) => String(n).padStart(2, '0')
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

export function addDays(day: string, n: number) {
  const d = new Date(day + 'T00:00')
  d.setDate(d.getDate() + n)
  return iso(d)
}

/** "HH:MM" or "HH:MM:SS" -> minutes after midnight */
export function toMin(t: string | null | undefined) {
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  return h * 60 + (m || 0)
}

export const hm = (m: number) => {
  const h = Math.floor(m / 60) % 24
  const mm = m % 60
  return `${h % 12 || 12}${mm ? ':' + pad(mm) : ''}`
}
export const ap = (m: number) => (Math.floor(m / 60) % 24 < 12 ? 'am' : 'pm')
export const clock = (m: number) => hm(m) + ap(m)
export const timeInput = (t: string | null) => (t ? t.slice(0, 5) : '')

export function dayLabel(day: string, today: string) {
  if (day === today) return 'Today'
  if (day === addDays(today, 1)) return 'Tomorrow'
  return new Date(day + 'T00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })
}

export function partOf(start: string | null) {
  const t = toMin(start)
  if (t == null) return 4
  return t < 720 ? 0 : t < 1020 ? 1 : t < 1260 ? 2 : 3
}
