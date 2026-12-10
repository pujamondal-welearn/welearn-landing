// SERVER ONLY. Sends rejection emails and retries the ones that did not go out.
// Queue = submitted, not qualified rows whose email_status is failed, quota, or still blank.
import { rejectionEmail } from './email.ts'
import { HEADERS, addNote, column, findByLeadId, readIndex, readRow, writeCell, type Header } from './leads.ts'
import type { EmailStatus, Mailer, Sheet } from './types.ts'

export const MAX_FAILURES = 5
const FAIL_NOTE = 'email attempt failed'

/** Sends one email, then records the outcome on the row (found again by lead_id). */
export async function sendAndRecord(sheet: Sheet, mailer: Mailer, leadId: string, to: string, name: string, now: number): Promise<EmailStatus> {
  const status = await mailer(rejectionEmail(to, name, leadId))
  const found = findByLeadId(await readIndex(sheet), leadId)
  if (!found) return status
  await writeCell(sheet, found.row, 'email_status', status)
  if (status === 'failed') {
    const row = await readRow(sheet, found.row)
    await writeCell(sheet, found.row, 'notes', addNote(row.notes, `${new Date(now).toISOString()} ${FAIL_NOTE}`))
  }
  return status
}

const MAX_AGE = 7 * 24 * 60 * 60 * 1000
const SETTLE = 10 * 60 * 1000 // a blank status younger than this may still be sending

/** Run by the scheduled Worker. The batch is small to stay within free plan request limits. */
export async function retryEmails(sheet: Sheet, mailer: Mailer, now: number, batch = 10, pause = () => new Promise((r) => setTimeout(r, 600))) {
  const index = await readIndex(sheet)
  const [flags] = await sheet.get([`Leads!${column('qualified')}2:${column('notes')}`])
  const offset = HEADERS.indexOf('qualified')
  const at = (h: Header) => HEADERS.indexOf(h) - offset
  const queue = index.filter((r, i) => {
    const cells = flags[i] ?? []
    const qualified = (cells[0] ?? '').toUpperCase()
    const status = cells[at('email_status')] ?? ''
    const failures = (cells[at('notes')] ?? '').split(FAIL_NOTE).length - 1
    const age = now - Date.parse(r.timestamp)
    if (r.status !== 'submitted' || qualified !== 'FALSE' || age > MAX_AGE || failures >= MAX_FAILURES) return false
    return status === 'failed' || status === 'quota' || (status === '' && age > SETTLE)
  }).slice(0, batch)

  const done: Record<EmailStatus, number> = { sent: 0, failed: 0, quota: 0 }
  for (const item of queue) {
    const row = await readRow(sheet, item.row)
    const status = await sendAndRecord(sheet, mailer, item.lead_id, row.email, row.name, now)
    done[status]++
    if (status === 'quota') break // the daily allowance is used up: try again on a later run
    await pause()
  }
  return done
}
