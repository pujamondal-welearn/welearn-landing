import { COPY } from '../config/copy'
import { saveConsent } from '../lib/consent'
import { startAnalytics } from '../lib/analytics'

// Fragment H. Analytics loads only after Accept.
export function CookieBanner({ onDone }: { onDone: () => void }) {
  const choose = (v: 'accepted' | 'declined') => { saveConsent(v); if (v === 'accepted') startAnalytics(); onDone() }
  return (
    <div role="region" aria-label={COPY.cookie.label} className="pointer-events-auto w-full rounded-3xl border border-cloud bg-white flex items-center gap-2 p-2.5 shadow-soft sm:block sm:max-w-xs sm:p-4">
      <p className="flex-1 pl-1 text-[0.7rem] leading-snug sm:pl-0 sm:text-sm">{COPY.cookie.text}</p>
      <div className="flex shrink-0 gap-1.5 sm:mt-2 sm:grid sm:grid-cols-2 sm:gap-2">
        <button type="button" className="btn-quiet !min-h-10 !px-3.5 !text-[0.8rem] sm:!text-sm" onClick={() => choose('declined')}>{COPY.cookie.decline}</button>
        <button type="button" className="btn-quiet !min-h-10 !px-3.5 !text-[0.8rem] sm:!text-sm" onClick={() => choose('accepted')}>{COPY.cookie.accept}</button>
      </div>
    </div>
  )
}
