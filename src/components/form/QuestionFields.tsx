import { COPY } from '../../config/copy'
import { LIMITS, MAX_AUDIENCES, SOMETHING_ELSE, type Answers, type FormOptions, type StepField } from '../../../shared/lead'

interface Props {
  field: StepField
  answers: Answers
  options: FormOptions | null
  set: <K extends keyof Answers>(key: K, value: Answers[K]) => void
  describedBy: string | undefined
  invalid: boolean
}

const INPUT = 'w-full rounded-2xl border border-ink/25 bg-white px-4 py-3.5 text-base placeholder:text-ink/45 aria-invalid:border-2 aria-invalid:border-ink'
const CHOICE = 'flex min-h-13 cursor-pointer items-center justify-center rounded-2xl border border-ink/20 bg-white px-3 py-2.5 text-center text-[0.95rem] leading-snug font-medium has-checked:border-2 has-checked:border-ink has-checked:bg-mint has-disabled:cursor-not-allowed has-disabled:opacity-40 has-focus-visible:outline-3 has-focus-visible:outline-ink'

const TEXT_PROPS = {
  name: { type: 'text', autoComplete: 'name', autoCapitalize: 'words' },
  instagram_handle: { type: 'text', autoComplete: 'off', autoCapitalize: 'none', spellCheck: false },
  email: { type: 'email', autoComplete: 'email', inputMode: 'email', autoCapitalize: 'none', spellCheck: false },
  other_social: { type: 'text', autoComplete: 'off' },
  income_goal: { type: 'text', autoComplete: 'off' },
} as const

/** The control for one question. Its visible label has the id "q-<field>". */
export function QuestionFields({ field, answers, options, set, describedBy, invalid }: Props) {
  const q = COPY.form.questions
  const label = `q-${field}`
  const aria = { 'aria-describedby': describedBy, 'aria-invalid': invalid || undefined }

  const select = (key: 'niche' | 'home_country', list: { value: string; label: string }[]) => (
    <div className="relative">
      <select id={key} name={key} aria-labelledby={label} {...aria} disabled={!options} value={answers[key]} onChange={(e) => set(key, e.target.value)} className={`${INPUT} cursor-pointer appearance-none pr-11`}>
        <option value="" disabled>{options ? COPY.form.choose : COPY.form.loading}</option>
        {list.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      <svg viewBox="0 0 16 16" aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 size-4 -translate-y-1/2 fill-none stroke-ink stroke-2"><path d="M3 6l5 5 5-5" /></svg>
    </div>
  )

  switch (field) {
    case 'name':
    case 'instagram_handle':
    case 'email':
    case 'other_social':
    case 'income_goal':
      return (
        <input
          id={field} name={field} {...TEXT_PROPS[field]} {...aria} aria-labelledby={label}
          maxLength={LIMITS[field]} placeholder={q[field].placeholder} enterKeyHint="next"
          className={INPUT} value={answers[field]} onChange={(e) => set(field, e.target.value)}
        />
      )
    case 'extra_info':
      return (
        <div>
          <textarea id={field} rows={4} maxLength={LIMITS.extra_info} aria-labelledby={label} {...aria} placeholder={q.extra_info.placeholder} className={INPUT} value={answers.extra_info} onChange={(e) => set('extra_info', e.target.value)} />
          <p className="mt-1 text-right text-xs text-muted tabular-nums">{answers.extra_info.length} / {LIMITS.extra_info}</p>
        </div>
      )
    case 'niche':
      return (
        <div>
          {select('niche', [...(options?.niches ?? []).map((n) => ({ value: n, label: n })), ...(options ? [{ value: SOMETHING_ELSE, label: COPY.form.somethingElse }] : [])])}
          {answers.niche === SOMETHING_ELSE && (
            <label className="mt-3 block text-sm font-medium">
              {q.niche.otherLabel}
              <input type="text" maxLength={LIMITS.niche_other_text} placeholder={q.niche.otherPlaceholder} enterKeyHint="next" {...aria} className={`${INPUT} mt-1.5 font-normal`} value={answers.niche_other_text} onChange={(e) => set('niche_other_text', e.target.value)} />
            </label>
          )}
        </div>
      )
    case 'home_country':
      return select('home_country', (options?.homeCountries ?? []).map((c) => ({ value: c, label: c })))
    case 'followers_30k':
    case 'sells_course':
    case 'start_in_60_days':
      return (
        <div role="radiogroup" aria-labelledby={label} {...aria} className="grid grid-cols-2 gap-2.5">
          {([['Yes', COPY.form.yes], ['No', COPY.form.no]] as const).map(([value, text]) => (
            <label key={value} className={CHOICE}>
              <input type="radio" name={field} value={value} checked={answers[field] === value} onChange={() => set(field, value)} className="sr-only" />
              {text}
            </label>
          ))}
        </div>
      )
    case 'top_audiences': {
      const chosen = answers.top_audiences
      return (
        <div>
          <div role="group" aria-labelledby={label} aria-describedby={describedBy} className="grid grid-cols-2 gap-2.5">
            {(options?.audienceCountries ?? []).map((c) => {
              const on = chosen.includes(c)
              return (
                <label key={c} className={CHOICE}>
                  <input type="checkbox" checked={on} disabled={!on && chosen.length >= MAX_AUDIENCES} onChange={() => set('top_audiences', on ? chosen.filter((x) => x !== c) : [...chosen, c])} className="sr-only" />
                  {c}
                </label>
              )
            })}
          </div>
          {!options && <p className="text-sm text-muted">{COPY.form.loading}</p>}
          <p aria-live="polite" className="mt-1.5 text-xs text-muted">{q.top_audiences.hint} {q.top_audiences.count(chosen.length)}.</p>
        </div>
      )
    }
  }
}
