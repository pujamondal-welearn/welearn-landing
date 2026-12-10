// SERVER ONLY. Connects the handlers to Vercel. All /api/* requests arrive here (see vercel.json).
// This file is bundled into api/index.js by "npm run build:api": edit this file, never that one.
import { ipAddress, waitUntil } from '@vercel/functions'
import { resendMailer } from '../functions/_lib/email.ts'
import { retryEmails } from '../functions/_lib/emailQueue.ts'
import { clickHandler, configHandler, optionsHandler, partialHandler, submitHandler } from '../functions/_lib/handlers.ts'
import { googleSheet } from '../functions/_lib/sheets.ts'
import type { Deps, Env, Sheet } from '../functions/_lib/types.ts'

type Handler = (request: Request, deps: Deps) => Promise<Response>

const ROUTES: Record<string, Handler> = {
  'GET options': optionsHandler,
  'GET config': async (_request, deps) => configHandler(deps.env),
  'POST lead/partial': partialHandler,
  'POST lead/submit': submitHandler,
  'POST lead/calendly-click': clickHandler,
  'GET cron/email-retry': emailRetry,
}

const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })

/** Run by the Vercel cron in vercel.json. Vercel sends CRON_SECRET; anyone else is refused. */
async function emailRetry(request: Request, deps: Deps) {
  const secret = process.env.CRON_SECRET
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) return reply(401, { error: 'unauthorised' })
  const done = await retryEmails(deps.sheet, deps.mailer, deps.now())
  console.log(JSON.stringify({ action: 'email_retry', ...done }))
  return reply(200, done)
}

function makeDeps(env: Env): Deps {
  let sheet: Sheet | undefined
  // Built on first use so a settings mistake is reported by the handler, not as a crash
  const real = () => (sheet ??= googleSheet(env))
  return {
    env,
    mock: false,
    sheet: { get: async (r) => real().get(r), append: async (r, v) => real().append(r, v), update: async (r, v) => real().update(r, v) },
    mailer: resendMailer(env),
    waitUntil,
    now: Date.now,
  }
}

export default {
  async fetch(incoming: Request): Promise<Response> {
    const url = new URL(incoming.url, 'https://localhost')
    const path = (url.searchParams.get('route') ?? url.pathname.replace(/^\/api\//, '')).replace(/\/+$/, '')
    const handler = ROUTES[`${incoming.method} ${path}`]
    if (!handler) return reply(404, { error: 'not_found' })

    // The handlers expect the public address of the request and the visitor's IP in this header
    const headers = new Headers(incoming.headers)
    const host = headers.get('x-forwarded-host') ?? headers.get('host') ?? url.host
    headers.delete('cf-connecting-ip') // never trust a value sent by the visitor
    const ip = ipAddress(incoming)
    if (ip) headers.set('cf-connecting-ip', ip)
    const body = incoming.method === 'POST' ? await incoming.text() : undefined
    const request = new Request(`https://${host}/api/${path}`, { method: incoming.method, headers, body })

    return handler(request, makeDeps(process.env as Env))
  },
}
