import { useCallback, useState } from 'react'
import type { Ae } from '../config/ae'
import { CookieBanner } from '../components/CookieBanner'
import { CreatorResults } from '../components/CreatorResults'
import { Footer } from '../components/Footer'
import { Hero } from '../components/Hero'
import { ProofStrip } from '../components/ProofStrip'
import { StickyCta } from '../components/StickyCta'
import { WhoFor } from '../components/WhoFor'
import { ApplyForm } from '../components/form/ApplyForm'
import { readConsent } from '../lib/consent'
import { scrollToElement, useSmoothScroll } from '../lib/smoothScroll'

export function Landing({ ae }: { ae: Ae }) {
  const [resultOpen, setResultOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const [askCookies, setAskCookies] = useState(() => !readConsent())
  const goToForm = useCallback(() => scrollToElement('apply', 'apply-title'), [])
  useSmoothScroll()

  return (
    <>
      <main>
        <Hero onCta={goToForm} />
        <ProofStrip />
        <CreatorResults />
        <WhoFor />
        <ApplyForm ae={ae} onModalChange={setResultOpen} onSubmitted={() => setSubmitted(true)} />
      </main>
      {/* The footer keeps room below its text so the bottom dock never covers it */}
      <Footer cookieOpen={askCookies} />
      {/* Cookie banner and sticky button share one dock so they never overlap */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex flex-col items-start gap-2 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {askCookies && !resultOpen && <CookieBanner onDone={() => setAskCookies(false)} />}
        <StickyCta hidden={resultOpen || submitted} onCta={goToForm} />
      </div>
    </>
  )
}
