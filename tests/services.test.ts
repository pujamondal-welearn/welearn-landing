// The real Google Sheets and Resend code, run against fake services: nothing leaves this computer.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { generateKeyPairSync, createVerify } from 'node:crypto'
import { googleSheet } from '../functions/_lib/sheets.ts'
import { EMAIL_LINKS, rejectionEmail, resendMailer, safeFirstName } from '../functions/_lib/email.ts'
import { guard } from '../functions/_lib/leads.ts'

const withFetch = async (fake: typeof fetch, run: () => Promise<void>) => {
  const real = globalThis.fetch
  globalThis.fetch = fake
  try { await run() } finally { globalThis.fetch = real }
}

test('service account sign in is correctly signed, and requests are well formed', async () => {
  const { privateKey, publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048, privateKeyEncoding: { type: 'pkcs8', format: 'pem' }, publicKeyEncoding: { type: 'spki', format: 'pem' } })
  const calls: { url: string; method: string; body: string }[] = []
  let reads = 0
  await withFetch(async (url, init) => {
    calls.push({ url: String(url), method: init?.method ?? 'GET', body: String(init?.body ?? '') })
    if (String(url).includes('oauth2')) return Response.json({ access_token: 't', expires_in: 3600 })
    if (String(url).includes(':batchGet')) return reads++ === 0 ? new Response('', { status: 429 }) : Response.json({ valueRanges: [{ values: [['a']] }, {}] })
    if (String(url).includes(':append')) return new Response('', { status: 500 })
    return Response.json({})
  }, async () => {
    const sheet = googleSheet({ SHEET_ID: 'SID', GOOGLE_SERVICE_ACCOUNT_JSON: JSON.stringify({ client_email: 'bot@p.iam.gserviceaccount.com', private_key: privateKey }) }, async () => {})
    assert.deepEqual(await sheet.get(['Niches!A:C', 'Countries!A:F']), [[['a']], []])
    await sheet.update('Leads!A2:AF2', ['x', true])
    await assert.rejects(sheet.append('Leads!A1:AF1', ['x']))
    await assert.rejects(sheet.update('Rules!A1:B1', ['x']), /outside the Leads tab/)
    await assert.rejects(sheet.append('UTM log!A1:B1', ['x']), /outside the Leads tab/)
  })
  const jwt = new URLSearchParams(calls[0].body).get('assertion')!.split('.')
  assert.ok(createVerify('RSA-SHA256').update(`${jwt[0]}.${jwt[1]}`).verify(publicKey, Buffer.from(jwt[2], 'base64url')))
  const claim = JSON.parse(Buffer.from(jwt[1], 'base64url').toString())
  assert.equal(claim.scope, 'https://www.googleapis.com/auth/spreadsheets')
  assert.equal(calls.filter((c) => c.url.includes('oauth2')).length, 1, 'token is reused')
  assert.equal(calls.filter((c) => c.url.includes(':batchGet')).length, 2, 'a busy reply is retried')
  assert.equal(calls.filter((c) => c.url.includes(':append')).length, 1, 'a failed append is not repeated, to avoid duplicate rows')
  assert.ok(calls.find((c) => c.url.includes(':append'))!.url.includes('valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS'))
  assert.equal(calls.find((c) => c.method === 'PUT')!.body, '{"values":[["x",true]]}')
})

test('guard', () => {
  for (const v of ['=1', '+1', '-1', '@a', 'plain']) assert.equal(guard(v), `'${v}`)
  assert.equal(guard(''), '')
  assert.equal(guard(false), false)
})

test('email: nothing is sent while links are missing; replies map to sent, quota and failed', async () => {
  let called = 0
  await withFetch(async () => { called++; return Response.json({}) }, async () => {
    assert.equal(await resendMailer({ RESEND_API_KEY: 'k' })(rejectionEmail('a@example.com', 'A', '1')), 'failed')
  })
  assert.equal(called, 0)
  Object.assign(EMAIL_LINKS, { linkedin: 'https://example.com/in', website: 'https://example.com' })
  try {
    for (const [status, body, want] of [[200, '{}', 'sent'], [429, '{"name":"daily_quota_exceeded"}', 'quota'], [429, '{"name":"rate_limit_exceeded"}', 'failed'], [500, '', 'failed']] as const) {
      await withFetch(async (_u, init) => {
        assert.equal((init!.headers as Record<string, string>)['idempotency-key'], 'rejection-1')
        return new Response(body, { status })
      }, async () => { assert.equal(await resendMailer({ RESEND_API_KEY: 'k' })(rejectionEmail('a@example.com', 'A', '1')), want) })
    }
  } finally { Object.assign(EMAIL_LINKS, { linkedin: '', website: '' }) }
})

test('email greeting cannot be used to slip text or links to a stranger', () => {
  assert.equal(safeFirstName('Zoë O’Neil'), 'Zoë')
  for (const bad of ['http://bad.example', 'Visit-now.example free', '<b>x</b>', '']) assert.equal(safeFirstName(bad), 'there')
  const mail = rejectionEmail('a@example.com', 'Alex', '1')
  assert.ok(!/[–—]| - /.test(mail.text + mail.subject), 'no dashes used as pauses')
})
