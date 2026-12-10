// SERVER ONLY. Strict parsing of anything a browser sends. Unknown or wrongly typed data is rejected.
import { EMPTY_ANSWERS, type Answers, type LeadPayload, type Tracking } from '../../shared/lead.ts'

export class BadRequest extends Error {}

const TRACKING_LIMITS: Record<keyof Tracking, number> = {
  utm_source: 200, utm_medium: 200, utm_campaign: 200, utm_content: 200, utm_term: 200, referrer: 500, landing_url: 1000,
}
// eslint-disable-next-line no-control-regex
const CONTROL = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

function str(v: unknown, max: number): string {
  if (typeof v !== 'string' || v.length > max) throw new BadRequest('bad text')
  return v.replace(CONTROL, '')
}

function onlyKeys(o: Record<string, unknown>, allowed: string[]) {
  if (Object.keys(o).some((k) => !allowed.includes(k))) throw new BadRequest('unknown field')
}

export function parsePayload(body: unknown, allowedAnswers: (keyof Answers)[]): LeadPayload & { answers: Answers } {
  if (!isObject(body)) throw new BadRequest('not an object')
  onlyKeys(body, ['lead_id', 'ae_page', 'answers', 'tracking', 'turnstile_token'])
  const { lead_id, ae_page, answers, tracking, turnstile_token } = body
  if (typeof lead_id !== 'string' || !UUID.test(lead_id)) throw new BadRequest('lead_id')
  if (ae_page !== 'brina' && ae_page !== 'zainab') throw new BadRequest('ae_page')
  if (!isObject(answers) || !isObject(tracking)) throw new BadRequest('shape')
  onlyKeys(answers, allowedAnswers)
  onlyKeys(tracking, Object.keys(TRACKING_LIMITS))

  const clean: Answers = { ...EMPTY_ANSWERS, top_audiences: [] }
  for (const [key, value] of Object.entries(answers)) {
    if (key === 'top_audiences') {
      if (!Array.isArray(value) || value.length > 10) throw new BadRequest('top_audiences')
      clean.top_audiences = value.map((v) => str(v, 100))
    } else {
      ;(clean as unknown as Record<string, string>)[key] = str(value, key === 'extra_info' ? 500 : 300)
    }
  }
  const t = {} as Tracking
  for (const [key, max] of Object.entries(TRACKING_LIMITS) as [keyof Tracking, number][]) t[key] = str(tracking[key] ?? '', max)

  return {
    lead_id: lead_id.toLowerCase(), ae_page, answers: clean, tracking: t,
    turnstile_token: turnstile_token === undefined ? undefined : str(turnstile_token, 4096),
  }
}
