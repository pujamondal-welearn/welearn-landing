// LOCAL MOCK MODE ONLY. Behaves like the three Google Sheets calls the app makes, using
// mock/sheet.json for the dropdown tabs and a local file for Leads.
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { HEADERS } from '../functions/_lib/leads.ts'
import type { Cell, Sheet } from '../functions/_lib/types.ts'

const colIndex = (letters: string) => [...letters].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1

function parseRange(range: string) {
  const m = /^(\w+)!([A-Z]+)(\d*):([A-Z]+)(\d*)$/.exec(range)
  if (!m) throw new Error(`mock cannot read range ${range}`)
  return { tab: m[1], c1: colIndex(m[2]), r1: m[3] ? Number(m[3]) - 1 : 0, c2: colIndex(m[4]), r2: m[5] ? Number(m[5]) - 1 : Infinity }
}

/** What Google would show: the guarding apostrophe is hidden and booleans read as TRUE or FALSE. */
const shown = (v: Cell | undefined) => typeof v === 'boolean' ? String(v).toUpperCase() : (v ?? '').replace(/^'/, '')

const trimEnd = <T>(a: T[], empty: (v: T) => boolean) => { let n = a.length; while (n && empty(a[n - 1])) n--; return a.slice(0, n) }

export function mockSheet(listsFile: string, leadsFile: string): Sheet {
  const lists = () => {
    const s = JSON.parse(readFileSync(listsFile, 'utf8')) as Record<string, Record<string, unknown>[]>
    const table = (rows: Record<string, unknown>[], header: string[]) => [header, ...rows.map((r) => header.map((h) => (typeof r[h] === 'boolean' ? String(r[h]).toUpperCase() : String(r[h] ?? ''))))]
    return {
      Niches: table(s.niches, ['niche', 'active', 'note']),
      Countries: table(s.countries, ['option', 'show_in_home_question', 'show_in_audience_question', 'qualifies_as_home_country', 'active', 'note']),
    } as Record<string, Cell[][]>
  }
  /** Rows exactly as the app sent them, header first. */
  const leads = (): Cell[][] => existsSync(leadsFile) ? JSON.parse(readFileSync(leadsFile, 'utf8')) : [[...HEADERS]]
  const save = (rows: Cell[][]) => {
    mkdirSync(dirname(leadsFile), { recursive: true })
    writeFileSync(`${leadsFile}.tmp`, JSON.stringify(rows, null, 1))
    renameSync(`${leadsFile}.tmp`, leadsFile)
  }
  const onlyLeads = (tab: string) => { if (tab !== 'Leads') throw new Error(`Refusing to write outside the Leads tab: ${tab}`) }

  return {
    async get(ranges) {
      return ranges.map((range) => {
        const { tab, c1, c2, r1, r2 } = parseRange(range)
        const rows = tab === 'Leads' ? leads() : lists()[tab]
        const out = rows.slice(r1, r2 === Infinity ? undefined : r2 + 1).map((r) => trimEnd(r.slice(c1, c2 + 1).map(shown), (v) => v === ''))
        return trimEnd(out, (r) => r.length === 0)
      })
    },
    async append(range, row) {
      onlyLeads(parseRange(range).tab)
      save([...leads(), row])
    },
    async update(range, row) {
      const { tab, c1, r1 } = parseRange(range)
      onlyLeads(tab)
      const rows = leads()
      if (!rows[r1]) throw new Error(`mock has no row ${r1 + 1}`)
      row.forEach((v, i) => { rows[r1][c1 + i] = v })
      save(rows)
    },
  }
}
