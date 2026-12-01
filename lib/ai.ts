import 'server-only'

/**
 * Minimal Anthropic Messages API client. We force the model to answer through a "tool" with a JSON schema,
 * so the reply is structured data, and then validate every field ourselves before anything reaches the app.
 */
const API = 'https://api.anthropic.com/v1/messages'
export const aiModel = () => process.env.AI_MODEL || 'claude-haiku-5-5'
export const aiReady = () => !!process.env.ANTHROPIC_API_KEY

export class AiError extends Error {}

export async function askForJson<T>(opts: {
  system: string
  user: string
  toolName: string
  toolDescription: string
  schema: Record<string, unknown>
  maxTokens?: number
}): Promise<T> {
  const key = process.env.ANTHROPIC_API_KEY
  if (!key) throw new AiError('AI isn’t set up on the server yet.')
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), 25_000)
  try {
    const res = await fetch(API, {
      method: 'POST',
      signal: ctrl.signal,
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: aiModel(),
        max_tokens: opts.maxTokens ?? 1500,
        system: opts.system,
        messages: [{ role: 'user', content: opts.user }],
        tools: [{ name: opts.toolName, description: opts.toolDescription, input_schema: opts.schema }],
        tool_choice: { type: 'tool', name: opts.toolName },
      }),
    })
    if (!res.ok) {
      // Don't leak provider details to the browser; log the status for us.
      console.error('AI request failed', res.status, (await res.text()).slice(0, 300))
      throw new AiError(res.status === 429 || res.status === 529 ? 'The AI is busy right now. Try again in a minute.' : 'The AI couldn’t answer. Try again.')
    }
    const data = (await res.json()) as { content?: { type: string; name?: string; input?: unknown }[] }
    const block = data.content?.find((c) => c.type === 'tool_use' && c.name === opts.toolName)
    if (!block?.input || typeof block.input !== 'object') throw new AiError('The AI gave an empty answer. Try rephrasing.')
    return block.input as T
  } catch (e) {
    if (e instanceof AiError) throw e
    if ((e as Error).name === 'AbortError') throw new AiError('The AI took too long. Try a shorter request.')
    throw new AiError('Couldn’t reach the AI. Check your connection and try again.')
  } finally {
    clearTimeout(timer)
  }
}

// ---------- validation helpers ----------
export const str = (v: unknown, max: number) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '')
export const hhmm = (v: unknown) => {
  if (typeof v !== 'string') return null
  const m = /^(\d{1,2}):(\d{2})$/.exec(v.trim())
  if (!m) return null
  const h = +m[1]
  const min = +m[2]
  return h < 24 && min < 60 ? `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}` : null
}
export const isoDate = (v: unknown, min?: string, max?: string) => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return null
  const d = new Date(v + 'T00:00:00Z')
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) return null
  if (min && v < min) return null
  if (max && v > max) return null
  return v
}
export const addDaysIso = (iso: string, n: number) => {
  const d = new Date(iso + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
/** 0 = Monday … 6 = Sunday, matching items.repeat_days */
export const weekdayOf = (iso: string) => (new Date(iso + 'T00:00:00Z').getUTCDay() + 6) % 7

/** Rejects cross-site POSTs (a second line of defence on top of SameSite cookies). */
export function sameOrigin(req: Request) {
  const origin = req.headers.get('origin')
  if (!origin) return true
  try {
    return new URL(origin).host === (req.headers.get('x-forwarded-host') ?? req.headers.get('host'))
  } catch {
    return false
  }
}
