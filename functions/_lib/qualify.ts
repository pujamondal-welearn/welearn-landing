// SERVER ONLY. Never import this from src/.
import { SOMETHING_ELSE, type Answers } from '../../shared/lead.ts'

export interface NicheRow { niche: string; active: boolean }
export interface CountryRow {
  option: string
  show_in_home_question: boolean
  show_in_audience_question: boolean
  qualifies_as_home_country: boolean
  active: boolean
}

export const liveNiches = (rows: NicheRow[]) => rows.filter((r) => r.active && r.niche.trim())
export const liveCountries = (rows: CountryRow[]) => rows.filter((r) => r.active && r.option.trim())

export function qualify(a: Answers, niches: NicheRow[], countries: CountryRow[]) {
  const niche_ok = a.niche !== SOMETHING_ELSE && liveNiches(niches).some((r) => r.niche.trim() === a.niche)
  const followers_ok = a.followers_30k === 'Yes'
  const country_ok = liveCountries(countries).some((r) => r.option.trim() === a.home_country && r.qualifies_as_home_country)
  const failed = [!niche_ok && 'niche', !followers_ok && 'followers', !country_ok && 'country'].filter(Boolean)
  return { niche_ok, followers_ok, country_ok, qualified: failed.length === 0, reason_not_qualified: failed.join(', ') }
}
