/**
 * FilesPage – standalone component
 */
import { useState, useEffect, useCallback } from 'react'
import { Music2, Video, Image } from 'lucide-react'
import { useI18n } from '../i18n/I18nContext'

const fmtDate = iso => {
  if (!iso) return ''
  const d = new Date(iso)
  return d.toLocaleDateString('en-US',{month:'short',day:'2-digit',year:'numeric'})
    + ' · ' + d.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})
}
const fmtSize = bytes => {
  if (!bytes) return ''
  if (bytes >= 1024*1024) return (bytes/(1024*1024)).toFixed(1)+' MB'
  return (bytes/1024).toFixed(0)+' KB'
}

export default function FilesPage({ isActive, refreshKey, onFileDeleted }) {
  const { t } = useI18n()
  const [folder, setFolder]     = useState('')
  const [files, setFiles]       = useState([])
  const [loading, setLoading]   = useState(false)
  const [filter, setFilter]     = useState('ALL')
  const [search, setSearch]     = useState('')
  const [selected, setSelected] = useState(new Set())

  const loadFolder = useCallback(async (dir) => {
    if (!dir) return
    setLoading(true)
    setSelected(new Set())
    const result = await window.api.readFolder(dir)
    setFiles(Array.isArray(result) ? result : [])
    setLoading(false)
  }, [])

  useEffect(() => {
    Promise.all([window.api.getSettings(), window.api.getDownloadsDir()])
      .then(([settings, defaultDir]) => {
        const dir = settings?.outputDir || defaultDir
        setFolder(dir)
        loadFolder(dir)
      })
  }, [loadFolder])

  // Auto-refresh saat tab Files dibuka atau ada download/convert baru selesai
  useEffect(() => {
    if (isActive && folder) {
      loadFolder(folder)
    }
  }, [isActive, refreshKey, folder, loadFolder])

  const pickFolder = async () => {
    const dir = await window.api.chooseFolder()
    if (dir) {
      setFolder(dir)
      loadFolder(dir)
      const s = await window.api.getSettings()
      window.api.saveSettings({ ...s, outputDir: dir })
    }
  }

  const filtered = files.filter(f => {
    const matchFilter = filter === 'ALL' || f.ext === filter
    const matchSearch = f.name.toLowerCase().includes(search.toLowerCase())
    return matchFilter && matchSearch
  })

  const allSelected = filtered.length > 0 && filtered.every(f => selected.has(f.filepath))

  const toggleSelect = (filepath) => {
    setSelected(prev => {
      const next = new Set(prev)
      next.has(filepath) ? next.delete(filepath) : next.add(filepath)
      return next
    })
  }

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelected(new Set())
    } else {
      setSelected(new Set(filtered.map(f => f.filepath)))
    }
  }

  const deleteFile = async (filepath) => {
    const r = await window.api.deleteFile(filepath)
    if (r?.error) { alert('Failed to delete: ' + r.error); return }
    setFiles(prev => prev.filter(f => f.filepath !== filepath))
    setSelected(prev => { const next = new Set(prev); next.delete(filepath); return next })
    onFileDeleted?.()
  }

  const deleteSelected = async () => {
    if (selected.size === 0) return
    if (!confirm(`Delete ${selected.size} files? This action cannot be undone.`)) return
    for (const filepath of selected) {
      await window.api.deleteFile(filepath)
    }
    setFiles(prev => prev.filter(f => !selected.has(f.filepath)))
    setSelected(new Set())
    onFileDeleted?.()
  }

  const FILTER_TABS = ['ALL','MP3','MP4','JPG','PNG','WEBP']

  return (
    <div style={{ padding:'56px 22px 20px', display:'flex', flexDirection:'column', gap:14 }}>

      {/* Header */}
      <div style={{ display:'flex', alignItems:'flex-end', justifyContent:'space-between' }}>
        <div>
          <h1 style={{ fontSize:24, fontWeight:800, color:'var(--text-1f1547)', letterSpacing:'-0.02em' }}>
            {t('files_title')}
          </h1>
          <p style={{ fontSize:12.5, color:'var(--text-9ca3af)', marginTop:3 }}>
            {filtered.length} {t('files_in_folder')}
          </p>
        </div>
        <div style={{ display:'flex', gap:10, alignItems:'center' }}>
          {selected.size > 0 && (
            <button onClick={deleteSelected} className="no-drag"
                    style={{ fontSize:12, color:'#EF4444', fontWeight:600,
                             background:'var(--rgba-239-68-68-0_08)', border:'none',
                             borderRadius:8, padding:'5px 12px', cursor:'pointer' }}>
              🗑 Delete {selected.size} files
            </button>
          )}
          <button onClick={() => loadFolder(folder)} className="no-drag"
                  style={{ fontSize:12, color:'#7C3AED', fontWeight:600, background:'none', border:'none', cursor:'pointer' }}>
            {t('files_refresh')}
          </button>
        </div>
      </div>

      {/* Folder picker */}
      <div style={{ display:'flex', alignItems:'center', gap:8,
                    background:'var(--rgba-255-255-255-0_86)', border:'1px solid rgba(229,221,255,0.55)',
                    borderRadius:12, padding:'8px 12px' }}>
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#A78BFA" strokeWidth="2">
          <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
        </svg>
        <span style={{ flex:1, fontSize:12, color:'var(--text-6b7280)', overflow:'hidden',
                       textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
          {folder || 'No folder selected'}
        </span>
        <button onClick={pickFolder} className="no-drag"
                style={{ fontSize:11.5, fontWeight:600, color:'#7C3AED',
                         background:'var(--rgba-124-58-237-0_08)', border:'none',
                         borderRadius:7, padding:'4px 10px', cursor:'pointer' }}>
          {t('files_change')}
        </button>
      </div>

      {/* Filter + Search row */}
      <div style={{ display:'flex', alignItems:'center', gap:8 }}>
        <div style={{ display:'flex', gap:4, background:'var(--bg-f3f4f6)', borderRadius:12, padding:4 }}>
          {FILTER_TABS.map(tab => (
            <button key={tab} onClick={() => setFilter(tab)} className="no-drag"
                    style={{ fontSize:12, fontWeight:600, padding:'6px 13px', borderRadius:8,
                             border:'none', cursor:'pointer', transition:'all 0.2s',
                             background: filter===tab ? 'var(--bg-white)' : 'transparent',
                             color: filter===tab ? '#7C3AED' : 'var(--text-6b7280)',
                             boxShadow: filter===tab ? '0 1px 3px rgba(0,0,0,0.1)' : 'none' }}>
              {tab}
            </button>
          ))}
        </div>
        <div style={{ flex:1, display:'flex', alignItems:'center', gap:7,
                      background:'var(--rgba-255-255-255-0_86)', border:'1px solid rgba(229,221,255,0.55)',
                      borderRadius:10, padding:'6px 12px' }}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#A78BFA" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder={t('files_search')}
            style={{ flex:1, border:'none', outline:'none', background:'none',
                     fontSize:12.5, color:'var(--text-374151)' }}
          />
          {search && (
            <button onClick={() => setSearch('')} className="no-drag"
                    style={{ background:'none', border:'none', cursor:'pointer',
                             color:'var(--text-9ca3af)', fontSize:14, lineHeight:1 }}>×</button>
          )}
        </div>
      </div>

      {/* File list */}
      <div style={{
        background:'var(--rgba-255-255-255-0_86)',
        border:'1px solid rgba(229,221,255,0.55)',
        borderRadius:16,
        boxShadow:'0 1px 0 rgba(255,255,255,1) inset, 0 2px 10px rgba(124,58,237,0.05)',
        overflow:'hidden',
      }}>
        {loading ? (
          <div style={{ display:'flex', alignItems:'center', justifyContent:'center', padding:'48px 0' }}>
            <svg className="animate-spin" width="22" height="22" viewBox="0 0 24 24"
                 fill="none" stroke="#A78BFA" strokeWidth="2">
              <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
            </svg>
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ textAlign:'center', padding:'56px 20px' }}>
            <div style={{ width:48, height:48, borderRadius:14, background:'var(--rgba-124-58-237-0_08)',
                          display:'flex', alignItems:'center', justifyContent:'center',
                          margin:'0 auto 12px' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#A78BFA" strokeWidth="2">
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
              </svg>
            </div>
            <p style={{ fontSize:13.5, fontWeight:600, color:'var(--text-6b7280)' }}>
              {search ? 'No files match your search' : 'No MP3/MP4 files found'}
            </p>
            <p style={{ fontSize:12, color:'var(--text-9ca3af)', marginTop:4 }}>
              {search ? 'Try a different keyword' : 'Try changing the folder'}
            </p>
          </div>
        ) : (
          <div>
            {/* Select All row */}
            <div style={{ display:'flex', alignItems:'center', gap:10, padding:'8px 14px',
                          borderBottom:'1px solid rgba(124,58,237,0.07)',
                          background:'var(--rgba-124-58-237-0_02)', cursor:'pointer' }}
                 onClick={toggleSelectAll} className="no-drag">
              <div style={{
                width:16, height:16, borderRadius:5, flexShrink:0,
                border: allSelected ? '2px solid #7C3AED' : '2px solid #C4B5FD',
                background: allSelected ? '#7C3AED' : 'var(--bg-white)',
                display:'flex', alignItems:'center', justifyContent:'center',
                transition:'all 0.12s',
              }}>
                {allSelected && (
                  <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="var(--bg-white)" strokeWidth="2.5">
                    <polyline points="2 6 5 9 10 3"/>
                  </svg>
                )}
              </div>
              <span style={{ fontSize:11.5, color:'var(--text-6b7280)', fontWeight:500, userSelect:'none' }}>
                {allSelected ? 'Deselect All' : 'Select All'}
              </span>
              {selected.size > 0 && (
                <span style={{ fontSize:11, color:'#A78BFA' }}>{selected.size} dipilih</span>
              )}
            </div>

            {filtered.map((file, i) => {
              const isSelected = selected.has(file.filepath)
              return (
                <div key={i} className="history-item"
                     style={{
                       borderBottom: i < filtered.length-1 ? '1px solid rgba(124,58,237,0.05)' : 'none',
                       background: isSelected ? 'var(--rgba-124-58-237-0_04)' : undefined,
                     }}
                     onDoubleClick={() => window.api.openFile(file.filepath)}>

                  <div onClick={e => { e.stopPropagation(); toggleSelect(file.filepath) }}
                       className="no-drag"
                       style={{
                         width:16, height:16, borderRadius:5, flexShrink:0, cursor:'pointer',
                         border: isSelected ? '2px solid #7C3AED' : '2px solid #C4B5FD',
                         background: isSelected ? '#7C3AED' : 'var(--bg-white)',
                         display:'flex', alignItems:'center', justifyContent:'center',
                         transition:'all 0.12s',
                       }}>
                    {isSelected && (
                      <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="var(--bg-white)" strokeWidth="2.5">
                        <polyline points="2 6 5 9 10 3"/>
                      </svg>
                    )}
                  </div>

                  <div style={{ width:30, height:30, borderRadius:9, flexShrink:0,
                                background: file.ext==='MP3' ? 'var(--rgba-124-58-237-0_12)' : (file.ext==='MP4' ? 'var(--rgba-239-68-68-0_10)' : 'var(--rgba-16-185-129-0_10)'),
                                display:'flex', alignItems:'center', justifyContent:'center' }}>
                    <span style={{ fontSize:9, fontWeight:700,
                                   color: file.ext==='MP3' ? '#7C3AED' : (file.ext==='MP4' ? '#EF4444' : '#10B981') }}>
                      {file.ext}
                    </span>
                  </div>

                  <div style={{ width:36, height:36, borderRadius:10, background:'var(--bg-f3f4f6)',
                                display:'flex', alignItems:'center', justifyContent:'center',
                                flexShrink:0, color:'var(--text-9ca3af)' }}>
                    {file.ext==='MP4' ? <Video size={16} strokeWidth={2}/> : (file.ext==='MP3' ? <Music2 size={16} strokeWidth={2}/> : <Image size={16} strokeWidth={2}/>)}
                  </div>

                  <div style={{ flex:1, minWidth:0 }}>
                    <p style={{ fontSize:13, fontWeight:500, color:'#111827',
                                overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>
                      {file.name}
                    </p>
                    <div style={{ display:'flex', alignItems:'center', gap:8, marginTop:2 }}>
                      <span style={{ fontSize:11, color:'var(--text-9ca3af)' }}>{fmtSize(file.size)}</span>
                      <span style={{ fontSize:11, color:'#C4B5FD' }}>{fmtDate(file.mtime)}</span>
                    </div>
                  </div>

                  <div style={{ display:'flex', alignItems:'center', gap:4, flexShrink:0 }}
                       className="item-actions">
                    <button onClick={() => window.api.openFile(file.filepath)} className="no-drag"
                            style={{ width:30, height:30, borderRadius:9, display:'flex',
                                     alignItems:'center', justifyContent:'center',
                                     background:'none', border:'none', cursor:'pointer',
                                     color:'var(--text-9ca3af)', transition:'all 0.12s' }}
                            onMouseEnter={e=>{e.currentTarget.style.background='var(--rgba-124-58-237-0_08)';e.currentTarget.style.color='#7C3AED'}}
                            onMouseLeave={e=>{e.currentTarget.style.background='none';e.currentTarget.style.color='var(--text-9ca3af)'}}
                            title="Open file">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M7 17L17 7"/>
                        <polyline points="7 7 17 7 17 17"/>
                      </svg>
                    </button>
                    <button onClick={() => window.api.showInFolder(file.filepath)} className="no-drag"
                            style={{ width:30, height:30, borderRadius:9, display:'flex',
                                     alignItems:'center', justifyContent:'center',
                                     background:'none', border:'none', cursor:'pointer',
                                     color:'var(--text-9ca3af)', transition:'all 0.12s' }}
                            onMouseEnter={e=>{e.currentTarget.style.background='var(--rgba-0-0-0-0_05)';e.currentTarget.style.color='var(--text-6b7280)'}}
                            onMouseLeave={e=>{e.currentTarget.style.background='none';e.currentTarget.style.color='var(--text-9ca3af)'}}
                            title="Show in folder">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
                      </svg>
                    </button>
                    <button onClick={() => deleteFile(file.filepath)} className="no-drag"
                            style={{ width:30, height:30, borderRadius:9, display:'flex',
                                     alignItems:'center', justifyContent:'center',
                                     background:'none', border:'none', cursor:'pointer',
                                     color:'var(--text-9ca3af)', transition:'all 0.12s' }}
                            onMouseEnter={e=>{e.currentTarget.style.background='var(--rgba-239-68-68-0_08)';e.currentTarget.style.color='#EF4444'}}
                            onMouseLeave={e=>{e.currentTarget.style.background='none';e.currentTarget.style.color='var(--text-9ca3af)'}}
                            title="Delete file">
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="3 6 5 6 21 6"/>
                        <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
                        <path d="M10 11v6M14 11v6"/>
                        <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
                      </svg>
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {filtered.length > 0 && (
        <p style={{ textAlign:'center', fontSize:11, color:'#D1C4F7' }}>
          Double-click to open · Check to select · 🗑 to delete
        </p>
      )}
    </div>
  )
}