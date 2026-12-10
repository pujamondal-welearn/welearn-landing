// LOCAL MODE ONLY. Resend keys are never read here, so no email is ever sent.
// Leads go to a local file, unless GOOGLE_SERVICE_ACCOUNT_FILE and SHEET_ID are set in .env.
import { appendFileSync, existsSync, mkdirSync, readFileSync, realpathSync } from 'node:fs'
import { homedir } from 'node:os'
import { isAbsolute, relative, resolve } from 'node:path'
import { parseEnv } from 'node:util'
import { rejectionEmail } from '../functions/_lib/email.ts'
import { googleSheet } from '../functions/_lib/sheets.ts'
import type { Deps, EmailStatus, Env, Mailer } from '../functions/_lib/types.ts'
import { mockSheet } from './mockSheet.ts'

export function mockEnv(root: string) {
  const files = ['.env.example', '.env'].map((f) => `${root}/${f}`).filter(existsSync) // .env wins
  const all: Record<string, string | undefined> = Object.assign({}, ...files.map((f) => parseEnv(readFileSync(f, 'utf8'))), process.env)
  const env: Env = {
    CALENDLY_BRINA_URL: all.CALENDLY_BRINA_URL, CALENDLY_ZAINAB_URL: all.CALENDLY_ZAINAB_URL,
    TURNSTILE_SITE_KEY: all.TURNSTILE_SITE_KEY, TURNSTILE_SECRET: all.TURNSTILE_SECRET, GA4_ID: all.GA4_ID,
    LINKEDIN_PARTNER_ID: all.LINKEDIN_PARTNER_ID, META_PIXEL_ID: all.META_PIXEL_ID,
  }
  const outcome = (['sent', 'failed', 'quota'] as const).find((s) => s === all.MOCK_EMAIL) ?? 'sent'
  const google = all.GOOGLE_SERVICE_ACCOUNT_FILE ? { keyFile: all.GOOGLE_SERVICE_ACCOUNT_FILE.replace(/^~(?=\/)/, homedir()), sheetId: all.SHEET_ID ?? '' } : null
  return { env, outcome, google, dir: all.MOCK_DIR || `${root}/.mock` }
}

/** The real sheet, using a key file that must live outside the project. Never falls back silently. */
export function localGoogleSheet(root: string, { keyFile, sheetId }: { keyFile: string; sheetId: string }) {
  if (!sheetId) throw new Error('SHEET_ID is not set in .env')
  if (!isAbsolute(keyFile) || !existsSync(keyFile)) throw new Error(`No key file found at ${keyFile}`)
  const inside = relative(realpathSync(root), realpathSync(resolve(keyFile)))
  if (!inside.startsWith('..')) throw new Error('Move the key file outside the project folder')
  return googleSheet({ GOOGLE_SERVICE_ACCOUNT_JSON: readFileSync(keyFile, 'utf8'), SHEET_ID: sheetId })
}

/** Nothing is sent: each email is added to outbox.jsonl, one per line. */
export const mockMailer = (dir: string, outcome: EmailStatus): Mailer => async (email) => {
  mkdirSync(dir, { recursive: true })
  const preview = email.text.includes('Our LinkedIn page: \n') ? rejectionEmail(email.to, 'there', 'x', { linkedin: 'https://example.com/linkedin-placeholder', website: 'https://example.com/website-placeholder' }) : null
  appendFileSync(`${dir}/outbox.jsonl`, `${JSON.stringify({ to: email.to, subject: email.subject, outcome, key: email.idempotencyKey, text: email.text, sample_with_links: preview?.text })}\n`)
  return outcome
}

export function mockDeps(root: string): Deps {
  const { env, outcome, google, dir } = mockEnv(root)
  return {
    env, mock: true, allowRepeats: true,
    sheet: google ? localGoogleSheet(root, google) : mockSheet(`${root}/mock/sheet.json`, `${dir}/leads.json`),
    // With the real sheet, never record an email as sent when nothing was sent
    mailer: mockMailer(dir, google ? 'failed' : outcome),
    waitUntil: (p) => { void p },
    now: Date.now,
  }
}
