/**
 * TourOverlay – Interactive guided tooltip tour
 * Menggunakan getBoundingClientRect() agar tooltip pas di posisi elemen nyata
 */
import { useState, useEffect, useRef, useCallback } from 'react'
import { createPortal } from 'react-dom'

// ── SVG Icons untuk setiap step ───────────────────────────────────────────────
const IconLink = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
    <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
  </svg>
)
const IconMusic = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 18V5l12-2v13"/>
    <circle cx="6" cy="18" r="3"/>
    <circle cx="18" cy="16" r="3"/>
  </svg>
)
const IconZap = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>
  </svg>
)
const IconDownload = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="7 10 12 15 17 10"/>
    <line x1="12" y1="15" x2="12" y2="3"/>
  </svg>
)
const IconSidebar = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="3" width="18" height="18" rx="2"/>
    <line x1="9" y1="3" x2="9" y2="21"/>
  </svg>
)
const IconCheck = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--bg-white)" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
)

const STEPS = [
  { targetId: 'tour-url-input',   Icon: IconLink,     title: 'Paste Link Here',   desc: 'Copy a link from YouTube, TikTok, SoundCloud, or Spotify, then paste it here.', position: 'bottom' },
  { targetId: 'tour-format',      Icon: IconMusic,    title: 'Choose Format',          desc: 'Choose MP3 for audio, MP4 for video, or Artwork for cover images.',    position: 'bottom' },
  { targetId: 'tour-quality',     Icon: IconZap,      title: 'Choose Quality',        desc: '320kbps is the best audio quality. Choose a lower one for a smaller file size.', position: 'bottom' },
  { targetId: 'tour-convert-btn', Icon: IconDownload, title: 'Convert & Download',    desc: 'Press this button to start the convert process and download automatically to your folder.', position: 'top' },
  { targetId: 'tour-sidebar-nav', Icon: IconSidebar,  title: 'Sidebar Navigation',      desc: 'Access History, Files, Audio Tools, Chord Finder, and Settings from this left sidebar.',      position: 'right' },
]

const GAP = 12

