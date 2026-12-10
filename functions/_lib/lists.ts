// SERVER ONLY. Niches and Countries tabs, cached for 5 minutes.
import type { FormOptions } from '../../shared/lead.ts'
import { liveCountries, liveNiches, type CountryRow, type NicheRow } from './qualify.ts'
import type { Sheet } from './types.ts'

export interface Lists { niches: NicheRow[]; countries: CountryRow[] }

const TTL = 5 * 60 * 1000
let cache: { at: number; lists: Lists } | null = null
export const clearListCache = () => { cache = null }

const bool = (v: string | undefined) => (v ?? '').trim().toUpperCase() === 'TRUE'

/** Rows to objects, matched by header name so column order does not matter. */
function records(rows: string[][], required: string[], tab: string) {
  const header = (rows[0] ?? []).map((h) => h.trim())
  const missing = required.filter((h) => !header.includes(h))
  if (missing.length) throw new Error(`${tab} tab is missing columns: ${missing.join(', ')}`)
  return rows.slice(1).map((r) => Object.fromEntries(header.map((h, i) => [h, r[i] ?? ''])))
}

export async function getLists(sheet: Sheet, now: number): Promise<Lists> {
  if (cache && now - cache.at < TTL) return cache.lists
  try {
    const [n, c] = await sheet.get(['Niches!A:C', 'Countries!A:F'])
    const lists: Lists = {
      niches: records(n, ['niche', 'active'], 'Niches').map((r) => ({ niche: r.niche.trim(), active: bool(r.active) })),
      countries: records(c, ['option', 'show_in_home_question', 'show_in_audience_question', 'qualifies_as_home_country', 'active'], 'Countries').map((r) => ({
        option: r.option.trim(),
        show_in_home_question: bool(r.show_in_home_question),
        show_in_audience_question: bool(r.show_in_audience_question),
        qualifies_as_home_country: bool(r.qualifies_as_home_country),
        active: bool(r.active),
      })),
    }
    // Never cache an empty result: that would lock everyone out for 5 minutes
    if (!liveNiches(lists.niches).length || !liveCountries(lists.countries).length) throw new Error('Niches or Countries tab has no active rows')
    cache = { at: now, lists }
    return lists
  } catch (e) {
    if (cache) { console.error('list refresh failed, using last good copy', String(e)); return cache.lists }
    throw e
  }
}

/** The only sheet data the browser ever sees. */
export function toOptions({ niches, countries }: Lists): FormOptions {
  const live = liveCountries(countries)
  return {
    niches: [...new Set(liveNiches(niches).map((r) => r.niche))],
    homeCountries: live.filter((r) => r.show_in_home_question).map((r) => r.option),
    audienceCountries: live.filter((r) => r.show_in_audience_question).map((r) => r.option),
  }
}
