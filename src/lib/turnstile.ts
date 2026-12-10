// Cloudflare Turnstile, invisible mode. The script loads only once the form is open.
interface TurnstileApi {
  render(el: HTMLElement, options: Record<string, unknown>): string
  execute(id: string): void
  remove(id: string): void
}
declare global { interface Window { turnstile?: TurnstileApi } }

let loading: Promise<TurnstileApi> | null = null

export function loadTurnstile(): Promise<TurnstileApi> {
  return (loading ??= new Promise<TurnstileApi>((resolve, reject) => {
    const s = document.createElement('script')
    s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'
    s.async = true
    s.onload = () => (window.turnstile ? resolve(window.turnstile) : reject(new Error('turnstile')))
    s.onerror = () => reject(new Error('turnstile'))
    document.head.appendChild(s)
  }).catch((e) => { loading = null; throw e }))
}

/** A fresh single use token. `holder` must sit inside the dialog so any challenge is visible. */
export async function turnstileToken(siteKey: string, holder: HTMLElement): Promise<string> {
  const api = await loadTurnstile()
  let id = ''
  let timer = 0
  try {
    return await new Promise<string>((resolve, reject) => {
      timer = window.setTimeout(() => reject(new Error('turnstile timeout')), 30_000)
      id = api.render(holder, {
        sitekey: siteKey, execution: 'execute', appearance: 'interaction-only',
        callback: resolve, 'error-callback': () => reject(new Error('turnstile')),
      })
      api.execute(id)
    })
  } finally {
    window.clearTimeout(timer)
    if (id) api.remove(id)
  }
}
