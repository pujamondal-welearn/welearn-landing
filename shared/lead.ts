// Shared by the browser and the server: field shapes and format validation only.
// Qualification rules must NEVER be added here (they live in functions/_lib/qualify.ts).

export const SOMETHING_ELSE = 'Something else'
export const MAX_AUDIENCES = 3
export const TOTAL_STEPS = 12

export type YesNo = 'Yes' | 'No' | ''

export interface Answers {
  name: string
  instagram_handle: string
  email: string
  niche: string
  niche_other_text: string
  followers_30k: YesNo
  other_social: string
  income_goal: string
  home_country: string
  top_audiences: string[]
  sells_course: YesNo
  extra_info: string
  start_in_60_days: YesNo
}

export const EMPTY_ANSWERS: Answers = {
  name: '', instagram_handle: '', email: '', niche: '', niche_other_text: '', followers_30k: '',
  other_social: '', income_goal: '', home_country: '', top_audiences: [], sells_course: '',
  extra_info: '', start_in_60_days: '',
}

/** Field asked on each of the 12 screens, in order. */
export const STEPS = [
  'name', 'instagram_handle', 'email', 'niche', 'followers_30k', 'other_social',
  'income_goal', 'home_country', 'top_audiences', 'sells_course', 'extra_info', 'start_in_60_days',
] as const satisfies readonly (keyof Answers)[]
export type StepField = (typeof STEPS)[number]

export const OPTIONAL: ReadonlySet<StepField> = new Set<StepField>(['other_social', 'sells_course', 'extra_info'])

export const LIMITS = {
  name: 100, instagram_handle: 200, email: 254, niche_other_text: 100,
  other_social: 200, income_goal: 100, extra_info: 500,
} as const

export interface FormOptions {
  niches: string[]
  homeCountries: string[]
  audienceCountries: string[]
}

export interface Tracking {
  utm_source: string
  utm_medium: string
  utm_campaign: string
  utm_content: string
  utm_term: string
  referrer: string
  landing_url: string
}

export interface LeadPayload {
  lead_id: string
  ae_page: 'brina' | 'zainab'
  answers: Partial<Answers>
  tracking: Tracking
  turnstile_token?: string
}

/** Everything the browser learns about the outcome. */
export type SubmitResponse =
  | { result: 'qualified'; calendly_url: string }
  | { result: 'not_qualified' }

export type ErrorCode =
  | 'required' | 'too_long' | 'handle_spaces' | 'handle_url' | 'handle_invalid' | 'email_invalid'
  | 'niche_other_required' | 'too_many' | 'invalid_option'

/** Accepts a handle with or without @ and returns "@handle". */
export function normaliseHandle(raw: string): { value: string } | { error: ErrorCode } {
  const v = raw.trim()
  if (!v) return { error: 'required' }
  if (/\s/.test(v)) return { error: 'handle_spaces' }
  if (/[\/\\:?#]|^@?www\.|instagram\.com|instagr\.am/i.test(v)) return { error: 'handle_url' }
  const h = v.replace(/^@/, '')
  if (!/^[A-Za-z0-9._]{1,30}$/.test(h) || /^\.|\.$|\.\./.test(h)) return { error: 'handle_invalid' }
  return { value: `@${h}` }
}

export const normaliseEmail = (raw: string) => raw.trim().toLowerCase()
const EMAIL = /^[a-z0-9!#$%&'*+/=?^_`{|}~.-]+@[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*\.[a-z]{2,}$/

/** Format check for one screen. Pass `options` to also check choices against the allowed lists. */
export function validateField(field: StepField, a: Answers, options?: FormOptions): ErrorCode | null {
  const text = (key: keyof typeof LIMITS, optional = false): ErrorCode | null => {
    const v = a[key].trim()
    if (!v) return optional ? null : 'required'
    return v.length > LIMITS[key] ? 'too_long' : null
  }
  const yesNo = (v: YesNo, optional = false): ErrorCode | null =>
    v === 'Yes' || v === 'No' ? null : v === '' ? (optional ? null : 'required') : 'invalid_option'

  switch (field) {
    case 'name': return text('name')
    case 'instagram_handle': { const r = normaliseHandle(a.instagram_handle); return 'error' in r ? r.error : null }
    case 'email': {
      const v = normaliseEmail(a.email)
      if (!v) return 'required'
      return v.length <= LIMITS.email && EMAIL.test(v) && !/^\.|\.@|\.\./.test(v) ? null : 'email_invalid'
    }
    case 'niche':
      if (!a.niche) return 'required'
      if (a.niche === SOMETHING_ELSE) {
        if (!a.niche_other_text.trim()) return 'niche_other_required'
        return a.niche_other_text.length > LIMITS.niche_other_text ? 'too_long' : null
      }
      return options && !options.niches.includes(a.niche) ? 'invalid_option' : null
    case 'followers_30k': return yesNo(a.followers_30k)
    case 'other_social': return text('other_social', true)
    case 'income_goal': return text('income_goal')
    case 'home_country':
      if (!a.home_country) return 'required'
      return options && !options.homeCountries.includes(a.home_country) ? 'invalid_option' : null
    case 'top_audiences':
      if (a.top_audiences.length === 0) return 'required'
      if (a.top_audiences.length > MAX_AUDIENCES) return 'too_many'
      if (new Set(a.top_audiences).size !== a.top_audiences.length) return 'invalid_option'
      return options && !a.top_audiences.every((c) => options.audienceCountries.includes(c)) ? 'invalid_option' : null
    case 'sells_course': return yesNo(a.sells_course, true)
    case 'extra_info': return text('extra_info', true)
    case 'start_in_60_days': return yesNo(a.start_in_60_days)
  }
}

/** Trimmed, normalised copy ready to send. Assumes each field has already passed validation. */
export function cleanAnswers(a: Answers): Answers {
  const h = normaliseHandle(a.instagram_handle)
  return {
    ...a,
    name: a.name.trim(),
    instagram_handle: 'value' in h ? h.value : '',
    email: normaliseEmail(a.email),
    niche_other_text: a.niche === SOMETHING_ELSE ? a.niche_other_text.trim() : '',
    other_social: a.other_social.trim(),
    income_goal: a.income_goal.trim(),
    extra_info: a.extra_info.trim(),
  }
}
