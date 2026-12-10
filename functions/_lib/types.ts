// SERVER ONLY.
export interface Env {
  GOOGLE_SERVICE_ACCOUNT_JSON?: string
  SHEET_ID?: string
  RESEND_API_KEY?: string
  CALENDLY_BRINA_URL?: string
  CALENDLY_ZAINAB_URL?: string
  TURNSTILE_SECRET?: string
  TURNSTILE_SITE_KEY?: string
  GA4_ID?: string
  /** Optional slots, empty by default */
  LINKEDIN_PARTNER_ID?: string
  META_PIXEL_ID?: string
}

export type Cell = string | boolean

/** The only three things the app does with a spreadsheet. Real: sheets.ts. Local: dev/mockSheet.ts. */
export interface Sheet {
  get(ranges: string[]): Promise<string[][][]>
  append(range: string, row: Cell[]): Promise<void>
  update(range: string, row: Cell[]): Promise<void>
}

export interface Email { to: string; subject: string; text: string; html: string; idempotencyKey: string }
export type EmailStatus = 'sent' | 'failed' | 'quota'
export type Mailer = (email: Email) => Promise<EmailStatus>

export interface Deps {
  env: Env
  sheet: Sheet
  mailer: Mailer
  /** True only in local mock mode. Production never sets it. */
  mock: boolean
  /** Local preview only: every submission is judged and saved on its own. Production never sets it. */
  allowRepeats?: boolean
  waitUntil: (p: Promise<unknown>) => void
  now: () => number
}
