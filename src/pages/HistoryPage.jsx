/**
 * HistoryPage – cohesive layout version
 */
import { useState, useEffect, useCallback } from 'react'
import { createPortal } from 'react-dom'
import { Music2, Video, Image, AudioLines, Repeat, Tag, Scissors } from 'lucide-react'
import { useI18n } from '../i18n/I18nContext'

const PM = {
  YouTube:    { img: './youtube.png',    bg: '#FF0000' },
  TikTok:     { img: './tiktok.png',     bg: '#010101' },
  SoundCloud: { img: './soundcloud.png', bg: '#FF5500' },
  Spotify:    { img: './spotify.svg',    bg: '#1DB954' },
}

const fmtDate = iso => {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('en-US',{month:'short',day:'2-digit',year:'numeric'})
    + ' · ' + d.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})
}
const fmtDur = s => {
  if (!s) return ''
  const m=Math.floor(s/60), sec=Math.floor(s%60)
  return `${m}:${String(sec).padStart(2,'0')}`
}

// ── Derive YouTube thumbnail URL from video URL ───────────────────────────────
function getYouTubeThumbnail(url) {
  if (!url) return null
  const match = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/)
  return match ? `https://img.youtube.com/vi/${match[1]}/mqdefault.jpg` : null
}

// ── Thumbnail component — support local path, URL, YouTube fallback, atau kosong ─
function isLocalPath(str) {
  if (!str) return false
  return /^[A-Za-z]:\\/.test(str) || str.startsWith('/')
}

function isTikTokUrl(url) {
  if (!url) return false
  const u = url.toLowerCase()
  return u.includes('tiktok.com') || u.includes('vt.tiktok')
}

function HistoryThumb({ thumbnail, format, url, width = 56, height = 36, iconSize = 16, exists = true }) {
  const [src, setSrc] = useState(null)

  useEffect(() => {
    let cancelled = false

    async function resolve() {
      // 1. Coba thumbnail tersimpan (local path / URL / base64)
      if (thumbnail) {
        if (thumbnail.startsWith('data:')) { if (!cancelled) setSrc(thumbnail); return }
        if (thumbnail.startsWith('http'))  { if (!cancelled) setSrc(thumbnail); return }
        if (isLocalPath(thumbnail)) {
          const b64 = await window.api.getThumbnail(thumbnail)
          if (b64 && !cancelled) { setSrc(b64); return }
        }
      }

      // 2. Fallback: derive thumbnail dari YouTube URL
      const ytThumb = getYouTubeThumbnail(url)
      if (ytThumb && !cancelled) { setSrc(ytThumb); return }

      // 3. FIX: Fallback khusus TikTok — coba fetch ulang info via yt-dlp
      // untuk entry lama yang thumbnailnya belum tersimpan
      if (isTikTokUrl(url)) {
        try {
          const info = await window.api.fetchInfo(url)
          if (info?.thumbnail && !cancelled) { setSrc(info.thumbnail); return }
        } catch (_) {}
      }

      // 4. Tidak ada thumbnail → tampilkan placeholder icon
      if (!cancelled) setSrc(null)
    }

    setSrc(null)
    resolve()
    return () => { cancelled = true }
  }, [thumbnail, url])

  if (src) {
    return (
      <img src={src} alt=""
           style={{ width: '100%', height: '100%', objectFit: 'cover' }}
           onError={e => { e.target.style.display = 'none' }} />
    )
  }

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-9ca3af)' }}>
      {format === 'MP4' ? <Video size={iconSize} strokeWidth={2} aria-hidden="true" /> : <Music2 size={iconSize} strokeWidth={2} aria-hidden="true" />}
    </div>
  )
}

