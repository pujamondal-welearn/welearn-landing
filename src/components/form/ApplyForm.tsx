import { useCallback, useEffect, useRef, useState } from 'react'
import { COPY } from '../../config/copy'
import type { Ae } from '../../config/ae'
import {
  EMPTY_ANSWERS, OPTIONAL, STEPS, cleanAnswers, normaliseEmail, normaliseHandle, validateField,
  type Answers, type ErrorCode, type FormOptions, type LeadPayload, type StepField, type SubmitResponse,
} from '../../../shared/lead'
import { ApiError, getConfig, getOptions, leadId, logCalendlyClick, savePartial, submitLead } from '../../lib/api'
import { loadTurnstile, turnstileToken } from '../../lib/turnstile'
import { captureTracking } from '../../lib/tracking'
import { track, type EventName } from '../../lib/analytics'
import { useGsap } from '../../lib/motion'
import { QuestionFields } from './QuestionFields'
import { ResultModal } from './ResultModal'

type Errors = Partial<Record<StepField, ErrorCode>>

const allErrors = (a: Answers, options?: FormOptions): Errors =>
  Object.fromEntries(STEPS.map((f) => [f, validateField(f, a, options)]).filter(([, e]) => e))

const hasValue = (v: Answers[keyof Answers]) => (Array.isArray(v) ? v.length > 0 : v.trim() !== '')

