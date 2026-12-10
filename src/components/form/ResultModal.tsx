import { useEffect, useRef } from 'react'
import { COPY } from '../../config/copy'
import type { Ae } from '../../config/ae'
import type { SubmitResponse } from '../../../shared/lead'
import { lockScroll } from '../../lib/smoothScroll'
import { ResultScreen } from './ResultScreen'

/** The pop up that shows the outcome in the middle of the screen. */
export function ResultModal({ ae, result, onBook, onClose }: { ae: Ae; result: SubmitResponse; onBook: () => void; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const qualified = result.result === 'qualified'

  useEffect(() => {
    if (!dialog.current!.open) dialog.current!.showModal()
    lockScroll(true)
    return () => lockScroll(false)
  }, [])

  return (
    <dialog
      ref={dialog} aria-label={COPY.form.title} onClose={onClose} data-lenis-prevent
      // On the not qualified result, a click outside the box also closes it
      onClick={(e) => { if (!qualified && e.target === e.currentTarget) dialog.current?.close() }}
      className={`m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-paper p-0 text-ink backdrop:bg-ink/60 sm:m-auto sm:h-fit sm:max-h-[94dvh] sm:rounded-card ${qualified ? 'sm:w-[min(60rem,94vw)]' : 'sm:w-[36rem]'}`}
    >
      <div className="relative flex h-full flex-col sm:max-h-[94dvh]">
        <div className="flex justify-end px-5 pt-3 sm:px-8 sm:pt-5">
          <button type="button" aria-label={COPY.form.close} onClick={() => dialog.current?.close()} className="relative z-20 grid size-11 cursor-pointer place-items-center rounded-full border border-ink/20 bg-white">
            <svg viewBox="0 0 16 16" aria-hidden="true" className="size-4 stroke-ink stroke-2"><path d="M3 3l10 10M13 3L3 13" /></svg>
          </button>
        </div>
        <div className="flex min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <ResultScreen ae={ae} result={result} onBook={onBook} />
        </div>
      </div>
    </dialog>
  )
}