export default function HistoryPage({ refreshKey, onClearAll }) {
  const { t } = useI18n()
  const [entries, setEntries] = useState([])
  const [loading, setLoading] = useState(true)
  const [errorModal, setErrorModal] = useState('')
  const [showClearConfirm, setShowClearConfirm] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    const d = await window.api.getHistory()
    setEntries(d || [])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load, refreshKey])

  const openFile = async (e) => {
    if (e.type === 'AI_SEPARATION' && e.outputFiles) {
      // Just open the directory containing the files
      const vPath = e.outputFiles.vocalsPath || e.outputFiles.instrumentalPath
      if (vPath) {
        await window.api.showInFolder(vPath)
      } else {
        setErrorModal('The file you are trying to open could not be found. It may have been moved or deleted.')
      }
      return
    }
    const r = await window.api.openFile(e.filepath)
    if (r?.error) setErrorModal('The file you are trying to open could not be found. It may have been moved or deleted.')
  }

  const handleClearAllClick = () => {
    setShowClearConfirm(true)
  }

  const confirmClearAll = async () => {
    await window.api.clearHistory()
    setEntries([])
    setShowClearConfirm(false)
    onClearAll?.()   // refresh stats di App.jsx
  }

  return (
    <div style={{ padding:'56px 22px 20px', display:'flex', flexDirection:'column', gap:14, flex: 1 }}>

      {/* Header */}
      <div style={{ display:'flex', alignItems:'flex-end', justifyContent:'space-between' }}>
        <div>
          <h1 style={{ fontSize:24, fontWeight:800, color:'var(--text-1f1547)', letterSpacing:'-0.02em' }}>
            {t('history_title')}
          </h1>
          <p style={{ fontSize:12.5, color:'#6B7280', marginTop:3 }}>
            {entries.length} {entries.length === 1 ? t('history_item') : t('history_items')}
          </p>
        </div>
        <div style={{ display:'flex', gap:12, alignItems:'center' }}>
          <button onClick={load} className="no-drag"
                  style={{ fontSize:12, color:'#7C3AED', fontWeight:600, background:'none', border:'none', cursor:'pointer' }}>
            {t('history_refresh')}
          </button>
          {entries.length > 0 && (
            <button onClick={handleClearAllClick} className="no-drag"
                    style={{ fontSize:12, color:'#EF4444', fontWeight:600, background:'none', border:'none', cursor:'pointer' }}>
              {t('history_clear_all')}
            </button>
          )}
        </div>
      </div>

      {/* List */}
      <div style={{
        background: 'var(--rgba-255-255-255-0_86)',
        border: '1px solid rgba(229,221,255,0.55)',
        borderRadius: 16,
        boxShadow: '0 1px 0 rgba(255,255,255,1) inset, 0 2px 10px rgba(124,58,237,0.05)',
        overflow: 'hidden',
      }}>
        {loading ? (
          <div style={{ display:'flex', alignItems:'center', justifyContent:'center', padding:'48px 0' }}>
            <svg className="animate-spin" width="22" height="22" viewBox="0 0 24 24"
                 fill="none" stroke="#A78BFA" strokeWidth="2">
              <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
            </svg>
          </div>
        ) : entries.length === 0 ? (
          <div style={{ textAlign:'center', padding:'56px 20px' }}>
            <div style={{ width:48, height:48, borderRadius:14, background:'var(--rgba-124-58-237-0_08)',
                          display:'flex', alignItems:'center', justifyContent:'center',
                          margin:'0 auto 12px' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A78BFA" strokeWidth="2">
                <circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>
              </svg>
            </div>
            <p style={{ fontSize:13.5, fontWeight:600, color:'var(--text-6b7280)' }}>{t('history_empty_title')}</p>
            <p style={{ fontSize:12, color:'#6B7280', marginTop:4 }}>{t('history_empty_sub')}</p>
          </div>
        ) : (
          <div>
            {entries.map((entry, i) => {
              const isAI      = entry.type === 'AI_SEPARATION'
              const isConvert = entry.type === 'AUDIO_CONVERT'
              const isMeta    = entry.type === 'AUDIO_METADATA'
              const isTrim    = entry.type === 'AUDIO_TRIM'
              const isTool    = isAI || isConvert || isMeta || isTrim
              const pc = PM[entry.platform] || null

              const toolLabel = isAI ? 'Stem Separation'
                : isConvert ? 'Format Converter'
                : isMeta ? 'Metadata Edit'
                : isTrim ? 'Audio Trimmer'
                : null

              const metaParts = isTool
                ? [
                    toolLabel,
                    (isAI ? entry.outputFormat : entry.format) || null,
                    isConvert && entry.quality ? entry.quality : null,
                    isAI && entry.processingTimeMs > 0 ? fmtDur(entry.processingTimeMs / 1000) : null,
                    !isAI && entry.duration > 0 ? fmtDur(entry.duration) : null,
                    fmtDate(entry.timestamp || entry.createdAt),
                  ].filter(Boolean)
                : [
                    entry.format ? (entry.quality ? `${entry.format} · ${entry.quality}` : entry.format) : null,
                    entry.duration > 0 ? fmtDur(entry.duration) : null,
                    fmtDate(entry.timestamp),
                  ].filter(Boolean)

              const renderToolIcon = () => {
                if (isAI) return <AudioLines size={15} strokeWidth={2.2} aria-hidden="true"/>
                if (isConvert) return <Repeat size={14} strokeWidth={2.2} aria-hidden="true"/>
                if (isMeta) return <Tag size={14} strokeWidth={2.2} aria-hidden="true"/>
                if (isTrim) return <Scissors size={14} strokeWidth={2.2} aria-hidden="true"/>
                return <Music2 size={14} strokeWidth={2} aria-hidden="true"/>
              }

              return (
                <div key={i} className="history-item"
                     style={{ borderBottom: i < entries.length-1 ? '1px solid rgba(124,58,237,0.05)' : 'none' }}
                     onDoubleClick={() => entry.exists !== false && openFile(entry)}>

                  {pc
                    ? <img src={pc.img} alt={entry.platform}
                           style={{ width:30, height:30, borderRadius:9, objectFit:'cover', flexShrink:0 }} />
                    : isTool
                      ? <div style={{ width:30, height:30, borderRadius:9, background:'#F5F3FF', border:'1px solid #EDE9FE',
                                      display:'flex', alignItems:'center', justifyContent:'center',
                                      color:'#7C3AED', flexShrink:0 }}>{renderToolIcon()}</div>
                      : <div style={{ width:30, height:30, borderRadius:9, background:'#F3F4F6', border:'1px solid #E5E7EB',
                                      display:'flex', alignItems:'center', justifyContent:'center',
                                      color:'#6B7280', flexShrink:0 }}><Music2 size={14} strokeWidth={2} aria-hidden="true"/></div>
                  }

                  {/* ── Thumbnail — local via IPC, fallback YouTube, fallback icon ── */}
                  <div style={{ width:56, height:36, borderRadius:10, overflow:'hidden', background:'var(--bg-f3f4f6)', flexShrink:0 }}>
                    <HistoryThumb thumbnail={entry.thumbnail} format={isTool ? 'MP3' : entry.format} url={entry.url} iconSize={16} exists={entry.exists !== false} />
                  </div>

                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                      <p style={{ fontSize:13, fontWeight:600, color: entry.exists === false ? 'var(--text-9ca3af)' : 'var(--text-1f1547)',
                                  textDecoration: entry.exists === false ? 'line-through' : 'none',
                                  overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap', margin: 0 }}>
                        {isAI ? (entry.filename || 'Audio Stems') : (entry.title || 'Unknown File')}
                      </p>
                      {entry.exists === false && (
                        <span style={{ fontSize:10, color:'#DC2626', fontWeight:600, background:'var(--rgba-239-68-68-0_1)', padding:'2px 6px', borderRadius:4, flexShrink: 0 }}>
                          Deleted
                        </span>
                      )}
                    </div>
                    <div style={{ display:'flex', alignItems:'center', gap:5, marginTop:3, fontSize:11.5, color:'#6B7280', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {!isTool && entry.format && (
                        entry.format === 'MP4' ? <Video size={11} strokeWidth={2} aria-hidden="true"/> : entry.format === 'Artwork' ? <Image size={11} strokeWidth={2} aria-hidden="true"/> : <Music2 size={11} strokeWidth={2} aria-hidden="true"/>
                      )}
                      <span>{metaParts.join(' · ')}</span>
                    </div>
                  </div>

                  <div style={{ display:'flex', alignItems:'center', gap:4, flexShrink:0 }}
                       className="item-actions">
                    <button onClick={() => entry.exists !== false && openFile(entry)} className="no-drag"
                            style={{ width:30, height:30, borderRadius:9, display:'flex',
                                     alignItems:'center', justifyContent:'center',
                                     background:'none', border:'none', 
                                     cursor: entry.exists === false ? 'not-allowed' : 'pointer',
                                     color: entry.exists === false ? 'var(--text-d1d5db)' : 'var(--text-9ca3af)', transition:'all 0.12s' }}
                            onMouseEnter={e=>{ if(entry.exists !== false){ e.currentTarget.style.background='var(--rgba-124-58-237-0_08)';e.currentTarget.style.color='#7C3AED' } }}
                            onMouseLeave={e=>{ if(entry.exists !== false){ e.currentTarget.style.background='none';e.currentTarget.style.color='var(--text-9ca3af)' } }}
                            title={entry.exists === false ? "File deleted" : "Open file"}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M7 17L17 7"/>
                        <polyline points="7 7 17 7 17 17"/>
                      </svg>
                    </button>
                    <button onClick={() => entry.exists !== false && window.api.showInFolder(entry.type === 'AI_SEPARATION' ? (entry.outputFiles?.vocalsPath || entry.outputFiles?.instrumentalPath) : entry.filepath)} className="no-drag"
                            style={{ width:30, height:30, borderRadius:9, display:'flex',
                                     alignItems:'center', justifyContent:'center',
                                     background:'none', border:'none', 
                                     cursor: entry.exists === false ? 'not-allowed' : 'pointer',
                                     color: entry.exists === false ? 'var(--text-d1d5db)' : 'var(--text-9ca3af)', transition:'all 0.12s' }}
                            onMouseEnter={e=>{ if(entry.exists !== false){ e.currentTarget.style.background='var(--rgba-0-0-0-0_05)';e.currentTarget.style.color='var(--text-6b7280)' } }}
                            onMouseLeave={e=>{ if(entry.exists !== false){ e.currentTarget.style.background='none';e.currentTarget.style.color='var(--text-9ca3af)' } }}
                            title={entry.exists === false ? "File deleted" : "Show in folder"}>
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
                      </svg>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {entries.length > 0 && (
        <p style={{ textAlign:'center', fontSize:11.5, color:'#6B7280' }}>
          {t('history_hint')}
        </p>
      )}

      {/* ── Custom Modals ── */}
      
      {/* Error Modal */}
      {errorModal && window.document.body && (
        createPortal(
          <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'var(--rgba-31-21-71-0_4)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 9999,
          }}>
          <div style={{
            background: 'var(--rgba-255-255-255-0_95)', border: '1px solid rgba(229,221,255,0.8)',
            borderRadius: 20, padding: 24, width: 340, boxShadow: '0 10px 40px rgba(124,58,237,0.15)',
            display: 'flex', flexDirection: 'column', gap: 12, textAlign: 'center'
          }}>
            <div style={{ margin: '0 auto', width: 48, height: 48, borderRadius: 16, background: 'var(--rgba-239-68-68-0_1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#EF4444' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-1f1547)', margin: '0 0 6px' }}>File Not Found</h3>
              <p style={{ fontSize: 13, color: 'var(--text-6b7280)', margin: 0, lineHeight: 1.5 }}>
                {errorModal}
              </p>
            </div>
            <button onClick={() => setErrorModal('')} className="no-drag" style={{
              marginTop: 8, padding: '10px 0', background: '#7C3AED', color: 'var(--bg-white)', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s'
            }}>
              Okay
            </button>
          </div>
        </div>,
        window.document.body
        )
      )}

      {/* Confirm Clear All Modal */}
      {showClearConfirm && window.document.body && (
        createPortal(
          <div style={{
            position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
            background: 'var(--rgba-31-21-71-0_4)', backdropFilter: 'blur(4px)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            zIndex: 9999,
          }}>
          <div style={{
            background: 'var(--rgba-255-255-255-0_95)', border: '1px solid rgba(229,221,255,0.8)',
            borderRadius: 20, padding: 24, width: 340, boxShadow: '0 10px 40px rgba(124,58,237,0.15)',
            display: 'flex', flexDirection: 'column', gap: 16, textAlign: 'center'
          }}>
            <div style={{ margin: '0 auto', width: 48, height: 48, borderRadius: 16, background: 'var(--rgba-124-58-237-0_1)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#7C3AED' }}>
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>
            </div>
            <div>
              <h3 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-1f1547)', margin: '0 0 6px' }}>Clear History?</h3>
              <p style={{ fontSize: 13, color: 'var(--text-6b7280)', margin: 0, lineHeight: 1.5 }}>
                Are you sure you want to delete all items from your download history? This cannot be undone.
              </p>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
              <button onClick={() => setShowClearConfirm(false)} className="no-drag" style={{
                flex: 1, padding: '10px 0', background: 'var(--bg-f3f4f6)', color: 'var(--text-4b5563)', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s'
              }}>
                Cancel
              </button>
              <button onClick={confirmClearAll} className="no-drag" style={{
                flex: 1, padding: '10px 0', background: '#EF4444', color: 'var(--bg-white)', border: 'none', borderRadius: 10, fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all 0.2s'
              }}>
                Clear All
              </button>
            </div>
          </div>
        </div>,
        window.document.body
        )
      )}
    </div>
  )
}