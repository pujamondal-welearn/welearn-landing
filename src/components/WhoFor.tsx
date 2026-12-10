import { useRef } from 'react'
import { COPY } from '../config/copy'
import { reveal, useGsap } from '../lib/motion'

const TONES = ['bg-lavender', 'bg-pink', 'bg-mint', 'bg-salmon']

// Fragment C
export function WhoFor() {
  const ref = useRef<HTMLElement>(null)
  useGsap(ref, reveal)
  return (
    <section ref={ref} aria-labelledby="who-title" className="wrap max-w-7xl py-14 sm:py-24">
      <div data-reveal className="text-center">
        <span className="pill bg-mint">{COPY.who.pill}</span>
        <h2 id="who-title" className="h2 mt-4">{COPY.who.heading}</h2>
      </div>
      <ul className="mt-9 grid gap-4 sm:mt-14 md:grid-cols-3 lg:gap-6">
        {COPY.who.cards.map((c, i) => (
          <li key={c.title} data-reveal={i % 4} className="rounded-[2rem] bg-white p-8 shadow-soft md:p-7 lg:p-11">
            <span aria-hidden="true" className={`${TONES[i % TONES.length]} grid size-14 place-items-center rounded-full lg:size-16`}>
              <svg viewBox="0 0 20 20" className="size-6 lg:size-7 fill-none stroke-ink stroke-[2.5]"><path d="M4 10.5l4 4 8-9" /></svg>
            </span>
            <h3 className="mt-7 text-2xl leading-tight lg:mt-9 lg:text-[2rem]">{c.title}</h3>
            <p className="mt-3 text-lg text-muted lg:text-xl">{c.body}</p>
          </li>
        ))}
      </ul>
    </section>
  )
}
