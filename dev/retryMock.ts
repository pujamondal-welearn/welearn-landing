// Runs the email retry job once against the local mock files: npm run retry:mock
import { retryEmails } from '../functions/_lib/emailQueue.ts'
import { mockDeps, mockEnv } from './mockDeps.ts'

const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '').replace(/%20/g, ' ')
if (mockEnv(root).google) throw new Error('Not run: .env points at the real Google Sheet')
const deps = mockDeps(root)
console.log(await retryEmails(deps.sheet, deps.mailer, Date.now()))
