import { useState } from 'react'
import { COPY } from '../config/copy'
import { PRIVACY } from '../config/privacy'
import { readConsent, saveConsent } from '../lib/consent'
import { clearAnalyticsCookies, startAnalytics } from '../lib/analytics'

/** Lets a visitor change or withdraw their cookie choice. Shown on the privacy page. */
export function CookieChoice() {
  const [choice, setChoice] = useState(readConsent)
  const choose = (v: 'accepted' | 'declined') => {
    const wasAccepted = readConsent() === 'accepted'
    saveConsent(v)
    setChoice(v)
    if (v === 'accepted') startAnalytics()
    else if (wasAccepted) { clearAnalyticsCookies(); window.location.reload() } // reload unloads the tags
  }
  return (
    <div className="mt-5 rounded-card border border-cloud bg-white p-5">
      <p role="status" className="text-sm font-medium">{PRIVACY.choice[choice ?? 'none']}</p>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:max-w-xs">
        <button type="button" aria-pressed={choice === 'declined'} className="btn-quiet !min-h-11 !px-4 !text-sm aria-pressed:!bg-mint" onClick={() => choose('declined')}>{COPY.cookie.decline}</button>
        <button type="button" aria-pressed={choice === 'accepted'} className="btn-quiet !min-h-11 !px-4 !text-sm aria-pressed:!bg-mint" onClick={() => choose('accepted')}>{COPY.cookie.accept}</button>
      </div>
    </div>
  )
}
