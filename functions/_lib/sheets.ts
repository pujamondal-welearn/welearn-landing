// SERVER ONLY. Google Sheets through a service account, using only Web APIs (no Node libraries).
import type { Cell, Env, Sheet } from './types.ts'

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const b64url = (data: ArrayBuffer | string) => {
  const bytes = typeof data === 'string' ? new TextEncoder().encode(data) : new Uint8Array(data)
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

let token: { value: string; expires: number; account: string } | null = null

async function accessToken(account: { client_email: string; private_key: string }): Promise<string> {
  const now = Math.floor(Date.now() / 1000)
  if (token && token.account === account.client_email && token.expires > now + 60) return token.value
  const der = Uint8Array.from(atob(account.private_key.replace(/-----[^-]+-----|\s/g, '')), (c) => c.charCodeAt(0))
  const key = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign'])
  const claim = { iss: account.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets', aud: TOKEN_URL, iat: now, exp: now + 3600 }
  const unsigned = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify(claim))}`
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(unsigned))
  const res = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${unsigned}.${b64url(signature)}` }).toString(),
  })
  if (!res.ok) throw new Error(`Google sign in failed (${res.status})`)
  const json = (await res.json()) as { access_token: string; expires_in: number }
  token = { value: json.access_token, expires: now + json.expires_in, account: account.client_email }
  return token.value
}

export function googleSheet(env: Env, wait = (ms: number) => new Promise((r) => setTimeout(r, ms))): Sheet {
  if (!env.GOOGLE_SERVICE_ACCOUNT_JSON || !env.SHEET_ID) throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON or SHEET_ID is not set')
  const account = JSON.parse(env.GOOGLE_SERVICE_ACCOUNT_JSON) as { client_email: string; private_key: string }
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(env.SHEET_ID)}/values`

  // Appends are retried only on 429 (nothing was written). Retrying a 5xx could create a second row.
  async function call(url: string, init: RequestInit, retryServerErrors: boolean): Promise<unknown> {
    for (let attempt = 0; ; attempt++) {
      const res = await fetch(url, { ...init, headers: { authorization: `Bearer ${await accessToken(account)}`, 'content-type': 'application/json' } })
      if (res.ok) return res.json()
      if (attempt < 2 && (res.status === 429 || (retryServerErrors && res.status >= 500))) { await wait(500 * 2 ** attempt); continue }
      throw new Error(`Google Sheets request failed (${res.status})`)
    }
  }

  // The app may only ever write to the Leads tab. Rules and UTM log are never touched.
  const writable = (range: string) => {
    if (!range.startsWith('Leads!')) throw new Error(`Refusing to write outside the Leads tab: ${range}`)
    return encodeURIComponent(range)
  }
  const body = (row: Cell[]) => JSON.stringify({ values: [row] })

  return {
    async get(ranges) {
      const q = ranges.map((r) => `ranges=${encodeURIComponent(r)}`).join('&')
      const json = (await call(`${base}:batchGet?${q}`, {}, true)) as { valueRanges: { values?: string[][] }[] }
      return json.valueRanges.map((v) => v.values ?? [])
    },
    async append(range, row) {
      await call(`${base}/${writable(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`, { method: 'POST', body: body(row) }, false)
    },
    async update(range, row) {
      await call(`${base}/${writable(range)}?valueInputOption=USER_ENTERED`, { method: 'PUT', body: body(row) }, true)
    },
  }
}
