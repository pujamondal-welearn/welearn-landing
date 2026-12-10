import { useEffect, useRef, useState } from 'react'
import { COPY } from '../config/copy'
import type { Ae } from '../config/ae'
import { useReducedMotion } from '../lib/motion'

/** Muted looping AE video, used in the hero and on the qualified result screen.
 *  The clip has no audio track, so there is no unmute control. Reduced motion shows the poster. */
export function AeVideo({ ae, className = '' }: { ae: Ae; className?: string }) {
  const ref = useRef<HTMLVideoElement>(null)
  const reduced = useReducedMotion()
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    const v = ref.current
    if (!v) return
    v.muted = true
    if (reduced) { v.pause(); v.load() }
    else v.play().catch(() => {})
  }, [reduced])

  return (
    <div className={`relative overflow-hidden bg-cloud ${className}`}>
      <video
        ref={ref}
        className="h-full w-full object-cover object-[50%_22%]"
        src={ae.video} poster={ae.poster} width={1366} height={720}
        muted loop playsInline autoPlay={!reduced} preload="metadata"
        aria-label={COPY.hero.videoLabel}
        onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)}
      />
      <button
        type="button"
        onClick={() => { const v = ref.current!; if (v.paused) v.play(); else v.pause() }}
        aria-label={playing ? COPY.hero.pause : COPY.hero.play}
        className="absolute right-3 bottom-3 grid size-11 cursor-pointer place-items-center rounded-full bg-white/85 text-ink backdrop-blur"
      >
        <svg viewBox="0 0 16 16" className="size-4 fill-current" aria-hidden="true">
          {playing ? <path d="M3 2h3.5v12H3zM9.5 2H13v12H9.5z" /> : <path d="M4 2l10 6-10 6z" />}
        </svg>
      </button>
    </div>
  )
}
