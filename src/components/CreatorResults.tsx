import { useRef } from 'react'
import { COPY } from '../config/copy'
import { CREATORS } from '../config/creators'
import { useGsap } from '../lib/motion'

// Fragment D. Primary effect: a pinned sideways gallery on a gentle curve, where each card
// flattens as it reaches the centre. Secondary effect: each image is unmasked and scales down.
export function CreatorResults() {
  const ref = useRef<HTMLElement>(null)

  useGsap(ref, ({ gsap }, root) => {
    const stage = root.querySelector<HTMLElement>('[data-stage]')!
    const track = root.querySelector<HTMLElement>('.gallery-track')!
    const cards = Array.from(root.querySelectorAll<HTMLElement>('.gallery-card'))
    stage.classList.add('is-pinned')

    let centres: number[] = []
    const distance = () => Math.max(0, track.scrollWidth - window.innerWidth)
    const measure = () => { centres = cards.map((c) => c.offsetLeft + c.offsetWidth / 2) }
    const curve = () => {
      const x = Number(gsap.getProperty(track, 'x'))
      const half = window.innerWidth / 2
      cards.forEach((card, i) => {
        const d = gsap.utils.clamp(-1.4, 1.4, (centres[i] + x - half) / Math.max(half, card.offsetWidth))
        gsap.set(card, { rotationY: -22 * d, rotation: 4 * d, y: 34 * d * d, scale: 1 - 0.07 * Math.abs(d) })
      })
    }

    measure()
    const slide = gsap.to(track, {
      x: () => -distance(), ease: 'none', onUpdate: curve,
      scrollTrigger: {
        trigger: stage, start: 'top top', end: () => `+=${distance()}`, pin: true, scrub: 0.6,
        invalidateOnRefresh: true, anticipatePin: 1,
        onRefresh: () => { measure(); curve() },
      },
    })
    curve()

    cards.forEach((card) => {
      const mask = card.querySelector('[data-mask]')
      const img = card.querySelector('img')
      const startsVisible = card.offsetLeft < window.innerWidth
      const trigger = startsVisible
        ? { trigger: stage, start: 'top 70%', once: true }
        : { trigger: card, containerAnimation: slide, start: 'left 96%', once: true }
      gsap.timeline({ scrollTrigger: trigger })
        .fromTo(mask, { clipPath: 'inset(100% 0% 0% 0% round 1.5rem)' }, { clipPath: 'inset(0% 0% 0% 0% round 1.5rem)', duration: 0.9, ease: 'power3.inOut' })
        .fromTo(img, { scale: 1.35 }, { scale: 1, duration: 1.2, ease: 'power3.out' }, 0)
    })

    return () => stage.classList.remove('is-pinned')
  })

  return (
    <section ref={ref} aria-labelledby="creators-title" className="gallery-section">
      <div data-stage className="bg-ink py-16 text-paper sm:py-24 [&.is-pinned]:py-0">
        <div className="wrap text-center">
          <span className="pill bg-lavender !px-6 !py-2 !text-sm text-ink sm:!text-base">{COPY.creators.pill}</span>
          <h2 id="creators-title" className="mx-auto mt-4 max-w-5xl text-[2.5rem] leading-[1.06] sm:text-6xl lg:text-7xl">{COPY.creators.heading}</h2>
        </div>
        <div className="gallery-viewport wrap mt-7 sm:mt-10">
          <ul className="gallery-track">
            {CREATORS.map((c) => (
              <li key={c.image} className="gallery-card">
                <figure className="relative">
                  <div data-mask className="relative aspect-2/3 overflow-hidden rounded-card bg-neutral-800">
                    <img
                      src={c.image} srcSet={`${c.imageSmall} 480w, ${c.image} 800w`}
                      sizes="(min-width: 900px) 360px, 72vw" width={800} height={1200}
                      alt={c.alt} loading="lazy" decoding="async" className="h-full w-full object-cover"
                    />
                    {c.isPlaceholder && <span className="pill absolute top-2 left-2 bg-paper !px-3 !py-1 text-ink sm:top-3 sm:left-3">{COPY.creators.sampleTag}</span>}
                  </div>
                  <figcaption className="gallery-caption">
                    <p className="font-display text-base leading-tight font-bold sm:text-lg">{c.name}</p>
                    <p className="text-xs opacity-75 sm:text-sm">{c.niche}</p>
                    <p className="mt-1.5 inline-block rounded-xl bg-mint px-2.5 py-1 text-[0.7rem] leading-snug font-medium text-ink sm:text-xs">{c.result}</p>
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
