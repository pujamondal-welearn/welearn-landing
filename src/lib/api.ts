import type { FormOptions, LeadPayload, SubmitResponse } from '../../shared/lead'

export class ApiError extends Error {
  status: number
  constructor(status: number) { super(`request failed (${status})`); this.status = status }
}

async function request<T>(path: string, body?: unknown, keepalive = false): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'content-type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
    keepalive,
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new ApiError(res.status)
  return res.json() as Promise<T>
}

export const getOptions = () => request<FormOptions>('/options')
export const getConfig = () => request<{ turnstile_site_key: string; ga4_id: string; linkedin_partner_id: string; meta_pixel_id: string }>('/config')
// keepalive lets these finish even if the visitor leaves straight away
export const savePartial = (p: LeadPayload) => request('/lead/partial', p, true)
export const logCalendlyClick = (lead_id: string, email: string) => request('/lead/calendly-click', { lead_id, email }, true)
export async function submitLead(p: LeadPayload): Promise<SubmitResponse> {
  const r = await request<SubmitResponse>('/lead/submit', p)
  if (r.result !== 'not_qualified' && !(r.result === 'qualified' && r.calendly_url.startsWith('https://'))) throw new Error('bad response')
  // The next application from this tab gets a new id. This visit keeps its id for the call button.
  try { sessionStorage.removeItem(ID_KEY) } catch { /* storage unavailable */ }
  return r
}

const ID_KEY = 'wl_lead_id'
let currentId = ''
/** One id per application, so a partial save and the final submit always update the same row. */
export function leadId(): string {
  if (currentId) return currentId
  try { currentId = sessionStorage.getItem(ID_KEY) ?? '' } catch { /* storage unavailable */ }
  if (!currentId) {
    currentId = crypto.randomUUID()
    try { sessionStorage.setItem(ID_KEY, currentId) } catch { /* storage unavailable */ }
  }
  return currentId
}
