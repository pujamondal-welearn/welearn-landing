import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
// @ts-expect-error plain JavaScript build script
import { bundleApi } from '../scripts/bundle-api.mjs'

const read = (f: string) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8')

test('vercel: api/index.js is up to date with the server code', async () => {
  assert.equal(read('api/index.js'), await bundleApi(false), 'run: npm run build:api')
})

test('vercel: routes answer, unknown paths and visitors posing as the cron are refused', async () => {
  const { default: app } = await import(new URL('../api/index.js', import.meta.url).href)
  const call = (path: string, init?: RequestInit) => app.fetch(new Request(`https://example.test${path}`, init))
  process.env.GA4_ID = 'G-TEST'
  const config = await call('/api/index?route=config')
  assert.equal(config.status, 200)
  assert.equal((await config.json()).ga4_id, 'G-TEST')
  assert.equal((await call('/api/config')).status, 200)
  assert.equal((await call('/api/index?route=nothing')).status, 404)
  assert.equal((await call('/api/index?route=lead/submit')).status, 404) // wrong method

  delete process.env.CRON_SECRET
  assert.equal((await call('/api/index?route=cron/email-retry', { headers: { authorization: 'Bearer undefined' } })).status, 401)
  process.env.CRON_SECRET = 'a-long-test-secret'
  assert.equal((await call('/api/index?route=cron/email-retry', { headers: { authorization: 'Bearer wrong' } })).status, 401)

  const foreign = await call('/api/index?route=lead/partial', { method: 'POST', headers: { origin: 'https://evil.test', 'content-type': 'application/json' }, body: '{}' })
  assert.equal(foreign.status, 400)
})

test('vercel: security headers match the original list', () => {
  const sent = JSON.parse(read('vercel.json')).headers.flatMap((h: { headers: { key: string; value: string }[] }) => h.headers.map((x) => `${x.key}: ${x.value}`))
  const wanted = read('public/_headers').split('\n').filter((l) => l.startsWith('  ')).map((l) => l.trim())
  assert.deepEqual(sent.sort(), wanted.sort())
})
