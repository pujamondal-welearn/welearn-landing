import assert from 'node:assert/strict'
import { cp, mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { checkText, findStrings, isAllowed, replaceText } from '../dev/editMode.ts'

test('edit mode changes only the chosen text and keeps the file valid', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wl-edit-'))
  try {
    await cp(new URL('../src/config', import.meta.url), dir, { recursive: true })
    const tricky = `It's "new" \\ ${'$'}{x} '); alert(1) //\nsecond line ©`
    const before = await readFile(join(dir, 'copy.ts'), 'utf8')
    assert.equal(await replaceText(dir, 'Does this sound like you?', tricky), 1)
    const after = await readFile(join(dir, 'copy.ts'), 'utf8')
    assert.ok(findStrings('copy.ts', after).some((s) => s.value === tricky))
    assert.equal(findStrings('copy.ts', after).length, findStrings('copy.ts', before).length)
    assert.equal(await replaceText(dir, tricky, 'Does this sound like you?'), 1)
    assert.equal(await readFile(join(dir, 'copy.ts'), 'utf8'), before)
    assert.equal(await replaceText(dir, 'not on the page', 'x'), 0)
    assert.equal(await replaceText(dir, 'bg-pink', 'x'), 0)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test('edit mode refuses other sites, other computers and bad text', () => {
  const req = (headers: Record<string, string>, ip = '::1', method = 'POST') =>
    ({ method, headers, socket: { remoteAddress: ip } }) as never
  const good = { host: 'localhost:5173', origin: 'http://localhost:5173', 'content-type': 'application/json' }
  assert.equal(isAllowed(req(good)), true)
  assert.equal(isAllowed(req({ ...good, origin: 'https://evil.example' })), false)
  assert.equal(isAllowed(req({ ...good, 'content-type': 'text/plain' })), false)
  assert.equal(isAllowed(req({ ...good, host: 'evil.example' }, '::1', 'GET')), false)
  assert.equal(isAllowed(req(good, '192.168.1.20')), false)
  assert.ok(checkText(''))
  assert.ok(checkText('a — b'))
  assert.equal(checkText('A normal line.'), null)
})
