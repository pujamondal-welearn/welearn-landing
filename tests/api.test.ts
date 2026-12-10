import { test, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { copyFileSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { clickHandler, optionsHandler, partialHandler, submitHandler } from '../functions/_lib/handlers.ts'
import { retryEmails } from '../functions/_lib/emailQueue.ts'
import { HEADERS, resetHeaderCheck } from '../functions/_lib/leads.ts'
import { clearListCache } from '../functions/_lib/lists.ts'
import type { Deps, EmailStatus } from '../functions/_lib/types.ts'
import { mockSheet } from '../dev/mockSheet.ts'

const BRINA = 'https://calendly.com/test-brina/call'
const ZAINAB = 'https://calendly.com/test-zainab/call'

function world(outcome: EmailStatus = 'sent') {
  const dir = mkdtempSync(join(tmpdir(), 'wl-'))
  copyFileSync(new URL('../mock/sheet.json', import.meta.url), join(dir, 'sheet.json'))
  const w = {
    dir, clock: Date.parse('2026-12-01T09:00:00Z'), outcome, sent: [] as string[], pending: [] as Promise<unknown>[], deps: null as unknown as Deps,
    rows: () => {
      let raw: (string | boolean)[][] = []
      try { raw = JSON.parse(readFileSync(join(dir, 'leads.json'), 'utf8')) } catch { return [] }
      return raw.slice(1).map((r) => Object.fromEntries(HEADERS.map((h, i) => [h, typeof r[i] === 'boolean' ? String(r[i]).toUpperCase() : String(r[i] ?? '').replace(/^'/, '')])) as Record<string, string>)
    },
    raw: () => JSON.parse(readFileSync(join(dir, 'leads.json'), 'utf8')) as string[][],
    settle: async () => { await Promise.all(w.pending) },
  }
  w.deps = {
    env: { CALENDLY_BRINA_URL: BRINA, CALENDLY_ZAINAB_URL: ZAINAB }, mock: true,
    sheet: mockSheet(join(dir, 'sheet.json'), join(dir, 'leads.json')),
    mailer: async (e) => { w.sent.push(e.to); return w.outcome },
    waitUntil: (p) => { w.pending.push(p) }, now: () => w.clock,
  }
  return w
}

const good = {
  name: 'Alex Tester', instagram_handle: '@alex', email: 'alex@example.com', niche: 'Ceramics', niche_other_text: '',
  followers_30k: 'Yes', other_social: '', income_goal: '5k a month', home_country: 'USA', top_audiences: ['UK', 'Others'],
  sells_course: '', extra_info: '', start_in_60_days: 'No',
}
const tracking = { utm_source: 'linkedin', utm_medium: 'paid_social', utm_campaign: 'creator_launch_2026_12', utm_content: 'ae_video', utm_term: '', referrer: '', landing_url: 'http://x/brina' }
const uuid = () => crypto.randomUUID()
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request('http://site.test/api/x', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://site.test', ...headers }, body: JSON.stringify(body) })
const payload = (answers: object = {}, extra: object = {}) => ({ lead_id: uuid(), ae_page: 'brina', answers: { ...good, ...answers }, tracking, ...extra })
const first3 = (p: ReturnType<typeof payload>) => ({ ...p, answers: { name: p.answers.name, instagram_handle: p.answers.instagram_handle, email: p.answers.email } })
const submit = async (w: ReturnType<typeof world>, p: unknown, headers?: Record<string, string>) => {
  const res = await submitHandler(post(p, headers), w.deps)
  const text = await res.text()
  await w.settle()
  return { status: res.status, text, body: JSON.parse(text) }
}

beforeEach(() => { clearListCache(); resetHeaderCheck() })

test('options expose dropdown names only, active rows only', async () => {
  const w = world()
  const body = await (await optionsHandler(new Request('http://site.test/api/options'), w.deps)).json() as Record<string, string[]>
  assert.deepEqual(Object.keys(body), ['niches', 'homeCountries', 'audienceCountries'])
  assert.equal(body.niches.length, 15)
  assert.ok(!body.niches.includes('Fashion') && !body.niches.includes('Others'))
  assert.ok(!JSON.stringify(body).includes('qualif'))
})

test('partial then submit keeps one row; 32 columns; flags written', async () => {
  const w = world()
  const p = payload()
  assert.equal((await partialHandler(post(first3(p)), w.deps)).status, 200)
  await partialHandler(post(first3(p)), w.deps)
  assert.equal(w.rows().length, 1)
  assert.equal(w.rows()[0].status, 'partial')
  assert.equal(w.rows()[0].utm_content, 'ae_video')
  assert.equal(w.rows()[0].niche, '')
  const r = await submit(w, p)
  assert.equal(r.body.result, 'qualified')
  assert.equal(w.rows().length, 1)
  const row = w.rows()[0]
  assert.equal(w.raw()[1].length, 32)
  assert.deepEqual([row.status, row.ae_page, row.niche_ok, row.followers_ok, row.country_ok, row.qualified, row.reason_not_qualified, row.calendly_clicked, row.email_status], ['submitted', 'brina', 'TRUE', 'TRUE', 'TRUE', 'TRUE', '', 'FALSE', ''])
  assert.equal(row.top_audiences, 'UK, Others')
  assert.equal(w.sent.length, 0)
})

test('each route returns only its own link, with name, email and UTMs', async () => {
  for (const [ae, mine, other] of [['brina', BRINA, 'test-zainab'], ['zainab', ZAINAB, 'test-brina']]) {
    const w = world()
    const r = await submit(w, payload({ email: `${ae}@example.com` }, { ae_page: ae }))
    const u = new URL(r.body.calendly_url)
    assert.equal(u.origin + u.pathname, mine)
    assert.ok(!r.text.includes(other))
    assert.equal(u.searchParams.get('name'), 'Alex Tester')
    assert.equal(u.searchParams.get('email'), `${ae}@example.com`)
    for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content'] as const) assert.equal(u.searchParams.get(k), tracking[k])
  }
})

for (const [label, change, reason] of [
  ['niche', { niche: 'Something else', niche_other_text: 'Falconry' }, 'niche'],
  ['followers', { followers_30k: 'No' }, 'followers'],
  ['country', { home_country: 'Others' }, 'country'],
  ['all three', { niche: 'Something else', niche_other_text: 'x', followers_30k: 'No', home_country: 'Others' }, 'niche, followers, country'],
] as const) {
  test(`not qualified by ${label}: no link, no reason, email sent`, async () => {
    const w = world()
    const r = await submit(w, payload(change))
    assert.equal(r.text, '{"result":"not_qualified"}')
    const row = w.rows()[0]
    assert.deepEqual([row.qualified, row.reason_not_qualified, row.email_status], ['FALSE', reason, 'sent'])
    if (label === 'niche') assert.equal(row.niche_other_text, 'Falconry')
    assert.deepEqual(w.sent, ['alex@example.com'])
  })
}

test('fields that never decide the result do not', async () => {
  const w = world()
  const r = await submit(w, payload({ start_in_60_days: 'No', sells_course: 'No', top_audiences: ['Others'], income_goal: 'unsure' }))
  assert.equal(r.body.result, 'qualified')
})

test('the result does not wait for the email', async () => {
  const w = world()
  w.deps.mailer = () => new Promise(() => {})
  const res = await submitHandler(post(payload({ followers_30k: 'No' })), w.deps)
  assert.equal(res.status, 200)
  assert.equal(w.rows()[0].email_status, '')
})

test('one submission per email per 24 hours', async () => {
  const w = world()
  await submit(w, payload({ followers_30k: 'No' }))
  w.clock += 60_000
  const again = await submit(w, payload({ followers_30k: 'Yes', email: ' ALEX@example.com ' }, { ae_page: 'zainab' }))
  assert.equal(again.text, '{"result":"not_qualified"}', 'changed answers do not change the first result')
  await partialHandler(post(first3(payload())), w.deps)
  assert.equal(w.rows().length, 1)
  assert.match(w.rows()[0].notes, /repeat submission on \/zainab/)
  assert.match(w.rows()[0].notes, /started the form again/)
  assert.equal(w.sent.length, 1)
  w.clock += 25 * 60 * 60 * 1000
  assert.equal((await submit(w, payload())).body.result, 'qualified')
  assert.equal(w.rows().length, 2)
})

test('two submissions at the same moment make one row', async () => {
  const w = world()
  await Promise.all([submitHandler(post(payload()), w.deps), submitHandler(post(payload()), w.deps)])
  assert.equal(w.rows().length, 1)
})

test('a new session adopts the same email partial row; a reused id never overwrites a finished row', async () => {
  const w = world()
  await partialHandler(post(first3(payload())), w.deps)
  const second = payload()
  await partialHandler(post(first3(second)), w.deps)
  assert.equal(w.rows().length, 1)
  await submit(w, second)
  const other = payload({ email: 'sam@example.com' }, { lead_id: second.lead_id })
  await partialHandler(post(first3(other)), w.deps)
  await submit(w, other)
  assert.equal(w.rows().length, 2)
  assert.deepEqual(w.rows().map((r) => [r.email, r.status]), [['alex@example.com', 'submitted'], ['sam@example.com', 'submitted']])
  assert.notEqual(w.rows()[0].lead_id, w.rows()[1].lead_id)
})

test('formula injection is neutralised', async () => {
  const w = world()
  await submit(w, payload({ name: '=HYPERLINK("http://bad","x")', other_social: '+441234', income_goal: '-1', extra_info: '@SUM(A1)' }))
  const raw = w.raw()[1]
  for (const cell of raw) if (typeof cell === 'string' && cell) assert.ok(cell.startsWith("'"), `unguarded cell ${cell}`)
  assert.equal(raw[HEADERS.indexOf('name')], `'=HYPERLINK("http://bad","x")`)
  assert.equal(raw[HEADERS.indexOf('instagram_handle')], "'@alex")
})

test('malformed requests are rejected and nothing is written', async () => {
  const w = world()
  const bad: [unknown, Record<string, string>?][] = [
    [{}], [null], [payload({ role: 'x' })], [payload({}, { admin: true })], [payload({}, { lead_id: '1' })], [payload({}, { ae_page: 'diego' })],
    [payload({ name: '' })], [payload({ name: 5 })], [payload({ email: 'nope' })], [payload({ instagram_handle: 'a b' })],
    [payload({ niche: 'Fashion' })], [payload({ niche: 'Invented' })], [payload({ home_country: 'Mars' })],
    [payload({ top_audiences: [] })], [payload({ top_audiences: ['UK', 'USA', 'Canada', 'Others'] })], [payload({ top_audiences: 'UK' })],
    [payload({ followers_30k: 'Maybe' })], [payload({ extra_info: 'x'.repeat(501) })], [payload({ niche: 'Something else' })],
    [payload(), { origin: 'http://evil.test' }], [payload(), { 'content-type': 'text/plain' }],
  ]
  for (const [body, headers] of bad) assert.equal((await submit(w, body, headers)).status, 400, JSON.stringify(body)?.slice(0, 200))
  assert.equal((await partialHandler(post(payload()), w.deps)).status, 400, 'partial accepts only three answers')
  assert.equal(w.rows().length, 0)
})

test('spam check: production refuses without a secret, and failed tokens are refused', async () => {
  const w = world()
  w.deps.mock = false
  assert.equal((await submit(w, payload())).status, 502)
  w.deps.env.TURNSTILE_SECRET = 's'
  const real = globalThis.fetch
  globalThis.fetch = async (_u, init) => Response.json({ success: String(init?.body).includes('response=human') })
  try {
    assert.equal((await submit(w, payload())).status, 403)
    assert.equal((await submit(w, payload({}, { turnstile_token: 'bot' }))).status, 403)
    assert.equal(w.rows().length, 0)
    assert.equal((await submit(w, payload({}, { turnstile_token: 'human' }))).status, 200)
  } finally { globalThis.fetch = real }
})

test('burst limit per address', async () => {
  const w = world()
  const codes: number[] = []
  for (let i = 0; i < 12; i++) codes.push((await submit(w, payload({ email: `p${i}@example.com` }), { 'cf-connecting-ip': '203.0.113.9' })).status)
  assert.deepEqual([codes.filter((c) => c === 200).length, codes.filter((c) => c === 429).length], [10, 2])
})

test('call button click is logged for qualified leads only, including after a repeat', async () => {
  const w = world()
  const p = payload()
  await submit(w, p)
  await clickHandler(post({ lead_id: uuid(), email: 'alex@example.com' }), w.deps)
  assert.equal(w.rows()[0].calendly_clicked, 'TRUE')
  const no = payload({ email: 'no@example.com', followers_30k: 'No' })
  await submit(w, no)
  await clickHandler(post({ lead_id: no.lead_id, email: 'no@example.com' }), w.deps)
  assert.equal(w.rows()[1].calendly_clicked, 'FALSE')
})

test('lists are cached for 5 minutes, then team edits apply without a redeploy', async () => {
  const w = world()
  const names = async () => ((await (await optionsHandler(new Request('http://site.test/api/options'), w.deps)).json()) as { niches: string[] }).niches
  assert.ok(!(await names()).includes('Calligraphy'))
  const sheet = JSON.parse(readFileSync(join(w.dir, 'sheet.json'), 'utf8'))
  sheet.niches.push({ niche: 'Calligraphy', active: true }, { niche: '', active: true })
  writeFileSync(join(w.dir, 'sheet.json'), JSON.stringify(sheet))
  w.clock += 4 * 60_000
  assert.ok(!(await names()).includes('Calligraphy'))
  w.clock += 61_000
  const after = await names()
  assert.ok(after.includes('Calligraphy') && !after.includes(''))
  assert.equal((await submit(w, payload({ niche: 'Calligraphy' }))).body.result, 'qualified')
})

test('email retries: failed, quota and stuck rows', async () => {
  const w = world('failed')
  const run = () => retryEmails(w.deps.sheet, w.deps.mailer, w.clock, 10, async () => {})
  await submit(w, payload({ email: 'a@example.com', followers_30k: 'No' }))
  w.outcome = 'quota'
  await submit(w, payload({ email: 'b@example.com', followers_30k: 'No' }))
  await submit(w, payload({ email: 'yes@example.com' }))
  assert.deepEqual(w.rows().map((r) => r.email_status), ['failed', 'quota', ''])
  w.sent.length = 0
  assert.deepEqual(await run(), { sent: 0, failed: 0, quota: 1 })
  assert.equal(w.sent.length, 1, 'stops at the first quota reply')
  w.outcome = 'sent'
  w.clock += 60 * 60 * 1000
  assert.deepEqual(await run(), { sent: 2, failed: 0, quota: 0 })
  assert.deepEqual(w.rows().map((r) => r.email_status), ['sent', 'sent', ''], 'qualified rows are never emailed')
  assert.deepEqual(await run(), { sent: 0, failed: 0, quota: 0 })
})

test('email retries give up after 5 failures, and pick up a status left blank', async () => {
  const w = world('failed')
  await submit(w, payload({ followers_30k: 'No' }))
  for (let i = 0; i < 8; i++) await retryEmails(w.deps.sheet, w.deps.mailer, w.clock, 10, async () => {})
  assert.equal(w.sent.length, 5)
  const stuck = world()
  stuck.deps.waitUntil = () => {}
  stuck.deps.mailer = async () => 'sent'
  const original = stuck.deps.mailer
  stuck.deps.mailer = () => new Promise(() => {})
  await submitHandler(post(payload({ followers_30k: 'No' })), stuck.deps)
  assert.equal((await retryEmails(stuck.deps.sheet, original, stuck.clock + 60_000, 10, async () => {})).sent, 0, 'may still be sending')
  assert.equal((await retryEmails(stuck.deps.sheet, original, stuck.clock + 11 * 60_000, 10, async () => {})).sent, 1)
})

test('only a listed niche, 30k+ Yes and a listed home country together qualify', async () => {
  const sheet = JSON.parse(readFileSync(new URL('../mock/sheet.json', import.meta.url), 'utf8')) as { niches: { niche: string; active: boolean }[]; countries: { option: string }[] }
  let n = 0
  const check = async (answers: object, expected: string, label: string) => {
    const w = world()
    const r = await submit(w, payload({ ...answers, email: `t${n++}@example.com` }))
    assert.equal(r.body.result, expected, label)
    assert.equal(r.text.includes('calendly'), expected === 'qualified', label)
  }
  for (const { niche, active } of sheet.niches) if (active) await check({ niche }, 'qualified', niche)
  for (const { option } of sheet.countries) await check({ home_country: option }, option === 'Others' ? 'not_qualified' : 'qualified', option)
  await check({ niche: 'Something else', niche_other_text: 'Chess' }, 'not_qualified', 'Something else')
  await check({ followers_30k: 'No' }, 'not_qualified', 'followers No')
})

test('a repeat with answers that do not qualify never shows the call link', async () => {
  for (const change of [{ niche: 'Something else', niche_other_text: 'Chess' }, { followers_30k: 'No' }, { home_country: 'Others' }]) {
    clearListCache(); resetHeaderCheck()
    const w = world()
    assert.equal((await submit(w, payload())).body.result, 'qualified')
    assert.equal((await submit(w, payload(change))).text, '{"result":"not_qualified"}')
    assert.equal(w.rows().length, 1)
  }
})

test('local preview judges and saves every submission on its own', async () => {
  const w = world()
  w.deps.allowRepeats = true
  assert.equal((await submit(w, payload({ followers_30k: 'No' }))).body.result, 'not_qualified')
  assert.equal((await submit(w, payload())).body.result, 'qualified')
  assert.equal(w.rows().length, 2)
})
