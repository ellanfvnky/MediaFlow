/**
 * MediaFlow - UpdateModal
 * In-app auto-update modal with download progress & Restart & Install.
 */
import { useState } from 'react'

function formatMB(bytes) {
  if (!bytes || bytes <= 0) return '0 MB'
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function formatSpeed(bps) {
  if (!bps || bps <= 0) return ''
  const mbps = bps / (1024 * 1024)
  return mbps >= 1 ? `${mbps.toFixed(1)} MB/s` : `${Math.round(bps / 1024)} KB/s`
}

export default function UpdateModal({
  version,
  notes,
  status = 'available', // 'available' | 'downloading' | 'downloaded' | 'error'
  percent = 0,
  bytesPerSecond = 0,
  transferred = 0,
  total = 0,
  error = '',
  canAutoUpdate = true,
  onLater,
  onUpdate,
  onInstall,
  onFallback,
}) {
  const [dontShow, setDontShow] = useState(false)

  const changelogItems = notes
    ? notes.split('|').map(s => s.trim()).filter(Boolean)
    : ['Bug fixes and stability improvements']

  const isDownloading = status === 'downloading'
  const isDownloaded  = status === 'downloaded'
  const isError       = status === 'error'

  const headerTitle = isDownloaded
    ? 'Update Ready'
    : isDownloading
    ? 'Downloading Update'
    : isError
    ? 'Update Failed'
    : 'Update Available'

  const headerSub = isDownloaded
    ? 'The update has been downloaded and is ready to install.'
    : isDownloading
    ? 'Please wait while MediaFlow downloads the latest version.'
    : isError
    ? (error || 'Could not download automatically. You can download it manually.')
    : 'A new version is available and ready to install.'

  return (
    <>
      <div style={{
        position: 'fixed', inset: 0, zIndex: 9000,
        background: 'var(--rgba-15-10-40-0_45)',
        backdropFilter: 'blur(6px)',
        WebkitBackdropFilter: 'blur(6px)',
      }} />

      <div style={{
        position: 'fixed', inset: 0, zIndex: 9001,
        display: 'flex', alignItems: 'center', justifyContent: 'center',
      }}>
        <div style={{
          width: 392,
          borderRadius: 24,
          overflow: 'hidden',
          background: 'var(--bg-white)',
          boxShadow: '0 32px 80px rgba(109,40,217,0.22), 0 4px 20px rgba(0,0,0,0.12)',
          animation: 'modalIn 0.25s cubic-bezier(0.34,1.56,0.64,1) forwards',
        }}>

          {/* Top header */}
          <div style={{
            background: isDownloaded
              ? 'linear-gradient(160deg, #ecfdf5 0%, #d1fae5 100%)'
              : 'linear-gradient(160deg, #ede8ff 0%, #ddd4f8 50%, #d4c8f5 100%)',
            padding: '32px 28px 24px',
            display: 'flex', flexDirection: 'column', alignItems: 'center',
            position: 'relative', overflow: 'hidden',
          }}>
            <div style={{ position: 'relative', marginBottom: 16 }}>
              <div style={{
                width: 74, height: 74, borderRadius: 20,
                background: 'var(--bg-white)',
                boxShadow: '0 8px 28px rgba(124,58,237,0.14)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
              }}>
                <img src="./logo.png" alt="MediaFlow"
                     style={{ width: 50, height: 50, objectFit: 'contain' }}
                     onError={e => { e.target.style.display = 'none' }} />
              </div>
              <div style={{
                position: 'absolute', bottom: -5, right: -5,
                width: 26, height: 26, borderRadius: '50%',
                background: isDownloaded
                  ? 'linear-gradient(135deg, #10B981, #059669)'
                  : 'linear-gradient(135deg, #7C3AED, #6D28D9)',
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                boxShadow: isDownloaded ? '0 3px 10px rgba(16,185,129,0.4)' : '0 3px 10px rgba(109,40,217,0.45)',
                border: '2.5px solid white',
              }}>
                {isDownloaded ? (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                ) : (
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="12" y1="19" x2="12" y2="5" />
                    <polyline points="5 12 12 5 19 12" />
                  </svg>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 8 }}>
              <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#1a0f3c', letterSpacing: '-0.02em' }}>
                {headerTitle}
              </h2>
              {version && (
                <span style={{
                  padding: '3px 10px', borderRadius: 99,
                  background: 'rgba(0,0,0,0.08)',
                  color: '#374151', fontSize: 12, fontWeight: 700,
                }}>
                  v{String(version).replace(/^v/i, '')}
                </span>
              )}
            </div>

            <p style={{ margin: 0, fontSize: 12.5, color: '#4B5563', textAlign: 'center', lineHeight: 1.55 }}>
              {headerSub}
            </p>
          </div>

          {/* Body */}
          <div style={{ padding: '18px 20px 22px', background: 'var(--bg-f8f7ff)' }}>

            {/* Progress bar when downloading */}
            {isDownloading && (
              <div style={{
                background: 'var(--bg-white)',
                borderRadius: 14,
                padding: '14px 16px',
                border: '1px solid rgba(229,221,255,0.65)',
                marginBottom: 16,
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <span style={{ fontSize: 12.5, fontWeight: 700, color: '#7C3AED' }}>{percent}%</span>
                  <span style={{ fontSize: 11.5, color: 'var(--text-6b7280)', fontFamily: 'monospace' }}>
                    {total > 0 ? `${formatMB(transferred)} / ${formatMB(total)}` : 'Connecting...'}
                    {bytesPerSecond > 0 ? ` · ${formatSpeed(bytesPerSecond)}` : ''}
                  </span>
                </div>
                <div style={{ width: '100%', height: 8, borderRadius: 99, background: 'rgba(124,58,237,0.12)', overflow: 'hidden' }}>
                  <div style={{
                    width: `${Math.max(4, Math.min(100, percent))}%`,
                    height: '100%',
                    borderRadius: 99,
                    background: 'linear-gradient(90deg, #7C3AED, #A78BFA)',
                    transition: 'width 0.25s ease',
                  }} />
                </div>
              </div>
            )}

            {/* Changelog card */}
            {!isDownloading && (
              <div style={{
                background: 'var(--bg-white)',
                borderRadius: 16,
                padding: '15px 17px',
                boxShadow: '0 2px 12px rgba(124,58,237,0.06)',
                border: '1px solid rgba(229,221,255,0.6)',
                marginBottom: 16,
              }}>
                <p style={{ margin: '0 0 11px', fontSize: 12.5, fontWeight: 700, color: '#7C3AED' }}>
                  What's New in v{String(version || '').replace(/^v/i, '')}
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                  {changelogItems.map((item, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 9 }}>
                      <div style={{
                        width: 18, height: 18, borderRadius: '50%', flexShrink: 0, marginTop: 1,
                        background: '#7C3AED',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        <svg width="9" height="9" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      </div>
                      <span style={{ fontSize: 12.5, color: 'var(--text-374151)', lineHeight: 1.4 }}>{item}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Don't show again checkbox (only on initial available prompt) */}
            {status === 'available' && (
              <label style={{
                display: 'flex', alignItems: 'center', gap: 8,
                cursor: 'pointer', marginBottom: 16, userSelect: 'none',
              }}>
                <div
                  onClick={() => setDontShow(v => !v)}
                  style={{
                    width: 16, height: 16, borderRadius: 4, flexShrink: 0,
                    border: dontShow ? '2px solid #7C3AED' : '2px solid #D1D5DB',
                    background: dontShow ? '#7C3AED' : 'var(--bg-white)',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    transition: 'all 0.13s', cursor: 'pointer',
                  }}
                >
                  {dontShow && (
                    <svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
                <span style={{ fontSize: 12, color: 'var(--text-6b7280)' }}>
                  Don't show again this week
                </span>
              </label>
            )}

            {/* Action buttons */}
            <div style={{ display: 'flex', gap: 10 }}>
              <button
                onClick={() => onLater(dontShow)}
                style={{
                  flex: 1, padding: '12px 0', borderRadius: 12,
                  border: '1.5px solid #E5E7EB', background: 'var(--bg-white)',
                  cursor: 'pointer', fontSize: 13, fontWeight: 600, color: 'var(--text-374151)',
                  transition: 'background 0.13s',
                }}
              >
                {isDownloading ? 'Hide' : isDownloaded ? 'Install on Quit' : 'Maybe Later'}
              </button>

              {isDownloaded ? (
                <button
                  onClick={onInstall}
                  style={{
                    flex: 1.7, padding: '12px 0', borderRadius: 12, border: 'none',
                    background: 'linear-gradient(135deg, #059669, #10B981)',
                    cursor: 'pointer', fontSize: 13, fontWeight: 700, color: '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                    boxShadow: '0 4px 16px rgba(16,185,129,0.35)',
                  }}
                >
                  Restart &amp; Install
                </button>
              ) : isError ? (
                <button
                  onClick={onFallback}
                  style={{
                    flex: 1.7, padding: '12px 0', borderRadius: 12, border: 'none',
                    background: 'linear-gradient(135deg, #6D28D9, #7C3AED)',
                    cursor: 'pointer', fontSize: 13, fontWeight: 700, color: '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                  }}
                >
                  Download Manually
                </button>
              ) : (
                <button
                  onClick={() => onUpdate(dontShow)}
                  disabled={isDownloading}
                  style={{
                    flex: 1.7, padding: '12px 0', borderRadius: 12, border: 'none',
                    background: 'linear-gradient(135deg, #6D28D9 0%, #7C3AED 60%, #8B5CF6 100%)',
                    cursor: isDownloading ? 'not-allowed' : 'pointer',
                    opacity: isDownloading ? 0.65 : 1,
                    fontSize: 13, fontWeight: 700, color: '#fff',
                    display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
                    boxShadow: '0 4px 16px rgba(109,40,217,0.35)',
                  }}
                >
                  {isDownloading
                    ? `Downloading ${percent}%...`
                    : canAutoUpdate
                    ? 'Update Now'
                    : 'Download Update'}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <style>{`
        @keyframes modalIn {
          from { opacity: 0; transform: scale(0.92) translateY(10px); }
          to   { opacity: 1; transform: scale(1) translateY(0); }
        }
      `}</style>
    </>
  )
}
