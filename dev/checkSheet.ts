// Read only check of the Google Sheet connection: npm run check:sheet
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { HEADERS } from '../functions/_lib/leads.ts'
import { getLists, toOptions } from '../functions/_lib/lists.ts'
import { localGoogleSheet, mockEnv } from './mockDeps.ts'

const root = fileURLToPath(new URL('..', import.meta.url)).replace(/\/$/, '')
const { google } = mockEnv(root)
try {
  if (!google) throw new Error('Not connected yet: add GOOGLE_SERVICE_ACCOUNT_FILE and SHEET_ID to .env')
  const sheet = localGoogleSheet(root, google)
  console.log('Account:', JSON.parse(readFileSync(google.keyFile, 'utf8')).client_email)
  const [[header]] = await sheet.get(['Leads!A1:AF1'])
  if (HEADERS.some((h, i) => header?.[i] !== h)) throw new Error('The Leads headers do not match what the app expects')
  const options = toOptions(await getLists(sheet, Date.now()))
  console.log('Read OK. Niches:', options.niches.length, '| Where are you from:', options.homeCountries.join(', '))
  if (!options.homeCountries.includes('Others')) console.log('WARNING: set show_in_home_question to TRUE for Others on the Countries tab')
  console.log('This check does not write. Submit one test form to confirm Editor access.')
} catch (e) {
  console.error('FAILED:', e instanceof Error ? e.message : e)
  process.exitCode = 1
}
