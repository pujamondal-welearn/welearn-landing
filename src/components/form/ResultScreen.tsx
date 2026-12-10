import { useEffect, useRef } from 'react'
import confetti from 'canvas-confetti'
import { COPY } from '../../config/copy'
import type { Ae } from '../../config/ae'
import type { SubmitResponse } from '../../../shared/lead'
import { AeVideo } from '../AeVideo'
import { useReducedMotion } from '../../lib/motion'

function openInNewTab(url: string) {
  const tab = window.open(url, '_blank')
  if (tab) tab.opener = null
  else window.location.assign(url) // some in app browsers block new tabs
}

// Fragment L: one screen, shown only after all 12 answers have been sent.
export function ResultScreen({ ae, result, onBook }: { ae: Ae; result: SubmitResponse; onBook: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const title = useRef<HTMLHeadingElement>(null)
  const reduced = useReducedMotion()
  const qualified = result.result === 'qualified'

  useEffect(() => { title.current?.focus() }, [])

  useEffect(() => {
    if (!qualified || reduced || !canvas.current) return
    // The canvas lives inside the dialog so it draws above it. No worker keeps the security policy strict.
    const fire = confetti.create(canvas.current, { resize: true, useWorker: false })
    const colors = ['#FE83BB', '#EAC5FA', '#FF9E9C', '#B7EE8F', '#111111']
    const burst = (x: number, angle: number) => fire({ particleCount: 80, spread: 70, startVelocity: 42, angle, origin: { x, y: 0.75 }, colors })
    burst(0.1, 65); burst(0.9, 115)
    const again = window.setTimeout(() => { burst(0.3, 80); burst(0.7, 100) }, 350)
    return () => { window.clearTimeout(again); fire.reset() }
  }, [qualified, reduced])

  if (result.result === 'not_qualified') {
    // No links or video on this screen. The pop up around it has only a small close icon.
    return (
      <div role="status" className="m-auto max-w-md px-6 py-14 text-center sm:px-10">
        <img src="/brand/mark.webp" alt="" width={104} height={180} className="mx-auto h-24 w-auto" />
        <h2 ref={title} tabIndex={-1} className="mt-7 text-2xl leading-tight outline-none sm:text-3xl">{COPY.result.notQualified}</h2>
      </div>
    )
  }

  return (
    <div className="m-auto w-full px-5 pt-2 pb-8 sm:px-10 sm:pb-10">
      <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 h-full w-full" />
      <div className="text-center">
        <h2 ref={title} tabIndex={-1} className="mx-auto max-w-xl text-[1.75rem] leading-[1.12] outline-none sm:text-4xl">{COPY.result.qualified}</h2>
      </div>
      <div className="mt-6 grid items-center gap-5 md:grid-cols-[1.5fr_1fr] md:gap-8">
        <AeVideo ae={ae} className="aspect-video w-full rounded-card" />
        <div className="text-center">
          {/* A button, not a link: the address holds the visitor's name and email, and analytics
              tools automatically record the addresses of links that people click. */}
          <button type="button" onClick={() => { onBook(); openInNewTab(result.calendly_url) }} className="btn-primary w-full">
            {COPY.result.book}<span className="sr-only"> ({COPY.result.newTab})</span>
          </button>
        </div>
      </div>
    </div>
  )
}
