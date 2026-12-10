const KEY = 'wl_consent'
export type Consent = 'accepted' | 'declined' | null
let memory: Consent = null // used when storage is unavailable, such as some private windows

export function readConsent(): Consent {
  try {
    const v = localStorage.getItem(KEY)
    if (v === 'accepted' || v === 'declined') return v
  } catch { /* private mode */ }
  return memory
}

export function saveConsent(v: Exclude<Consent, null>) {
  memory = v
  try { localStorage.setItem(KEY, v) } catch { /* private mode */ }
}
