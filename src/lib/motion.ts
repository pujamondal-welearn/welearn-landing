import { useEffect, useState } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

export function useReducedMotion() {
  const [reduced, set] = useState(() => window.matchMedia(QUERY).matches)
  useEffect(() => {
    const m = window.matchMedia(QUERY)
    const on = () => set(m.matches)
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return reduced
}

// GSAP and Lenis are loaded after first paint so they never delay the hero.
export async function loadGsap() {
  const [{ gsap }, { ScrollTrigger }] = await Promise.all([import('gsap'), import('gsap/ScrollTrigger')])
  gsap.registerPlugin(ScrollTrigger)
  return { gsap, ScrollTrigger }
}

type Gsap = Awaited<ReturnType<typeof loadGsap>>

/** Runs `setup` inside a gsap context, skipped for reduced motion, reverted on unmount. */
export function useGsap(
  ref: React.RefObject<HTMLElement | null>,
  setup: (g: Gsap, root: HTMLElement) => void | (() => void),
) {
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced) return
    let dead = false
    let revert: (() => void) | undefined
    loadGsap().then((g) => {
      const root = ref.current
      if (dead || !root) return
      let cleanup: void | (() => void)
      const ctx = g.gsap.context(() => { cleanup = setup(g, root) }, root)
      revert = () => { cleanup?.(); ctx.revert() }
      g.ScrollTrigger.sort()
      g.ScrollTrigger.refresh()
    })
    return () => { dead = true; revert?.() }
    // setup is stable per component
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reduced])
}

/** Light entrance used across sections: elements marked data-reveal sharpen and rise into place. */
export function reveal({ gsap }: Gsap, root: HTMLElement) {
  root.querySelectorAll<HTMLElement>('[data-reveal]').forEach((el, i) => {
    gsap.from(el, {
      y: 36, autoAlpha: 0, filter: 'blur(8px)', duration: 0.8, ease: 'power3.out',
      delay: Number(el.dataset.reveal || 0) * 0.12 + (i % 1),
      clearProps: 'filter,transform',
      scrollTrigger: { trigger: el, start: 'top 90%', once: true },
    })
  })
}
