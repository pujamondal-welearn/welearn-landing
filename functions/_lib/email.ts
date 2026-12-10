// SERVER ONLY. The email sent to people who are not a fit, through Resend.
import type { Email, Env, Mailer } from './types.ts'

// TODO_VERIFY: add the real addresses. While either is empty, live emails are NOT sent:
// the lead is marked "failed" and the retry job sends it once the links are filled in.
export const EMAIL_LINKS = {
  linkedin: '',
  website: '',
}

export const FROM = 'WeLearn <contact@welearn-creators.com>'
export const linksReady = (l = EMAIL_LINKS) => [l.linkedin, l.website].every((u) => u.startsWith('https://'))

/** Only a plain first name is echoed back. Anything else (such as a web address typed into the
 *  name box to spam a third party) becomes a generic greeting. */
export function safeFirstName(name: string): string {
  const first = name.trim().split(/\s+/)[0] ?? ''
  return /^[\p{L}\p{M}'’-]{1,40}$/u.test(first) ? first : 'there'
}

const escapeHtml = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

// TODO_VERIFY: the email wording is a draft, including the promise to get in touch
export function rejectionEmail(to: string, name: string, leadId: string, links = EMAIL_LINKS): Email {
  const hello = `Hi ${safeFirstName(name)},`
  const lines = [
    'Thank you for taking the time to tell us about your teaching.',
    'We are not able to work together just yet. We hope to be in touch when we open up to your market or niche.',
    'Until then, you are welcome to follow what we are doing.',
  ]
  const sign = ['Warm wishes,', 'The WeLearn team']
  return {
    to,
    subject: 'Thank you for telling us about your teaching',
    text: [hello, ...lines, `Our LinkedIn page: ${links.linkedin}\nOur website: ${links.website}`, sign.join('\n')].join('\n\n'),
    html: `<div style="font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#111111">${[hello, ...lines].map((l) => `<p>${escapeHtml(l)}</p>`).join('')}<p><a href="${escapeHtml(links.linkedin)}">Our LinkedIn page</a><br><a href="${escapeHtml(links.website)}">Our website</a></p><p>${sign.map(escapeHtml).join('<br>')}</p></div>`,
    idempotencyKey: `rejection-${leadId}`,
  }
}

export function resendMailer(env: Env): Mailer {
  return async (email) => {
    if (!env.RESEND_API_KEY || !linksReady()) { console.error('email not sent: Resend key or email links are not configured'); return 'failed' }
    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, 'content-type': 'application/json', 'idempotency-key': email.idempotencyKey },
        body: JSON.stringify({ from: FROM, to: [email.to], subject: email.subject, text: email.text, html: email.html }),
        signal: AbortSignal.timeout(10_000),
      })
      if (res.ok) return 'sent'
      const detail = await res.text()
      if (res.status === 429 && /quota/i.test(detail)) return 'quota'
      console.error('resend error', res.status)
      return 'failed'
    } catch (e) {
      console.error('resend unreachable', String(e))
      return 'failed'
    }
  }
}
