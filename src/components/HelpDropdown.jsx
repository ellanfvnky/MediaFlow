/**
 * HelpDropdown – Dropdown dari tombol ?
 * Pilihan: Start Tour / Report Bug
 */
import { useEffect, useRef } from 'react'

export default function HelpDropdown({ onStartTour, onReportBug, onClose, triggerRef }) {
  const ref = useRef(null)

  useEffect(() => {
    const handler = e => {
      if (triggerRef?.current?.contains(e.target)) return
      if (ref.current && !ref.current.contains(e.target)) onClose()
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [onClose, triggerRef])

  return (
    <div
      ref={ref}
      className="absolute right-0 top-10 w-56 rounded-2xl shadow-xl overflow-hidden z-[998]"
      style={{
        background: 'var(--rgba-255-255-255-0_97)',
        border: '1px solid rgba(168,85,247,0.15)',
        backdropFilter: 'blur(12px)'
      }}
    >
      {/* Header */}
      <div className="px-4 py-2.5 border-b border-gray-100">
        <p className="text-[10px] font-semibold text-gray-400 uppercase tracking-widest">Help & Support</p>
      </div>

      {/* Menu items */}
      <div className="p-1.5 flex flex-col gap-0.5">

        {/* Start Tour */}
        <button
          onClick={() => { onStartTour(); onClose() }}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left
                     hover:bg-purple-50 transition group"
        >
          <span className="w-7 h-7 rounded-lg bg-purple-100 flex items-center justify-center group-hover:bg-purple-200 transition">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10"/>
              <polyline points="12 8 16 12 12 16"/>
              <line x1="8" y1="12" x2="16" y2="12"/>
            </svg>
          </span>
          <div>
            <p className="text-sm font-semibold text-gray-700">Start Tour</p>
            <p className="text-[10px] text-gray-400">App usage guide</p>
          </div>
        </button>

        {/* Report a Bug */}
        <button
          onClick={() => { onReportBug(); onClose() }}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left
                     hover:bg-red-50 transition group"
        >
          <span className="w-7 h-7 rounded-lg bg-orange-100 flex items-center justify-center group-hover:bg-orange-200 transition">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
              <line x1="12" y1="9" x2="12" y2="13"/>
              <line x1="12" y1="17" x2="12.01" y2="17"/>
            </svg>
          </span>
          <div>
            <p className="text-sm font-semibold text-gray-700">Report a Bug</p>
            <p className="text-[10px] text-gray-400">Report an issue to developer</p>
          </div>
        </button>

      </div>
    </div>
  )
}