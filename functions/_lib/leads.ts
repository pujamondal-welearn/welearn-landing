// SERVER ONLY. Everything that reads or writes the Leads tab.
import type { Cell, Sheet } from './types.ts'

export const HEADERS = [
  'timestamp', 'lead_id', 'status', 'ae_page', 'name', 'instagram_handle', 'email', 'niche', 'niche_other_text',
  'followers_30k', 'other_social', 'income_goal', 'home_country', 'top_audiences', 'sells_course', 'extra_info',
  'start_in_60_days', 'niche_ok', 'followers_ok', 'country_ok', 'qualified', 'reason_not_qualified', 'utm_source',
  'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'referrer', 'landing_url', 'email_status',
  'calendly_clicked', 'notes',
] as const
export type Header = (typeof HEADERS)[number]
export type LeadRecord = Partial<Record<Header, Cell>>

export function column(h: Header): string {
  let n = HEADERS.indexOf(h) + 1
  let s = ''
  while (n > 0) { s = String.fromCharCode(65 + ((n - 1) % 26)) + s; n = Math.floor((n - 1) / 26) }
  return s
}
const LAST = column('notes')

/** The leading apostrophe makes Sheets store text exactly as typed, so nothing a visitor writes
 *  (including values starting with = + - or @) can ever run as a formula. Sheets hides it. */
export const guard = (v: Cell | undefined): Cell =>
  typeof v === 'boolean' ? v : v ? `'${v}` : ''

const toRow = (r: LeadRecord) => HEADERS.map((h) => guard(r[h]))
const fromRow = (row: string[]) => Object.fromEntries(HEADERS.map((h, i) => [h, row[i] ?? ''])) as Record<Header, string>

export interface IndexRow { row: number; timestamp: string; lead_id: string; status: string; email: string }

let headerOk = false
export const resetHeaderCheck = () => { headerOk = false }

/** Reads only the first seven columns, which keeps CPU use low as the tab grows. */
export async function readIndex(sheet: Sheet): Promise<IndexRow[]> {
  const ranges = [`Leads!A2:${column('email')}`]
  if (!headerOk) ranges.push(`Leads!A1:${LAST}1`)
  const [rows, header] = await sheet.get(ranges)
  if (!headerOk) {
    const found = header?.[0] ?? []
    if (HEADERS.some((h, i) => found[i]?.trim() !== h)) throw new Error('Leads tab headers do not match the expected 32 columns, in order')
    headerOk = true
  }
  const emailAt = HEADERS.indexOf('email')
  return rows.map((r, i) => ({ row: i + 2, timestamp: r[0] ?? '', lead_id: r[1] ?? '', status: r[2] ?? '', email: (r[emailAt] ?? '').toLowerCase() }))
}

export const findByLeadId = (index: IndexRow[], id: string) => index.findLast((r) => r.lead_id === id)

const DAY = 24 * 60 * 60 * 1000
export const findRecent = (index: IndexRow[], email: string, status: 'partial' | 'submitted', now: number) =>
  index.findLast((r) => r.email === email && r.status === status && now - Date.parse(r.timestamp) < DAY)

export async function readRow(sheet: Sheet, row: number) {
  const [rows] = await sheet.get([`Leads!A${row}:${LAST}${row}`])
  return fromRow(rows[0] ?? [])
}

export const writeRow = (sheet: Sheet, row: number, record: LeadRecord) => sheet.update(`Leads!A${row}:${LAST}${row}`, toRow(record))
export const appendRow = (sheet: Sheet, record: LeadRecord) => sheet.append(`Leads!A1:${LAST}1`, toRow(record))
export const writeCell = (sheet: Sheet, row: number, h: Header, value: Cell) => sheet.update(`Leads!${column(h)}${row}:${column(h)}${row}`, [guard(value)])

export function addNote(existing: string, note: string): string {
  const all = existing ? `${existing} | ${note}` : note
  return all.length > 2000 ? `...${all.slice(-1990)}` : all
}
