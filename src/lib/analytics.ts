// Google Analytics 4, plus empty slots for the LinkedIn Insight Tag and Meta Pixel.
// NOTHING here loads, sets a cookie or sends a request unless the visitor selects Accept.
// Never pass names, emails, handles or any other answer to these tools.
import { getConfig } from './api'
import { readConsent } from './consent'

export type EventName =
  | 'form_start' | `form_step_${number}` | 'form_submit' | 'qualified' | 'not_qualified' | 'calendly_click'
export interface EventParams { ae_page: string; utm_content: string }

type Queue = ((...args: unknown[]) => void) & { queue?: unknown[]; callMethod?: (...a: unknown[]) => void; push?: unknown; loaded?: boolean; version?: string }
declare global {
  interface Window {
    dataLayer?: unknown[]
    _linkedin_data_partner_ids?: string[]
    lintrk?: ((a: unknown, b: unknown) => void) & { q?: unknown[] }
    fbq?: Queue
    _fbq?: Queue
  }
}

let started = false
let gaId = ''
let ready = false
let waiting: [EventName, EventParams][] = []

const addScript = (src: string) => {
  const s = document.createElement('script')
  s.async = true
  s.src = src
  document.head.appendChild(s)
}

function gtag(..._args: unknown[]) {
  // Google's script expects the arguments object itself, not an array
  // eslint-disable-next-line prefer-rest-params
  window.dataLayer!.push(arguments)
}

function loadGa4(id: string) {
  gaId = id
  window.dataLayer = window.dataLayer || []
  gtag('js', new Date())
  gtag('config', id, { allow_google_signals: false, allow_ad_personalization_signals: false })
  addScript(`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`)
}

function loadLinkedIn(id: string) {
  window._linkedin_data_partner_ids = [id]
  const q = ((a: unknown, b: unknown) => { q.q!.push([a, b]) }) as NonNullable<Window['lintrk']>
  q.q = []
  window.lintrk = window.lintrk || q
  addScript('https://snap.licdn.com/li.lms-analytics/insight.min.js')
}

function loadMeta(id: string) {
  const fbq: Queue = (...args) => { if (fbq.callMethod) fbq.callMethod(...args); else fbq.queue!.push(args) }
  Object.assign(fbq, { queue: [], push: fbq, loaded: true, version: '2.0' })
  window.fbq = window._fbq = fbq
  fbq('set', 'autoConfig', false, id) // stops the pixel reading buttons and form fields by itself
  fbq('init', id)
  fbq('track', 'PageView')
  addScript('https://connect.facebook.net/en_US/fbevents.js')
}

/** Safe to call at any time: does nothing without consent, and only ever starts once. */
export function startAnalytics() {
  if (started || readConsent() !== 'accepted') return
  started = true
  getConfig().then((c) => {
    if (readConsent() !== 'accepted') return
    if (/^G-[A-Z0-9]+$/.test(c.ga4_id)) loadGa4(c.ga4_id)
    if (/^\d+$/.test(c.linkedin_partner_id)) loadLinkedIn(c.linkedin_partner_id)
    if (/^\d+$/.test(c.meta_pixel_id)) loadMeta(c.meta_pixel_id)
    ready = true
    if (gaId) waiting.forEach(([n, p]) => gtag('event', n, p))
    waiting = []
  }).catch(() => { started = false })
}

export function track(name: EventName, params: EventParams) {
  if (readConsent() !== 'accepted') return // events before consent are dropped, not saved for later
  if (!ready) { waiting.push([name, params]); startAnalytics() }
  else if (gaId) gtag('event', name, params)
}

/** Used when someone withdraws consent: stop GA4 and remove the cookies these tools set here. */
export function clearAnalyticsCookies() {
  waiting = []
  if (gaId) (window as unknown as Record<string, boolean>)[`ga-disable-${gaId}`] = true
  const parts = window.location.hostname.split('.')
  const domains = ['', ...parts.slice(0, -1).map((_, i) => `; domain=.${parts.slice(i).join('.')}`)]
  for (const name of document.cookie.split(';').map((c) => c.split('=')[0].trim()).filter((n) => /^(_ga|_gid|_gat|_gcl|_fbp|_fbc|li_|ln_or|AnalyticsSyncHistory)/.test(n))) {
    for (const d of domains) document.cookie = `${name}=; max-age=0; path=/${d}`
  }
}
