import { useEffect } from 'react'
import type Lenis from 'lenis'
import { loadGsap, useReducedMotion } from './motion'

let instance: Lenis | null = null

export function useSmoothScroll() {
  const reduced = useReducedMotion()
  useEffect(() => {
    if (reduced) return
    let dead = false
    let stop: (() => void) | undefined
    Promise.all([import('lenis'), loadGsap()]).then(([{ default: L }, { gsap, ScrollTrigger }]) => {
      if (dead) return
      const lenis = new L()
      instance = lenis
      lenis.on('scroll', ScrollTrigger.update)
      const tick = (t: number) => lenis.raf(t * 1000)
      gsap.ticker.add(tick)
      stop = () => { gsap.ticker.remove(tick); lenis.destroy(); instance = null }
    })
    return () => { dead = true; stop?.() }
  }, [reduced])
}

export function lockScroll(locked: boolean) {
  document.documentElement.style.overflow = locked ? 'hidden' : ''
  if (locked) instance?.stop()
  else instance?.start()
}

/** Scrolls to a section, then moves keyboard focus to its heading. */
export function scrollToElement(id: string, focusId: string) {
  const el = document.getElementById(id)
  if (!el) return
  const focus = () => document.getElementById(focusId)?.focus({ preventScroll: true })
  if (instance) instance.scrollTo(el, { duration: 1.2, onComplete: focus })
  else { el.scrollIntoView(); focus() }
}
