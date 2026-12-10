// A tiny scheduled Worker: Pages Functions cannot run on a timer, so this retries unsent emails.
import { resendMailer } from '../../functions/_lib/email.ts'
import { retryEmails } from '../../functions/_lib/emailQueue.ts'
import { googleSheet } from '../../functions/_lib/sheets.ts'
import type { Env } from '../../functions/_lib/types.ts'

export default {
  async scheduled(_event: unknown, env: Env, ctx: { waitUntil: (p: Promise<unknown>) => void }) {
    ctx.waitUntil(retryEmails(googleSheet(env), resendMailer(env), Date.now()).then((r) => console.log(JSON.stringify({ action: 'email_retry', ...r }))))
  },
}
