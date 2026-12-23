/**
 * TitleBar – macOS-style traffic light buttons + drag region
 */
import { useState, useRef, useEffect } from 'react'
import HelpDropdown  from './HelpDropdown'
import BugReportModal from './BugReportModal'
import TourOverlay   from './TourOverlay'

export default function TitleBar({ onNavigate, splashDone }) {
  const [showHelp, setShowHelp]     = useState(false)
  const [showBug, setShowBug]       = useState(false)
  const [showTour, setShowTour]     = useState(false)
  const helpBtnRef = useRef(null)
  const autoTriggeredRef = useRef(false)

  // Auto-show tour once on first launch after install
  useEffect(() => {
    if (!splashDone || autoTriggeredRef.current) return
    autoTriggeredRef.current = true
    try {
      if (!localStorage.getItem('mf_tour_seen')) {
        onNavigate('convert')
        const t = setTimeout(() => setShowTour(true), 350)
        return () => clearTimeout(t)
      }
    } catch (_) {}
  }, [splashDone, onNavigate])

  const handleCloseTour = () => {
    try { localStorage.setItem('mf_tour_seen', '1') } catch (_) {}
    setShowTour(false)
  }

  // ── FIX: navigate ke Convert dulu, baru tampilkan tour setelah render ──
  const handleStartTour = () => {
    onNavigate('convert')
    setTimeout(() => setShowTour(true), 150)
  }

  return (
    <div className="drag-region flex items-center justify-between px-6 py-4 absolute top-0 left-0 right-0 z-50">
      {/* Traffic lights */}
      <div className="no-drag flex items-center gap-2 pl-3">
        {/* Red */}
        <button
          onClick={() => window.api.closeWindow()}
          className="w-3.5 h-3.5 rounded-full bg-[#FF5F57] hover:brightness-90 transition-all
                     shadow-sm flex items-center justify-center group"
          title="Close"
        >
          <span className="opacity-0 group-hover:opacity-100 text-[#8B0000] text-[8px] font-bold leading-none select-none">
            ✕
          </span>
        </button>

        {/* Yellow */}
        <button
          onClick={() => window.api.minimize()}
          className="w-3.5 h-3.5 rounded-full bg-[#FFBD2E] hover:brightness-90 transition-all
                     shadow-sm flex items-center justify-center group"
          title="Minimize"
        >
          <span className="opacity-0 group-hover:opacity-100 text-[#856000] text-[8px] font-bold leading-none select-none">
            −
          </span>
        </button>

        {/* Green */}
        <button
          onClick={() => window.api.maximize()}
          className="w-3.5 h-3.5 rounded-full bg-[#28C840] hover:brightness-90 transition-all
                     shadow-sm flex items-center justify-center group"
          title="Maximize"
        >
          <span className="opacity-0 group-hover:opacity-100 text-[#006500] text-[8px] font-bold leading-none select-none">
            +
          </span>
        </button>
      </div>

      {/* Right icons */}
      <div className="no-drag flex items-center gap-2">

        {/* Tombol Search */}
        <button
          onClick={() => onNavigate('ai-search')}
          className="w-8 h-8 rounded-full flex items-center justify-center
                     hover:bg-white/60 transition text-gray-400 hover:text-gray-600"
          title="Search (YouTube/SoundCloud)"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
            <circle cx="11" cy="11" r="7"/>
            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
            <path d="M11 8a3 3 0 0 1 3 3" strokeLinecap="round"/>
          </svg>
        </button>

        {/* Tombol ? dengan dropdown */}
        <div className="relative">
          <button
            ref={helpBtnRef}
            onClick={() => setShowHelp(v => !v)}
            className="w-8 h-8 rounded-full flex items-center justify-center
                       hover:bg-white/60 transition text-gray-400 hover:text-gray-600"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10"/>
              <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </button>

          {showHelp && (
            <HelpDropdown
              triggerRef={helpBtnRef}
              onStartTour={() => { handleStartTour(); setShowHelp(false) }}
              onReportBug={() => setShowBug(true)}
              onClose={() => setShowHelp(false)}
            />
          )}
        </div>

        {/* Tombol Settings */}
        <button
          onClick={() => onNavigate('settings')}
          className="w-8 h-8 rounded-full flex items-center justify-center
                           hover:bg-white/60 transition text-gray-400 hover:text-gray-600">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="3"/>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
        </button>
      </div>

      {/* Bug Report Modal */}
      {showBug && <BugReportModal onClose={() => setShowBug(false)} />}

      {/* Tour Overlay */}
      {showTour && <TourOverlay onClose={handleCloseTour} />}
    </div>
  )
}