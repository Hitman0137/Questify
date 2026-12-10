import { useEffect, useRef } from 'react'
import { Link } from 'react-router-dom'

export default function ReplayNoticeModal({ onConfirm, onCancel }) {
  const startBtnRef = useRef(null)
  const progressLinkRef = useRef(null)

  useEffect(() => {
    if (startBtnRef.current) {
      startBtnRef.current.focus()
    }
  }, [])

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        if (onCancel) {
          onCancel()
        }
        return
      }

      if (event.key === 'Tab') {
        const focusables = [startBtnRef.current, progressLinkRef.current].filter(Boolean)
        if (focusables.length < 2) return

        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
    }
  }, [onCancel])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 transition-opacity motion-reduce:transition-none"
      onClick={(e) => {
        e.stopPropagation()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="replay-modal-title"
        aria-describedby="replay-modal-desc"
        className="arcade-card w-full max-w-md p-gutter-lg sm:p-gutter-xl space-y-gutter-md border border-neon-gold/60 shadow-[0_0_24px_rgba(255,185,95,0.2)]"
      >
        <p className="font-label text-xs uppercase tracking-widest text-neon-gold">
          Quest Already Completed
        </p>

        <h1 id="replay-modal-title" className="font-headline text-2xl sm:text-3xl text-text-primary">
          Replay mode
        </h1>

        <p id="replay-modal-desc" className="font-body text-sm sm:text-base text-text-secondary">
          You have already completed this quest, so no extra XP will be awarded. You can still take
          the quiz to practise, and you can track your progress anytime on the World Map.
        </p>

        <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center gap-3 pt-2">
          <button
            ref={startBtnRef}
            type="button"
            onClick={onConfirm}
            className="min-h-[44px] arcade-btn bg-primary text-on-primary text-xs uppercase px-5 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            Start quiz anyway
          </button>

          <Link
            ref={progressLinkRef}
            to="/learning-path"
            className="inline-flex items-center justify-center min-h-[44px] rounded-md border border-neon-cyan/60 px-5 py-3 font-label text-xs uppercase tracking-wider text-neon-cyan hover:bg-neon-cyan/10 transition-colors motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-neon-cyan focus-visible:ring-offset-2 focus-visible:ring-offset-bg-base"
          >
            View my progress
          </Link>
        </div>
      </div>
    </div>
  )
}
