// LOCAL MOCK MODE ONLY. Serves /api during "npm run dev" by running the real handlers in Node.
import type { Plugin } from 'vite'
import { clickHandler, configHandler, optionsHandler, partialHandler, submitHandler } from '../functions/_lib/handlers.ts'
import { mockDeps, mockEnv } from './mockDeps.ts'

export function mockApi(): Plugin {
  return {
    name: 'welearn-mock-api',
    configureServer(server) {
      const root = server.config.root
      console.log(mockEnv(root).google ? 'Leads: saving to the REAL Google Sheet' : 'Leads: saving to the local test file .mock/leads.json (NOT the Google Sheet)')
      server.middlewares.use('/api', async (req, res) => {
        try {
          const chunks: Buffer[] = []
          let size = 0
          for await (const c of req) { size += (c as Buffer).length; if (size > 20_000) break; chunks.push(c as Buffer) }
          const headers = new Headers()
          for (const [k, v] of Object.entries(req.headers)) if (typeof v === 'string' && !k.startsWith(':')) headers.set(k, v)
          const request = new Request(`http://${req.headers.host}/api${req.url}`, {
            method: req.method, headers, body: req.method === 'POST' ? Buffer.concat(chunks).toString() : undefined,
          })
          const path = new URL(request.url).pathname
          const deps = mockDeps(root)
          const handler = ({
            'GET /api/options': optionsHandler,
            'GET /api/config': async () => configHandler(deps.env),
            'POST /api/lead/partial': partialHandler,
            'POST /api/lead/submit': submitHandler,
            'POST /api/lead/calendly-click': clickHandler,
          } as Record<string, typeof optionsHandler>)[`${req.method} ${path}`]
          const response = handler ? await handler(request, deps) : new Response('{"error":"not_found"}', { status: 404 })
          res.statusCode = response.status
          response.headers.forEach((v, k) => res.setHeader(k, v))
          res.end(await response.text())
        } catch (e) {
          console.error(e)
          res.statusCode = 500
          res.end('{"error":"mock"}')
        }
      })
    },
  }
}
