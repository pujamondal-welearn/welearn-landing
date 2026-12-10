import { COPY } from '../config/copy'
import { Logo } from './Logo'

// Fragment A. No video here (it appears only on the qualified result) and no entrance
// animation: this is the first thing painted on a phone.
export function Hero({ onCta }: { onCta: () => void }) {
  return (
    <section id="hero" aria-labelledby="hero-title" className="relative overflow-hidden">
      <img src="/brand/flower.webp" alt="" width={369} height={360} className="pointer-events-none absolute bottom-2 left-3 w-32 opacity-[0.07] sm:bottom-6 sm:left-6 sm:w-72 lg:w-[min(26rem,29vw)]" />
      <img src="/brand/tree.webp" alt="" width={306} height={361} className="pointer-events-none absolute top-4 right-3 w-32 opacity-[0.07] sm:top-12 sm:right-6 sm:w-64 lg:w-[min(22rem,25vw)]" />
      <div className="wrap py-4 sm:py-5"><Logo /></div>
      <div className="wrap relative flex min-h-[calc(86svh-4.5rem)] flex-col items-center justify-center pt-6 pb-20 text-center">
        <h1 id="hero-title" className="max-w-6xl text-[2.9rem] leading-[1.03] sm:text-7xl lg:text-[5.75rem]">{COPY.hero.headline}</h1>
        <p className="mt-6 max-w-3xl text-lg text-muted sm:text-2xl">{COPY.hero.support}</p>
        <button type="button" className="btn-primary mt-8 w-full sm:w-auto" onClick={onCta}>{COPY.cta}</button>
      </div>
    </section>
  )
}
