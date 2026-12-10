import { useRef } from 'react'
import { COPY } from '../config/copy'
import { STATS } from '../config/stats'
import { useGsap } from '../lib/motion'

// One small picture per figure, in the same order as STATS
const ICONS = [
  'M7 5.5v9l8-4.5z',
  'M10 9.5a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM4 16.5c.6-3 3-4.5 6-4.5s5.4 1.5 6 4.5',
  'M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM3 10h14M10 3c-4 4-4 10 0 14M10 3c4 4 4 10 0 14',
  'M4 4h5v5H4zM11 4h5v5h-5zM4 11h5v5H4zM11 11h5v5h-5z',
]

const format = (n: number) => n.toLocaleString('en-GB') // 1000 shows as 1,000

// Fragment B: a soft colour panel rises in, the figures count up quickly then settle,
// and the faded brand name behind them drifts as the page scrolls.
export function ProofStrip() {
  const ref = useRef<HTMLElement>(null)
  useGsap(ref, ({ gsap }, root) => {
    const one = (s: string) => root.querySelector<HTMLElement>(s)
    const all = (s: string) => root.querySelectorAll<HTMLElement>(s)
    const nums = all('[data-count]')

    gsap.from(one('[data-panel]'), {
      y: 80, scale: 0.96, autoAlpha: 0, duration: 1, ease: 'power3.out', clearProps: 'transform',
      scrollTrigger: { trigger: root, start: 'top 90%', once: true },
    })
    gsap.fromTo(one('[data-word]'), { yPercent: 45 }, {
      yPercent: 0, ease: 'none', scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom 55%', scrub: 0.6 },
    })

    const tl = gsap.timeline({ scrollTrigger: { trigger: one('ul'), start: 'top 85%', once: true } })
    tl.from(one('[data-glow]'), { autoAlpha: 0, duration: 1.4, ease: 'power2.out' }, 0)
    tl.from(all('[data-stat]'), { y: 44, autoAlpha: 0, filter: 'blur(10px)', duration: 0.8, stagger: 0.1, ease: 'power3.out', clearProps: 'filter,transform' }, 0)
    tl.from(all('[data-badge]'), { scale: 0, duration: 0.6, stagger: 0.1, ease: 'back.out(2)' }, 0.25)
    nums.forEach((el, i) => {
      const state = { v: 0 }
      el.textContent = '0'
      tl.to(state, { v: Number(el.dataset.count), duration: 1.8, ease: 'power3.out', onUpdate: () => { el.textContent = format(Math.round(state.v)) } }, 0.2 + i * 0.1)
    })
    return () => nums.forEach((el) => { el.textContent = format(Number(el.dataset.count)) })
  })

  return (
    <section ref={ref} aria-labelledby="proof-title" className="mx-auto w-full max-w-[112rem] px-3 pb-16 sm:px-6 sm:pb-28">
      <div data-panel className="relative isolate overflow-hidden rounded-[2rem] bg-white px-2 pt-12 pb-24 shadow-soft sm:px-8 sm:pt-20 sm:pb-44">
        <div data-glow aria-hidden="true" className="stat-glow absolute inset-0 -z-10" />
        <p data-word aria-hidden="true" className="pointer-events-none absolute inset-x-0 -bottom-[0.18em] -z-10 text-center font-display text-[20vw] leading-none font-bold text-ink/[0.06] select-none lg:text-[17rem]">{COPY.logoAlt}</p>
        <h2 id="proof-title" className="h2 text-center">{COPY.proof.heading}</h2>
        <ul className="mt-10 grid grid-cols-2 gap-y-10 sm:mt-16 lg:grid-cols-4">
          {STATS.map((s, i) => (
            <li key={s.label} data-stat className={`border-ink/10 px-2 text-center ${i % 2 ? 'border-l' : ''} ${i === 2 ? 'lg:border-l' : ''}`}>
              <span data-badge aria-hidden="true" className={`${s.tone} inline-grid h-10 w-16 place-items-center rounded-full`}>
                <svg viewBox="0 0 20 20" className="size-5 fill-none stroke-ink stroke-[1.7]" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[i % ICONS.length]} /></svg>
              </span>
              <p className="mt-4 font-display text-[2.5rem] leading-none font-bold tabular-nums min-[390px]:text-5xl sm:text-7xl lg:text-6xl xl:text-7xl">
                <span aria-hidden="true"><span data-count={s.value}>{format(s.value)}</span>{s.suffix}</span>
                <span className="sr-only">{format(s.value)}{s.suffix}</span>
              </p>
              <p className="mt-3 text-base font-medium sm:text-lg">{s.label}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
