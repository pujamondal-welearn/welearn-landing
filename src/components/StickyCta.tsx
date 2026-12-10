import { useEffect, useState } from 'react'
import { COPY } from '../config/copy'

// Fragment I: mobile only, appears once the hero has scrolled away.
export function StickyCta({ hidden, onCta }: { hidden: boolean; onCta: () => void }) {
  const [past, setPast] = useState(false)
  const [covered, setCovered] = useState(false)
  useEffect(() => {
    const hero = document.getElementById('hero')
    if (!hero) return
    const io = new IntersectionObserver(([e]) => setPast(!e.isIntersecting && e.boundingClientRect.top < 0))
    io.observe(hero)
    // Step aside whenever a section's own button is on screen, so there are never two at once
    const visible = new Set<Element>()
    const inline = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? visible.add(e.target) : visible.delete(e.target)))
      setCovered(visible.size > 0)
    })
    document.querySelectorAll('[data-inline-cta]').forEach((el) => inline.observe(el))
    return () => { io.disconnect(); inline.disconnect() }
  }, [])
  if (hidden || covered || !past) return null
  return <button type="button" className="btn-primary pointer-events-auto w-full sm:hidden" onClick={onCta}>{COPY.cta}</button>
}
