// SERVER ONLY. The four API actions. The same code runs on Cloudflare and in local mock mode.
import { EMPTY_ANSWERS, STEPS, cleanAnswers, validateField, type Answers, type LeadPayload, type SubmitResponse } from '../../shared/lead.ts'
import { sendAndRecord } from './emailQueue.ts'
import { BadRequest, UUID, parsePayload } from './input.ts'
import { addNote, appendRow, findByLeadId, findRecent, readIndex, readRow, writeCell, writeRow, type LeadRecord } from './leads.ts'
import { getLists, toOptions } from './lists.ts'
import { oneAtATime, tooMany, verifyTurnstile } from './protect.ts'
import { qualify } from './qualify.ts'
import type { Deps, Env } from './types.ts'

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' } })

/** Structured log line for every attempt. Emails are hashed so logs hold no personal data. */
async function logAttempt(action: string, outcome: string, email = '') {
  const digest = email ? await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email)) : null
  const who = digest ? [...new Uint8Array(digest)].slice(0, 6).map((b) => b.toString(16).padStart(2, '0')).join('') : undefined
  console.log(JSON.stringify({ action, outcome, who }))
}

async function readJson(request: Request): Promise<unknown> {
  const origin = request.headers.get('origin')
  if (origin && origin !== new URL(request.url).origin) throw new BadRequest('origin')
  if (!request.headers.get('content-type')?.startsWith('application/json')) throw new BadRequest('content type')
  const text = await request.text()
  if (text.length > 12_000) throw new BadRequest('too large')
  try { return JSON.parse(text) } catch { throw new BadRequest('json') }
}

function guarded(action: string, limit: number, run: (request: Request, deps: Deps) => Promise<Response>) {
  return async (request: Request, deps: Deps) => {
    const ip = request.headers.get('cf-connecting-ip')
    if (ip && tooMany(`${action}:${ip}`, limit, deps.now())) { await logAttempt(action, 'rate_limited'); return json(429, { error: 'rate_limited' }) }
    try {
      return await run(request, deps)
    } catch (e) {
      if (e instanceof BadRequest) { await logAttempt(action, `rejected:${e.message}`); return json(400, { error: 'invalid' }) }
      console.error(action, 'failed:', e instanceof Error ? e.message : String(e))
      return json(502, { error: 'unavailable' })
    }
  }
}

export async function optionsHandler(_request: Request, deps: Deps) {
  try {
    return json(200, toOptions(await getLists(deps.sheet, deps.now())))
  } catch (e) {
    console.error('options failed:', e instanceof Error ? e.message : String(e))
    return json(502, { error: 'unavailable' })
  }
}

/** Public settings only. Never add a secret here. */
export function configHandler(env: Env) {
  return json(200, {
    turnstile_site_key: env.TURNSTILE_SITE_KEY ?? '', ga4_id: env.GA4_ID ?? '',
    linkedin_partner_id: env.LINKEDIN_PARTNER_ID ?? '', meta_pixel_id: env.META_PIXEL_ID ?? '',
  })
}

const FIRST_THREE = ['name', 'instagram_handle', 'email'] as const

const baseRecord = (p: LeadPayload, a: Answers, now: number): LeadRecord => ({
  timestamp: new Date(now).toISOString(), lead_id: p.lead_id, ae_page: p.ae_page,
  name: a.name, instagram_handle: a.instagram_handle, email: a.email, ...p.tracking,
})

export const partialHandler = guarded('partial', 20, async (request, deps) => {
  const p = parsePayload(await readJson(request), [...FIRST_THREE])
  if (FIRST_THREE.some((f) => validateField(f, p.answers))) throw new BadRequest('answers')
  const a = cleanAnswers(p.answers)
  await oneAtATime(a.email, async () => {
    const now = deps.now()
    const index = await readIndex(deps.sheet)
    const done = deps.allowRepeats ? undefined : findRecent(index, a.email, 'submitted', now)
    if (done) {
      // Already applied in the last 24 hours: note it, never add a row
      const row = await readRow(deps.sheet, done.row)
      await writeCell(deps.sheet, done.row, 'notes', addNote(row.notes, `${new Date(now).toISOString()} started the form again on /${p.ae_page}`))
      return logAttempt('partial', 'repeat', a.email)
    }
    const mine = findByLeadId(index, p.lead_id)
    if (mine?.status === 'submitted') p.lead_id = crypto.randomUUID() // never turn a finished row back into a partial one
    const target = (mine?.status === 'partial' ? mine : undefined) ?? findRecent(index, a.email, 'partial', now)
    const record: LeadRecord = { ...baseRecord(p, a, now), status: 'partial' }
    if (target) await writeRow(deps.sheet, target.row, { ...record, notes: (await readRow(deps.sheet, target.row)).notes })
    else await appendRow(deps.sheet, record)
    return logAttempt('partial', 'saved', a.email)
  })
  return json(200, { ok: true })
})

