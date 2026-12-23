/**
 * Sidebar – full-height cohesive panel
 */

import { motion } from 'framer-motion'
import { useI18n } from '../i18n/I18nContext'

const NAV = [
  { id: 'convert',     labelKey: 'nav_convert',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg> },
  { id: 'history',     labelKey: 'nav_history',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg> },
  { id: 'files',       labelKey: 'nav_files',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg> },
  { id: 'chords',      labelKey: 'nav_chords',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><line x1="4" y1="9" x2="20" y2="9"/><line x1="4" y1="15" x2="20" y2="15"/><line x1="10" y1="3" x2="8" y2="21"/><line x1="16" y1="3" x2="14" y2="21"/></svg> },
  { id: 'audio-tools', labelKey: 'nav_audio_tools',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg> },
  { id: 'settings',    labelKey: 'nav_settings',
    icon: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg> },
]

function bytesToLabel(bytes) {
  if (!bytes || bytes <= 0) return '0 MB'
  const mb = bytes / (1024 * 1024)
  const gb = bytes / (1024 * 1024 * 1024)
  if (mb < 1024) return `${mb.toFixed(1)} MB`
  return `${gb.toFixed(1)} GB`
}

function formatStorage(diskTotal, diskFree) {
  if (diskTotal && diskTotal > 0) {
    const diskUsed  = diskTotal - (diskFree || 0)
    const totalGB   = diskTotal / (1024 * 1024 * 1024)
    const totalLabel = `${Math.round(totalGB)} GB`
    const pct = Math.min((diskUsed / diskTotal) * 100, 99)
    return { used: bytesToLabel(diskUsed), total: totalLabel, pct }
  }
  return { used: '0 MB', total: '— GB', pct: 0 }
}

export default function Sidebar({ activePage, onNavigate, stats, featureFlags }) {
  const { t } = useI18n()
  const total   = stats?.totalDownloads || 0
  const storage = formatStorage(stats?.diskTotal, stats?.diskFree)
  const aiSearchEnabled = featureFlags?.aiSearch !== false

  return (
    <div className="sidebar" style={{ paddingTop: 38 }}>

      {/* Logo section */}
      <div style={{
        padding: '10px 16px 8px',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        textAlign: 'center',
        borderBottom: '1px solid rgba(124,58,237,0.07)',
      }}>
        <div style={{
          width: 52, height: 52, borderRadius: 15,
          background: 'var(--bg-white)', overflow: 'hidden',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          marginBottom: 8,
          boxShadow: '0 4px 16px rgba(124,58,237,0.14), 0 1px 3px rgba(0,0,0,0.08), 0 1px 0 white inset',
        }}>
          <img src="./logo.png" alt="MediaFlow" style={{ width: 44, height: 44, objectFit: 'contain' }}
               onError={e => { e.target.style.display='none'; e.target.nextSibling.style.display='block' }} />
          <span style={{ display:'none', fontSize: 26 }}>🌿</span>
        </div>
        <p style={{ fontSize: 14.5, fontWeight: 700, color: 'var(--text-1f1547)', lineHeight: 1.2 }}>MediaFlow</p>
        <p style={{ fontSize: 10.5, color: 'var(--text-9ca3af)', marginTop: 3, lineHeight: 1.6 }}>
          YouTube • TikTok • Spotify<br/>SoundCloud → MP3 / MP4
        </p>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: '0px 10px 10px', marginTop: 14, overflowY: 'auto' }}>
        <div id="tour-sidebar-nav">
        {NAV.map(item => {
          const isAiSearch = item.id === 'ai-search'
          const disabled   = isAiSearch && !aiSearchEnabled

          return (
            <div key={item.id} style={{ position: 'relative', marginBottom: 2 }}
                 title={disabled ? 'This feature is currently disabled by developer' : undefined}>
              {activePage === item.id && !disabled && (
                <motion.div
                  layoutId="activeSidebarTab"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    background: 'var(--rgba-124-58-237-0_1)',
                    borderRadius: 11,
                    zIndex: 0
                  }}
                  transition={{ type: "spring", stiffness: 450, damping: 35 }}
                />
              )}
              <button
                onClick={() => !disabled && onNavigate(item.id)}
                className={`nav-item no-drag ${activePage === item.id && !disabled ? 'active' : ''}`}
                style={{
                  width: '100%',
                  opacity: disabled ? 0.4 : 1,
                  cursor: disabled ? 'not-allowed' : 'pointer',
                  pointerEvents: disabled ? 'none' : 'auto',
                  position: 'relative',
                  zIndex: 1,
                  background: (activePage === item.id && !disabled) ? 'transparent' : ''
                }}
              >
                <span style={{ color: activePage === item.id && !disabled ? '#7C3AED' : 'var(--text-9ca3af)', flexShrink: 0 }}>
                  {item.icon}
                </span>
                {t(item.labelKey)}
                {disabled && (
                  <span style={{
                    marginLeft: 'auto', fontSize: 9, fontWeight: 600,
                    color: 'var(--bg-white)', background: 'var(--text-9ca3af)',
                    borderRadius: 4, padding: '1px 5px', letterSpacing: '0.04em',
                  }}>
                    OFF
                  </span>
                )}
              </button>
            </div>
          )
        })}
        </div>
      </nav>

      {/* Storage widget */}
      <div style={{
        margin: '0 10px 12px',
        padding: '12px 13px',
        borderRadius: 14,
        background: 'linear-gradient(135deg, rgba(124,58,237,0.07), rgba(167,139,250,0.11))',
        border: '1px solid rgba(167,139,250,0.18)',
        boxShadow: '0 2px 8px rgba(124,58,237,0.06)',
      }}>
        <div style={{ display:'flex', alignItems:'center', gap: 10, marginBottom: 10 }}>
          <div style={{
            width: 34, height: 34, borderRadius: 10,
            background: 'var(--rgba-124-58-237-0_13)',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
          }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2">
              <rect x="2" y="3" width="20" height="14" rx="2" ry="2"/>
              <line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/>
            </svg>
          </div>
          <div>
            <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-374151)', lineHeight: 1.3 }}>{t('sidebar_storage')}</p>
            <p style={{ fontSize: 10.5, color: 'var(--text-9ca3af)', lineHeight: 1.3 }}>{storage.used} / {storage.total}</p>
          </div>
        </div>
        <div className="progress-bar" style={{ height: 5 }}>
          <div className="progress-fill" style={{ width: `${storage.pct || 1}%` }} />
        </div>
        <p style={{ fontSize: 10.5, color: 'var(--text-9ca3af)', marginTop: 6 }}>{total} {t('sidebar_conversions')}</p>
      </div>

    </div>
  )
}


