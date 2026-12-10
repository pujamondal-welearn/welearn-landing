import { useRef } from 'react'
import { COPY } from '../config/copy'
import { useGsap } from '../lib/motion'

// Fragment G: the page lifts away to uncover a dark footer. Its contents travel slower
// than the page, and the brand name fills the full width. No links.
export function Footer({ cookieOpen }: { cookieOpen: boolean }) {
  const ref = useRef<HTMLElement>(null)
  useGsap(ref, ({ gsap, ScrollTrigger }, root) => {
    gsap.fromTo(root.querySelector('[data-curtain]'), { yPercent: -45 }, {
      yPercent: 0, ease: 'none',
      scrollTrigger: { trigger: root, start: 'top bottom', end: 'bottom bottom', scrub: true, refreshPriority: -1 },
    })
    // Anything above can change height (form, cookie banner), so measure again when it does
    let height = document.body.offsetHeight
    let timer = 0
    const watch = new ResizeObserver(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (document.body.offsetHeight === height) return
        height = document.body.offsetHeight
        ScrollTrigger.refresh()
      }, 200)
    })
    watch.observe(document.body)
    return () => { watch.disconnect(); window.clearTimeout(timer) }
  })

  return (
    <footer ref={ref} className="relative overflow-hidden bg-ink text-paper">
      <div data-curtain className={`wrap flex min-h-[70svh] max-w-none flex-col justify-between pt-12 sm:min-h-[88svh] sm:pt-16 ${cookieOpen ? 'pb-52 sm:pb-44' : 'pb-28 sm:pb-8'}`}>
        <img src="/brand/flower.webp" alt="" width={369} height={360} loading="lazy" className="w-20 invert sm:w-32" />
        <div>
          <svg viewBox="0 0 1000 205" aria-hidden="true" className="block w-full fill-paper">
            <text x="0" y="200" textLength="1000" lengthAdjust="spacingAndGlyphs" className="footer-wordmark">{COPY.logoAlt}</text>
          </svg>
          <p className="mt-8 border-t border-paper/25 pt-6 text-sm text-paper/75">{COPY.footer.rights}</p>
        </div>
      </div>
    </footer>
  )
}