function calendlyLink(env: Env, p: LeadPayload, a: Answers): string {
  const base = p.ae_page === 'brina' ? env.CALENDLY_BRINA_URL : env.CALENDLY_ZAINAB_URL
  if (!base?.startsWith('https://calendly.com/')) throw new Error(`Calendly link for ${p.ae_page} is not set`)
  const url = new URL(base)
  url.searchParams.set('name', a.name)
  url.searchParams.set('email', a.email)
  for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const) {
    if (p.tracking[k]) url.searchParams.set(k, p.tracking[k])
  }
  return url.toString()
}

export const submitHandler = guarded('submit', 10, async (request, deps) => {
  const p = parsePayload(await readJson(request), Object.keys(EMPTY_ANSWERS) as (keyof Answers)[])

  // Spam check. Skipped only in local mock mode with no secret; production without a secret refuses.
  const secret = deps.env.TURNSTILE_SECRET
  if (secret) {
    if (!(await verifyTurnstile(secret, p.turnstile_token, request.headers.get('cf-connecting-ip')))) {
      await logAttempt('submit', 'turnstile_failed')
      return json(403, { error: 'verification' })
    }
  } else if (!deps.mock) throw new Error('TURNSTILE_SECRET is not set')

  const lists = await getLists(deps.sheet, deps.now())
  const options = toOptions(lists)
  const bad = STEPS.find((f) => validateField(f, p.answers, options))
  if (bad) throw new BadRequest(`answer:${bad}`)
  const a = cleanAnswers(p.answers)

  const outcome = await oneAtATime(a.email, async () => {
    const now = deps.now()
    const index = await readIndex(deps.sheet)

    const verdict = qualify(a, lists.niches, lists.countries)
    const earlier = deps.allowRepeats ? undefined : findRecent(index, a.email, 'submitted', now)
    if (earlier) {
      // One submission per email per 24 hours: add no row, send no email. The call link is shown only if
      // the first answers AND these answers both qualify, so a retry can never unlock it.
      const row = await readRow(deps.sheet, earlier.row)
      const both = row.qualified.toUpperCase() === 'TRUE' && verdict.qualified
      const response: SubmitResponse = both ? { result: 'qualified', calendly_url: calendlyLink(deps.env, p, a) } : { result: 'not_qualified' }
      await writeCell(deps.sheet, earlier.row, 'notes', addNote(row.notes, `${new Date(now).toISOString()} repeat submission on /${p.ae_page}, ${both ? 'qualified' : 'not qualified'} shown`))
      await logAttempt('submit', 'duplicate', a.email)
      return { response, emailFor: null }
    }

    // Built before saving, so a missing link fails loudly instead of losing a qualified lead
    const response: SubmitResponse = verdict.qualified ? { result: 'qualified', calendly_url: calendlyLink(deps.env, p, a) } : { result: 'not_qualified' }

    const mine = findByLeadId(index, p.lead_id)
    const target = (mine?.status === 'partial' ? mine : undefined) ?? findRecent(index, a.email, 'partial', now)
    if (mine?.status === 'submitted') p.lead_id = crypto.randomUUID()
    const record: LeadRecord = {
      ...baseRecord(p, a, now), status: 'submitted',
      niche: a.niche, niche_other_text: a.niche_other_text, followers_30k: a.followers_30k, other_social: a.other_social,
      income_goal: a.income_goal, home_country: a.home_country, top_audiences: a.top_audiences.join(', '),
      sells_course: a.sells_course, extra_info: a.extra_info, start_in_60_days: a.start_in_60_days,
      ...verdict, calendly_clicked: false,
    }
    if (target) await writeRow(deps.sheet, target.row, { ...record, notes: (await readRow(deps.sheet, target.row)).notes })
    else await appendRow(deps.sheet, record)
    await logAttempt('submit', verdict.qualified ? 'qualified' : 'not_qualified', a.email)
    return { response, emailFor: verdict.qualified ? null : p.lead_id }
  })

  // The result screen never waits for the email
  if (outcome.emailFor) {
    deps.waitUntil(sendAndRecord(deps.sheet, deps.mailer, outcome.emailFor, a.email, a.name, deps.now()).catch((e) => console.error('email step failed:', String(e))))
  }
  return json(200, outcome.response)
})

export const clickHandler = guarded('calendly_click', 30, async (request, deps) => {
  const body = (await readJson(request)) as { lead_id?: unknown; email?: unknown } | null
  if (typeof body?.lead_id !== 'string' || !UUID.test(body.lead_id) || typeof body.email !== 'string' || body.email.length > 254) throw new BadRequest('click')
  const email = body.email.trim().toLowerCase()
  const index = await readIndex(deps.sheet)
  const mine = findByLeadId(index, body.lead_id)
  // After a repeat submission there is no row for this visit, so fall back to the first one
  const target = mine?.status === 'submitted' && mine.email === email ? mine : findRecent(index, email, 'submitted', deps.now())
  if (target && (await readRow(deps.sheet, target.row)).qualified.toUpperCase() === 'TRUE') await writeCell(deps.sheet, target.row, 'calendly_clicked', true)
  await logAttempt('calendly_click', target ? 'logged' : 'no_row', email)
  return json(200, { ok: true })
})