export default function TourOverlay({ onClose }) {
  const [step, setStep]               = useState(0)
  const [rect, setRect]               = useState(() => {
    const el = document.getElementById(STEPS[0].targetId)
    return el ? el.getBoundingClientRect() : null
  })
  const [overlayOpen, setOverlayOpen] = useState(true)
  const [visible, setVisible]         = useState(true)
  const tooltipRef                    = useRef(null)

  const measureTarget = useCallback((stepIndex) => {
    const el = document.getElementById(STEPS[stepIndex].targetId)
    if (!el) return null
    return el.getBoundingClientRect()
  }, [])

  // Re-measure on step change
  useEffect(() => {
    const r = measureTarget(step)
    setRect(r)
    setVisible(true)
  }, [step, measureTarget])

  // Re-measure on window resize
  useEffect(() => {
    const handleResize = () => {
      setRect(measureTarget(step))
    }
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [step, measureTarget])

  const current = STEPS[step]
  const isLast  = step === STEPS.length - 1

  const handleNext = () => {
    if (isLast) {
      handleClose()
      return
    }
    setVisible(false)
    setTimeout(() => {
      setStep(s => s + 1)
    }, 110)
  }

  const handleClose = () => {
    setVisible(false)
    setOverlayOpen(false)
    setTimeout(onClose, 180)
  }

  const getTooltipPos = () => {
    if (!rect) return { top: '50%', left: '50%' }
    const tooltipW = 288
    switch (current.position) {
      case 'bottom': return {
        top:  rect.bottom + GAP,
        left: Math.max(8, Math.min(rect.left, window.innerWidth - tooltipW - 8)),
      }
      case 'top': {
        const tooltipH = tooltipRef.current?.offsetHeight || 180
        return {
          top:  rect.top - GAP - tooltipH,
          left: Math.max(8, Math.min(rect.left, window.innerWidth - tooltipW - 8)),
        }
      }
      case 'right': return {
        top:  rect.top,
        left: rect.right + GAP,
      }
      default: return { top: rect.bottom + GAP, left: rect.left }
    }
  }

  const tooltipPos = getTooltipPos()
  const { Icon } = current

  const cutL = rect ? Math.max(0, rect.left - 6) : 0
  const cutT = rect ? Math.max(0, rect.top - 6) : 0
  const cutR = rect ? rect.right + 6 : 0
  const cutB = rect ? rect.bottom + 6 : 0
  const cutW = rect ? rect.width + 12 : 0
  const cutH = rect ? rect.height + 12 : 0

  const blurPaneStyle = {
    position: 'fixed',
    backdropFilter: 'blur(4px)',
    WebkitBackdropFilter: 'blur(4px)',
    background: 'transparent',
    pointerEvents: 'auto',
  }

  return createPortal(
    <div
      className="fixed inset-0 z-[9990] pointer-events-none"
      style={{ transition: 'opacity 0.18s ease', opacity: overlayOpen ? 1 : 0 }}
    >
      {/* 4 simple rectangular blur panes around spotlight (avoids Chromium SVG-mask + backdrop-filter GPU bug) */}
      {rect && (
        <>
          <div onClick={e => e.stopPropagation()} style={{ ...blurPaneStyle, top: 0, left: 0, right: 0, height: cutT }} />
          <div onClick={e => e.stopPropagation()} style={{ ...blurPaneStyle, top: cutB, left: 0, right: 0, bottom: 0 }} />
          <div onClick={e => e.stopPropagation()} style={{ ...blurPaneStyle, top: cutT, left: 0, width: cutL, height: cutH }} />
          <div onClick={e => e.stopPropagation()} style={{ ...blurPaneStyle, top: cutT, left: cutR, right: 0, height: cutH }} />
        </>
      )}

      {/* Rounded dark tint overlay using SVG mask (no backdrop-filter on SVG) */}
      {rect && (
        <svg className="fixed inset-0 w-full h-full pointer-events-none" aria-hidden="true">
          <defs>
            <mask id="tour-dark-mask">
              <rect width="100%" height="100%" fill="white" />
              <rect x={cutL} y={cutT} width={cutW} height={cutH} rx="12" ry="12" fill="black" />
            </mask>
          </defs>
          <rect width="100%" height="100%" fill="rgba(15, 10, 35, 0.45)" mask="url(#tour-dark-mask)" />
        </svg>
      )}

      {/* Highlight border (locked 1:1 with spotlight cutout) */}
      {rect && (
        <div
          className="fixed rounded-xl pointer-events-none"
          style={{
            top: cutT,
            left: cutL,
            width: cutW,
            height: cutH,
            boxShadow: '0 0 0 2px #7C3AED, 0 0 14px rgba(124,58,237,0.28)',
          }}
        />
      )}

      {/* Tooltip card */}
      <div
        ref={tooltipRef}
        className="absolute pointer-events-auto flex flex-col gap-3"
        style={{
          top:       tooltipPos.top,
          left:      tooltipPos.left,
          width:     288,
          borderRadius: 16,
          padding:   16,
          background: 'var(--rgba-255-255-255-0_97)',
          border:    '1px solid rgba(168,85,247,0.2)',
          boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
          transition: visible
            ? 'opacity 0.3s ease, transform 0.35s cubic-bezier(0.34,1.56,0.64,1)'
            : 'opacity 0.2s ease, transform 0.2s ease',
          opacity:   visible ? 1 : 0,
          transform: visible ? 'scale(1) translateY(0)' : 'scale(0.88) translateY(8px)',
        }}
      >
        {/* Step dots */}
        <div className="flex items-center justify-between">
          <div className="flex gap-1">
            {STEPS.map((_, i) => (
              <div
                key={i}
                style={{
                  height: 5,
                  width:  i === step ? 20 : 5,
                  borderRadius: 9999,
                  background: i === step ? '#a855f7' : '#e9d5ff',
                  transition: 'all 0.3s',
                }}
              />
            ))}
          </div>
          <span style={{ fontSize: 10, color: 'var(--text-9ca3af)', fontWeight: 500 }}>
            {step + 1} / {STEPS.length}
          </span>
        </div>

        {/* Content */}
        <div className="flex items-start gap-3">
          <div style={{
            width: 34, height: 34, borderRadius: 10, flexShrink: 0,
            background: 'var(--rgba-124-58-237-0_08)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <Icon />
          </div>
          <div>
            <p style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-1f1547)' }}>{current.title}</p>
            <p style={{ fontSize: 11.5, color: 'var(--text-6b7280)', marginTop: 3, lineHeight: 1.6 }}>{current.desc}</p>
          </div>
        </div>

        {/* Buttons */}
        <div className="flex items-center justify-between pt-1">
          <button
            onClick={handleClose}
            style={{
              padding: '6px 10px', borderRadius: 8,
              border: 'none', fontSize: 12, color: '#6B7280',
              fontWeight: 500, background: 'transparent', cursor: 'pointer',
              transition: 'color 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.color = '#1F1547' }}
            onMouseLeave={e => { e.currentTarget.style.color = '#6B7280' }}
          >
            Skip
          </button>
          <button
            onClick={handleNext}
            style={{
              padding: '7px 16px', borderRadius: 8,
              border: 'none', fontSize: 12, color: '#FFFFFF',
              fontWeight: 600, cursor: 'pointer',
              background: '#7C3AED',
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5,
              transition: 'background 0.15s',
            }}
            onMouseEnter={e => { e.currentTarget.style.background = '#6D28D9' }}
            onMouseLeave={e => { e.currentTarget.style.background = '#7C3AED' }}
          >
            {isLast ? 'Done' : 'Next'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  )
}
