// Local only "edit on the page" mode. Open any page with ?edit=1.
// It runs only in `npm run dev` (apply: 'serve'), so none of it is ever deployed.
// It can only replace the contents of existing text strings in the four files below.
import { readFile, writeFile } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { resolve } from 'node:path'
import { parseAst, type Plugin } from 'vite'

const FILES = ['copy.ts', 'stats.ts', 'creators.ts', 'privacy.ts']
const TECHNICAL_KEYS = new Set(['tone', 'image', 'imageSmall'])
const MAX_LENGTH = 2000

export interface TextString { file: string; start: number; end: number; value: string }

export function findStrings(file: string, code: string): TextString[] {
  const found: TextString[] = []
  const walk = (node: any): void => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node || typeof node.type !== 'string') return
    if (node.type === 'ImportDeclaration') return
    if (node.type.startsWith('TS') && !/^TS(As|Satisfies|NonNull)Expression$/.test(node.type)) return
    if (node.type === 'Literal') {
      if (typeof node.value === 'string' && node.value.trim() && !/^(\/|bg-)/.test(node.value)) {
        found.push({ file, start: node.start, end: node.end, value: node.value })
      }
      return
    }
    if (node.type === 'Property') {
      if (!TECHNICAL_KEYS.has(node.key?.name)) walk(node.value)
      return
    }
    for (const child of Object.values(node)) if (child && typeof child === 'object') walk(child)
  }
  walk(parseAst(code, { lang: 'ts' }))
  return found
}

const quote = (text: string) =>
  `'${JSON.stringify(text).slice(1, -1).replace(/\\"/g, '"').replace(/'/g, "\\'")}'`

/** Replaces every string that exactly equals `from`. Returns how many changed. */
export async function replaceText(dir: string, from: string, to: string): Promise<number> {
  let count = 0
  for (const file of FILES) {
    const path = resolve(dir, file)
    let code = await readFile(path, 'utf8')
    const matches = findStrings(file, code).filter((s) => s.value === from)
    if (!matches.length) continue
    for (const m of matches.reverse()) code = code.slice(0, m.start) + quote(to) + code.slice(m.end)
    parseAst(code, { lang: 'ts' }) // never write a file that would not parse
    await writeFile(path, code)
    count += matches.length
  }
  return count
}

export function checkText(to: unknown): string | null {
  if (typeof to !== 'string' || !to.trim()) return 'The text cannot be empty.'
  if (to.length > MAX_LENGTH) return 'That text is too long.'
  if (/[–—]/.test(to)) return 'Your page rules do not allow long dashes. Use a comma or full stop.'
  return null
}

const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])

/** Only this computer, and only pages served by this dev server, may read or save. */
export function isAllowed(req: Pick<IncomingMessage, 'method' | 'headers' | 'socket'>): boolean {
  const host = req.headers.host ?? ''
  if (!LOCAL_HOST.test(host) || !LOOPBACK.has(req.socket.remoteAddress ?? '')) return false
  if (req.method !== 'POST') return true
  return req.headers.origin === `http://${host}` && (req.headers['content-type'] ?? '').startsWith('application/json')
}

function send(res: ServerResponse, status: number, body: unknown) {
  res.statusCode = status
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'no-store')
  res.end(JSON.stringify(body))
}

export function editMode(): Plugin {
  let queue: Promise<unknown> = Promise.resolve()
  return {
    name: 'welearn-edit-mode',
    apply: 'serve',
    transformIndexHtml: () => [{ tag: 'script', attrs: { type: 'module', src: '/dev/editClient.ts' }, injectTo: 'body' }],
    configureServer(server) {
      const dir = resolve(server.config.root, 'src/config')
      server.middlewares.use('/__edit', (req, res) => {
        if (!isAllowed(req)) return send(res, 403, { error: 'Editing only works on this computer.' })
        if (req.method === 'GET' && req.url === '/strings') {
          Promise.all(FILES.map(async (f) => findStrings(f, await readFile(resolve(dir, f), 'utf8'))))
            .then((all) => send(res, 200, { strings: all.flat().map((s) => s.value) }))
            .catch(() => send(res, 500, { error: 'Could not read the text files.' }))
          return
        }
        if (req.method !== 'POST' || req.url !== '/save') return send(res, 404, { error: 'Not found' })
        let raw = ''
        req.on('data', (chunk) => { raw += chunk; if (raw.length > 20_000) req.destroy() })
        req.on('end', () => {
          queue = queue.then(async () => {
            const { from, to } = JSON.parse(raw)
            const problem = checkText(to)
            if (problem) return send(res, 400, { error: problem })
            const count = typeof from === 'string' ? await replaceText(dir, from, to) : 0
            if (!count) return send(res, 409, { error: 'That text has changed. Refresh and try again.' })
            send(res, 200, { count })
          }).catch(() => send(res, 500, { error: 'Could not save. Nothing may have changed, so refresh to check.' }))
        })
      })
    },
  }
}