// Fragment K: all 12 questions on one card, which pops up as the visitor scrolls to it.
export function ApplyForm({ ae, onModalChange, onSubmitted }: { ae: Ae; onModalChange: (open: boolean) => void; onSubmitted: () => void }) {
  const section = useRef<HTMLElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const turnstileHolder = useRef<HTMLDivElement>(null)
  const [answers, setAnswers] = useState<Answers>(EMPTY_ANSWERS)
  const [errors, setErrors] = useState<Errors>({})
  const [options, setOptions] = useState<FormOptions | null>(null)
  const [loadFailed, setLoadFailed] = useState(false)
  const [sending, setSending] = useState(false)
  const [sendError, setSendError] = useState<'submitError' | 'verifyError' | 'checkFields' | null>(null)
  const [result, setResult] = useState<SubmitResponse | null>(null)
  const [modal, setModal] = useState(false)
  const latest = useRef(answers)
  latest.current = answers
  const busy = useRef(false)
  const started = useRef(false)
  const stepsSent = useRef(new Set<number>())
  const siteKey = useRef<Promise<string> | null>(null)
  const partial = useRef<{ sent: string; done: Promise<unknown> }>({ sent: '', done: Promise.resolve() })

  useGsap(section, ({ gsap }, root) => {
    gsap.from(root.querySelector('[data-card]'), {
      y: 140, scale: 0.84, autoAlpha: 0, duration: 0.9, ease: 'back.out(1.5)', clearProps: 'transform',
      scrollTrigger: { trigger: root, start: 'top 78%', once: true },
    })
  })

  const emit = useCallback((name: EventName) => track(name, { ae_page: ae.ae_key, utm_content: captureTracking().utm_content }), [ae])
  const getSiteKey = useCallback(() => (siteKey.current ??= getConfig().then((c) => c.turnstile_site_key).catch((e) => { siteKey.current = null; throw e })), [])

  const loadOptions = useCallback(() => {
    setLoadFailed(false)
    getOptions().then(setOptions).catch(() => setLoadFailed(true))
  }, [])

  // Fetch the dropdown choices shortly before the form comes into view
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); loadOptions() } }, { rootMargin: '1200px' })
    io.observe(section.current!)
    return () => io.disconnect()
  }, [loadOptions])

  const start = () => {
    if (started.current) return
    started.current = true
    emit('form_start')
    getSiteKey().then(async (key) => { if (key) await loadTurnstile() }).catch(() => {}) // checked again on submit
  }

  const payload = (a: Partial<Answers>): LeadPayload => ({ lead_id: leadId(), ae_page: ae.ae_key, answers: a, tracking: captureTracking() })

  /** Saves name, handle and email as soon as all three are valid, so we can follow up. */
  const maybeSavePartial = () => {
    const a = latest.current
    if ((['name', 'instagram_handle', 'email'] as const).some((f) => validateField(f, a))) return
    const c = cleanAnswers(a)
    const first = { name: c.name, instagram_handle: c.instagram_handle, email: c.email }
    const signature = JSON.stringify(first)
    if (busy.current || signature === partial.current.sent) return
    partial.current.sent = signature
    partial.current.done = partial.current.done.then(() => savePartial(payload(first))).catch(() => { partial.current.sent = '' })
  }

  // The card gets much shorter after sending: keep it in the middle, behind the pop up
  useEffect(() => {
    if (result) section.current?.querySelector('[data-card]')?.scrollIntoView({ block: 'center', behavior: 'instant' })
  }, [result])

  // Also save if someone switches away while still in the email box
  useEffect(() => {
    const onHide = () => { if (document.visibilityState === 'hidden' && !result) maybeSavePartial() }
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  })

  const stepDone = (field: StepField) => {
    const n = STEPS.indexOf(field) + 1
    if (!stepsSent.current.has(n)) { stepsSent.current.add(n); emit(`form_step_${n}`) }
  }

  const leave = (field: StepField) => {
    const a = latest.current
    if (hasValue(a[field])) {
      const problem = validateField(field, a, options ?? undefined)
      if (!problem) {
        stepDone(field)
        const h = normaliseHandle(a.instagram_handle)
        if (field === 'instagram_handle' && 'value' in h) setAnswers((x) => ({ ...x, instagram_handle: h.value }))
        if (field === 'email') setAnswers((x) => ({ ...x, email: normaliseEmail(x.email) }))
      } else if (field !== 'niche' && field !== 'top_audiences') setErrors((e) => ({ ...e, [field]: problem }))
    }
    maybeSavePartial()
  }

  const set = <K extends keyof Answers>(key: K, value: Answers[K]) => {
    setAnswers((a) => ({ ...a, [key]: value }))
    const field = (key === 'niche_other_text' ? 'niche' : key) as StepField
    setErrors(({ [field]: _gone, ...rest }) => rest)
    setSendError(null)
  }

  const focusField = (field: StepField) => {
    const box = form.current?.querySelector<HTMLElement>(`[data-field="${field}"]`)
    const target = box?.querySelector<HTMLElement>('input:checked, input:not(:disabled), select:not(:disabled), textarea')
    box?.scrollIntoView({ block: 'center' })
    target?.focus({ preventScroll: true })
  }

  const showErrors = (found: Errors) => {
    setErrors(found)
    setSendError('checkFields')
    focusField(STEPS.find((f) => found[f])!)
  }

  const submit = async () => {
    if (busy.current || !options) return
    const found = allErrors(answers, options)
    if (Object.keys(found).length) { showErrors(found); return }
    STEPS.forEach(stepDone)
    maybeSavePartial()
    busy.current = true
    setSending(true)
    setSendError(null)
    try {
      await partial.current.done // the partial row must exist before it is updated
      const key = await getSiteKey()
      const token = key ? await turnstileToken(key, turnstileHolder.current!).catch(() => { throw new ApiError(403) }) : undefined
      const r = await submitLead({ ...payload(cleanAnswers(answers)), turnstile_token: token })
      emit('form_submit')
      emit(r.result)
      setResult(r)
      setModal(true)
      onModalChange(true)
      onSubmitted()
    } catch (e) {
      if (e instanceof ApiError && e.status === 400) {
        // The team may have changed the lists while the form was open: reload them and point to the answer
        const fresh = await getOptions().catch(() => null)
        if (fresh) setOptions(fresh)
        const stale = fresh ? allErrors(answers, fresh) : {}
        if (Object.keys(stale).length) showErrors(stale)
        else setSendError('submitError')
      } else setSendError(e instanceof ApiError && e.status === 403 ? 'verifyError' : 'submitError')
    } finally {
      busy.current = false
      setSending(false)
    }
  }

  // Enter moves to the next question instead of sending a half filled form
  const onKeyDown = (e: React.KeyboardEvent) => {
    const el = e.target as HTMLElement
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || el.tagName !== 'INPUT') return
    e.preventDefault()
    const current = el.closest<HTMLElement>('[data-field]')?.dataset.field as StepField | undefined
    const next = current && STEPS[STEPS.indexOf(current) + 1]
    if (next && !e.repeat) focusField(next)
  }

  const closeModal = () => { setModal(false); onModalChange(false) }

  return (
    <section ref={section} id="apply" data-inline-cta aria-labelledby="apply-title" className="px-3 py-16 sm:px-8 sm:py-28">
      <div data-card className="mx-auto w-full max-w-2xl rounded-[2rem] border border-cloud bg-white px-5 py-8 shadow-[0_40px_100px_-40px_rgb(17_17_17/0.35)] sm:px-10 sm:py-12">
        <h2 id="apply-title" tabIndex={-1} className="text-[2.1rem] leading-[1.08] outline-none sm:text-5xl">{COPY.form.title}</h2>

        {result ? (
          <div role="status" className="mt-5">
            {result.result === 'qualified' ? (
              <>
                <p className="text-muted">{COPY.result.qualified}</p>
                <button type="button" className="btn-primary mt-6 w-full" onClick={() => { setModal(true); onModalChange(true) }}>{COPY.form.seeResult}</button>
              </>
            ) : <p className="text-muted">{COPY.result.notQualified}</p>}
          </div>
        ) : (
          <form ref={form} noValidate onSubmit={(e) => { e.preventDefault(); void submit() }} onKeyDown={onKeyDown} onFocus={start} className="mt-7 space-y-6">
            {loadFailed && !options && (
              <div role="alert" className="rounded-2xl bg-salmon p-4 text-sm font-medium">
                <p>{COPY.form.loadError}</p>
                <button type="button" className="btn-quiet mt-3 !min-h-11" onClick={loadOptions}>{COPY.form.retry}</button>
              </div>
            )}
            {STEPS.map((field) => {
              const error = errors[field]
              return (
                <div key={field} data-field={field} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) leave(field) }}>
                  <p id={`q-${field}`} className="mb-2 text-[0.95rem] font-semibold">
                    {COPY.form.questions[field].label}{' '}
                    {OPTIONAL.has(field) ? <span className="font-normal text-muted">({COPY.form.optional})</span> : <span aria-hidden="true">*</span>}
                    {!OPTIONAL.has(field) && <span className="sr-only">({COPY.form.required})</span>}
                  </p>
                  <QuestionFields field={field} answers={answers} options={options} set={set} describedBy={error ? `err-${field}` : undefined} invalid={!!error} />
                  {error && <p id={`err-${field}`} className="mt-2 rounded-xl bg-salmon px-3 py-2 text-sm font-medium">{COPY.form.errors[error]}</p>}
                  {field === 'email' && <p className="mt-2 text-xs text-muted">{COPY.form.consent}</p>}
                </div>
              )
            })}
            <div>
              {sendError && <p role="alert" className="mb-3 rounded-xl bg-salmon px-4 py-2.5 text-sm font-medium">{COPY.form[sendError]}</p>}
              <div ref={turnstileHolder} className="flex justify-center" />
              <button type="submit" disabled={sending || !options} className="btn-primary min-h-16 w-full gap-3 !text-lg disabled:cursor-wait disabled:opacity-60">
                {sending ? COPY.form.sending : COPY.form.submit}
                {!sending && <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5 fill-none stroke-ink stroke-[2.5]"><path d="M3 10h13M11 5l5 5-5 5" /></svg>}
              </button>
            </div>
          </form>
        )}
      </div>
      {modal && result && (
        <ResultModal ae={ae} result={result} onClose={closeModal} onBook={() => { emit('calendly_click'); logCalendlyClick(leadId(), normaliseEmail(answers.email)).catch(() => {}) }} />
      )}
    </section>
  )
}
