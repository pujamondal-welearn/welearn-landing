import type { Tracking } from '../../shared/lead'

const KEY = 'wl_tracking'
const UTM = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const
let memory: Tracking | null = null

/** Captured once per visit (first load wins), so refreshes and /privacy keep the original values. */
export function captureTracking(): Tracking {
  if (memory) return memory
  try {
    const saved = sessionStorage.getItem(KEY)
    if (saved) return (memory = JSON.parse(saved) as Tracking)
  } catch { /* storage unavailable */ }
  const q = new URLSearchParams(window.location.search)
  const t = { referrer: document.referrer.slice(0, 500), landing_url: window.location.href.slice(0, 1000) } as Tracking
  for (const k of UTM) t[k] = (q.get(k) ?? '').slice(0, 200)
  try { sessionStorage.setItem(KEY, JSON.stringify(t)) } catch { /* storage unavailable */ }
  return (memory = t)
}
