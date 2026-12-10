// SERVER ONLY. Connects the handlers to Cloudflare Pages.
import { resendMailer } from './email.ts'
import { googleSheet } from './sheets.ts'
import type { Deps, Env, Sheet } from './types.ts'

export interface PagesContext { request: Request; env: Env; waitUntil: (p: Promise<unknown>) => void }

export function route(handler: (request: Request, deps: Deps) => Promise<Response>) {
  return (context: PagesContext) => {
    let sheet: Sheet | undefined
    // Built on first use so a settings mistake is reported by the handler, not as a crash
    const real = () => (sheet ??= googleSheet(context.env))
    return handler(context.request, {
      env: context.env,
      mock: false,
      sheet: { get: async (r) => real().get(r), append: async (r, v) => real().append(r, v), update: async (r, v) => real().update(r, v) },
      mailer: resendMailer(context.env),
      waitUntil: (p) => context.waitUntil(p),
      now: Date.now,
    })
  }
}
