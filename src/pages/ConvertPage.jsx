/**
 * ConvertPage – cohesive layout version
 */
import { useState, useEffect, useRef, useCallback } from 'react'
import { Music2, Video, Image, AudioLines } from 'lucide-react'
import { useI18n } from '../i18n/I18nContext'

const PM = {
  YouTube:    { img: './youtube.png',    bg: '#FF0000' },
  TikTok:     { img: './tiktok.png',     bg: '#010101' },
  SoundCloud: { img: './soundcloud.png', bg: '#FF5500' },
  Spotify:    { img: './spotify.svg',    bg: '#1DB954' },
}

const Q_MP3 = ['320 kbps','192 kbps','128 kbps']
const Q_MP4 = ['2160p','1440p','1080p','720p','480p','360p']
const Q_ART = ['Original','High','Medium']
const Q_DESC = {
  '320 kbps':'High quality for the best listening experience.',
  '192 kbps':'Good quality, balanced file size.',
  '128 kbps':'Standard quality, small file size.',
  '2160p':'Ultra HD, maximum quality and very large file size.',
  '1440p':'Quad HD, sharp high-resolution video.',
  '1080p':'Full HD, best balance of video quality and size.',
  '720p':'HD, great quality with moderate file size.',
  '480p':'SD, smaller file size.',
  '360p':'Low resolution, smallest size.',
  'Original':'Download artwork in original resolution.',
  'High':'Standard High-Res (e.g. 1920x1080 or 1500x1500).',
  'Medium':'Standard Medium-Res (e.g. 1280x720 or 1000x1000).',
}

const FORMATS = [
  { id: 'MP3', label: 'MP3', desc: 'Audio only', icon: 'music' },
  { id: 'MP4', label: 'MP4', desc: 'Video + Audio', icon: 'video' },
  { id: 'Artwork', label: 'Artwork', desc: 'Cover / Thumbnail', icon: 'image' },
]

const fmtDur = s => {
  if (!s) return ''
  const h=Math.floor(s/3600), m=Math.floor((s%3600)/60), sec=Math.floor(s%60)
  return h>0?`${h}:${String(m).padStart(2,'0')}:${String(sec).padStart(2,'0')}`:`${m}:${String(sec).padStart(2,'0')}`
}
const fmtDate = iso => {
  if (!iso) return ''
  const d=new Date(iso)
  return d.toLocaleDateString('en-US',{month:'short',day:'2-digit',year:'numeric'})
    +' · '+d.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'})
}

// ── Helper: resolve thumbnail src ─────────────────────────────────────────────
function isLocalPath(str) {
  if (!str) return false
  return str.startsWith('/') || str.startsWith('C:') || str.startsWith('D:') || /^[A-Za-z]:\\/.test(str)
}

function HistoryThumb({ thumbnail, format }) {
  const [src, setSrc] = useState(null)

  useEffect(() => {
    if (!thumbnail) { setSrc(null); return }
    if (thumbnail.startsWith('data:')) { setSrc(thumbnail); return }
    if (thumbnail.startsWith('http')) { setSrc(thumbnail); return }
    if (isLocalPath(thumbnail)) {
      window.api.getThumbnail(thumbnail).then(b64 => setSrc(b64 || null))
      return
    }
    setSrc(null)
  }, [thumbnail])

  if (src) {
    return (
      <img
        src={src}
        alt=""
        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
        onError={e => { e.target.style.display = 'none' }}
      />
    )
  }

  return (
    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-d1d5db)' }}>
      {format === 'MP4' ? <Video size={14} strokeWidth={2} /> : <Music2 size={14} strokeWidth={2} />}
    </div>
  )
}

export default function ConvertPage({
  onDownloadComplete, onNavigate,
  downloading, setDl,
  pct, setPct,
  status, setStat,
  dlErr, setDlErr,
  done, setDone,
  unsubRef,
  url, setUrl,
  platform, setPl,
  isTikTok, setTT,
  isAdmin,
}) {
  const { t } = useI18n()
  const [format,setFmt]    = useState('MP3')
  const [quality,setQual]  = useState('320 kbps')
  const [qDropOpen,setQDropOpen] = useState(false)
  const [fmtDropOpen,setFmtDropOpen] = useState(false)
  const [dir,setDir]       = useState('')
  const [history,setHist]  = useState([])

  useEffect(() => {
    Promise.all([window.api.getSettings(), window.api.getDownloadsDir()])
      .then(([settings, defaultDir]) => {
        setDir(settings?.outputDir || defaultDir)
        if (settings?.defaultFormat) setFmt(settings.defaultFormat)
        if (settings?.defaultQuality) setQual(settings.defaultQuality)
      })
    loadHistory()
  }, [])

  const loadHistory = async () => {
    const d = await window.api.getHistory()
    const toolTypes = new Set(['AI_SEPARATION', 'AUDIO_CONVERT', 'AUDIO_METADATA', 'AUDIO_TRIM'])
    setHist((d || []).filter(e => !toolTypes.has(e.type)).slice(0, 5))
  }

  useEffect(() => {
    if (!url.trim()) { setPl(null);setTT(false);return }
    Promise.all([window.api.detectPlatform(url),window.api.isTikTok(url)])
      .then(([p,t])=>{ setPl(p);setTT(t) })
  },[url])

  const selectFormat = useCallback((f) => {
    setFmt(f)
    setQual(f === 'MP3' ? '320 kbps' : f === 'MP4' ? '1080p' : 'Original')
    setQDropOpen(false)
    setFmtDropOpen(false)
  }, [])

  const paste = useCallback(async()=>{
    try{const t=await navigator.clipboard.readText();if(t)setUrl(t.trim())}catch{}
  },[])

  const clearUrl = useCallback(()=>{
    setUrl('');setPl(null);setTT(false)
  },[])

  const download = useCallback(async()=>{
    if(!url.trim()||downloading)return

    setDl(true);setPct(0);setDlErr('');setDone(false);setStat('Starting…')
    if(unsubRef.current)unsubRef.current()
    unsubRef.current=window.api.onProgress(({pct:p,status:s})=>{setPct(p);setStat(s)})
    const r=await window.api.startDownload({url,format,quality,outputDir:dir,title:'',duration:0,thumbnail:'',isAdmin:!!isAdmin})
    if(unsubRef.current){unsubRef.current();unsubRef.current=null}
    setDl(false)
    if(r.error){setDlErr(r.error)}
    else{setDone(true);setStat('✓ Done!');onDownloadComplete?.();loadHistory();setTimeout(()=>{setDone(false);setPct(0);setStat('')},4000)}
  },[url,format,quality,dir,downloading,onDownloadComplete,setDl,setPct,setDlErr,setDone,setStat,unsubRef])

  const sub = format === 'MP3' ? 'Music' : (format === 'MP4' ? 'Video' : 'Artwork')
  const shortDir = (dir?dir.split(/[/\\]/).slice(-2).join('/'):'Downloads') + '/' + sub

  const S = {
    wrap:    { padding:'56px 22px 20px', display:'flex', flexDirection:'column', gap:10 },
    h1:      { fontSize:25, fontWeight:800, color:'var(--text-1f1547)', letterSpacing:'-0.02em', lineHeight:1.2 },
    h1span:  { color:'#7C3AED' },
    sub:     { fontSize:12.5, color:'var(--text-9ca3af)', marginTop:3 },
    section: {
      background:'var(--rgba-255-255-255-0_86)',
      border:'1px solid rgba(229,221,255,0.55)',
      borderRadius:16,
      boxShadow:'0 1px 0 rgba(255,255,255,1) inset, 0 2px 10px rgba(124,58,237,0.05)',
      padding:'14px 15px',
    },
    label: { fontSize:11, fontWeight:500, color:'var(--text-9ca3af)', marginBottom:6 },
    inputWrap: { display:'flex', padding:'10px 14px', borderRadius:12, border:'1px solid #E5E7EB', gap:10, alignItems:'center', background:'var(--bg-f9fafb)' },
    input: { flex:1, background:'transparent', fontSize:13.5, color:'var(--text-374151)', border:'none', outline:'none' }
  }

  return (
    <div style={S.wrap}>

      {/* Header */}
      <div>
        <h1 style={S.h1}>{t('convert_title_prefix')} <span style={S.h1span}>{t('convert_title_accent')}</span> {t('convert_title_suffix')}</h1>
        <p style={S.sub}>{t('convert_subtitle')}</p>
      </div>

      {/* URL Input */}
      <div id="tour-url-input" className="url-input-wrap">
        <svg style={{color:'#D1C4F7',flexShrink:0}} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/>
          <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/>
        </svg>
        <input value={url} onChange={e=>setUrl(e.target.value)}
               placeholder={t('convert_placeholder')} className="no-drag"
               style={{flex:1,background:'transparent',fontSize:13.5,color:'var(--text-374151)',border:'none'}} />

        {url && (
          <button onClick={clearUrl} className="no-drag"
                  style={{
                    width:16, height:16, borderRadius:'50%',
                    background:'var(--rgba-0-0-0-0_18)',
                    border:'none', cursor:'pointer',
                    display:'flex', alignItems:'center', justifyContent:'center',
                    flexShrink:0, padding:0,
                    transition:'background 0.15s',
                  }}
                  onMouseEnter={e=>e.currentTarget.style.background='var(--rgba-0-0-0-0_30)'}
                  onMouseLeave={e=>e.currentTarget.style.background='var(--rgba-0-0-0-0_18)'}>
            <svg width="8" height="8" viewBox="0 0 10 10" fill="none" stroke="var(--bg-white)" strokeWidth="2" strokeLinecap="round">
              <line x1="2" y1="2" x2="8" y2="8"/>
              <line x1="8" y1="2" x2="2" y2="8"/>
            </svg>
          </button>
        )}
        <button
          onClick={paste}
          className="no-drag"
          style={{
            display: 'flex', alignItems: 'center', gap: 6,
            padding: '7px 13px', borderRadius: 9,
            background: 'var(--rgba-124-58-237-0_08)',
            color: '#7C3AED', fontSize: 12.5, fontWeight: 600,
            border: '1px solid rgba(124, 58, 237, 0.14)',
            cursor: 'pointer', flexShrink: 0, transition: 'background 0.15s',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = 'var(--rgba-124-58-237-0_15)' }}
          onMouseLeave={e => { e.currentTarget.style.background = 'var(--rgba-124-58-237-0_08)' }}
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>
          {t('convert_paste')}
        </button>
      </div>

      {/* Conversion Options */}
      <div style={S.section}>
        <div style={{display:'flex',alignItems:'center',gap:7,marginBottom:12}}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.2">
            <line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="3.01" y2="6"/>
          </svg>
          <span style={{fontSize:12.5,fontWeight:600,color:'var(--text-374151)'}}>{t('convert_options')}</span>
        </div>

        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:12,alignItems:'start'}}>
          {/* Format */}
          <div id="tour-format" style={{position:'relative'}}>
            <p style={S.label}>{t('convert_format')}</p>
            <div className="inner-card" style={{overflow:'visible',position:'relative'}}>
              <button onClick={()=>setFmtDropOpen(o=>!o)} className="no-drag"
                      style={{width:'100%',padding:'9px 11px',fontSize:13,color:'var(--text-374151)',fontWeight:500,
                        background:'transparent',border:'none',cursor:'pointer',textAlign:'left',
                        display:'flex',alignItems:'center',gap:8,justifyContent:'space-between'}}>
                <span style={{display:'flex',alignItems:'center',gap:8}}>
                  {format==='MP3'?<Music2 size={14} strokeWidth={2.2} color="#7C3AED"/>:format==='MP4'?<Video size={14} strokeWidth={2.2} color="#7C3AED"/>:<Image size={14} strokeWidth={2.2} color="#7C3AED"/>}
                  <span style={{fontWeight:600}}>{format}</span>
                </span>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.5"
                     style={{transform:fmtDropOpen?'rotate(180deg)':'rotate(0)',transition:'transform 0.2s',flexShrink:0}}>
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </button>
              {fmtDropOpen && (
                <>
                  <div style={{position:'fixed',inset:0,zIndex:99}} onClick={()=>setFmtDropOpen(false)} />
                  <div style={{
                    position:'absolute',top:'calc(100% + 4px)',left:0,right:0,zIndex:100,
                    background:'var(--rgba-255-255-255-0_98)',backdropFilter:'blur(16px)',
                    border:'1px solid rgba(229,221,255,0.7)',borderRadius:11,
                    boxShadow:'0 8px 30px rgba(124,58,237,0.12), 0 2px 8px rgba(0,0,0,0.06)',
                    padding:4,overflow:'hidden',
                  }}>
                    {FORMATS.map(f=>(
                      <button key={f.id} onClick={()=>selectFormat(f.id)}
                        style={{
                          width:'100%',padding:'8px 11px',fontSize:12.5,fontWeight:format===f.id?600:500,
                          color:format===f.id?'#7C3AED':'var(--text-374151)',
                          background:format===f.id?'var(--rgba-124-58-237-0_08)':'transparent',
                          border:'none',borderRadius:8,cursor:'pointer',textAlign:'left',
                          transition:'all 0.12s',display:'flex',alignItems:'center',gap:8,
                        }}
                        onMouseOver={e=>{if(format!==f.id)e.currentTarget.style.background='var(--rgba-124-58-237-0_04)'}}
                        onMouseOut={e=>{if(format!==f.id)e.currentTarget.style.background='transparent'}}
                      >
                        {f.icon==='music'?<Music2 size={13} strokeWidth={2}/>:f.icon==='video'?<Video size={13} strokeWidth={2}/>:<Image size={13} strokeWidth={2}/>}
                        <div>
                          <div>{f.label}</div>
                          <div style={{fontSize:10,color:'var(--text-9ca3af)',fontWeight:400}}>{f.desc}</div>
                        </div>
                        {format===f.id&&<svg style={{marginLeft:'auto'}} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            <p style={{fontSize:11,color:'var(--text-9ca3af)',marginTop:7,lineHeight:1.5}}>
              {FORMATS.find(f => f.id === format)?.desc}
            </p>
          </div>

          {/* Quality */}
          <div id="tour-quality" style={{position:'relative'}}>
            <p style={S.label}>{t('convert_quality')}</p>
            <div className="inner-card" style={{overflow:'visible',position:'relative'}}>
              <button onClick={()=>setQDropOpen(o=>!o)} className="no-drag"
                      style={{width:'100%',padding:'9px 11px',fontSize:13,color:'var(--text-374151)',fontWeight:500,
                        background:'transparent',border:'none',cursor:'pointer',textAlign:'left',
                        display:'flex',alignItems:'center',justifyContent:'space-between'}}>
                {quality}
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.5"
                     style={{transform:qDropOpen?'rotate(180deg)':'rotate(0)',transition:'transform 0.2s',flexShrink:0}}>
                  <polyline points="6 9 12 15 18 9"/>
                </svg>
              </button>
              {qDropOpen && (
                <>
                  <div style={{position:'fixed',inset:0,zIndex:99}} onClick={()=>setQDropOpen(false)} />
                  <div style={{
                    position:'absolute',top:'calc(100% + 4px)',left:0,right:0,zIndex:100,
                    background:'var(--rgba-255-255-255-0_98)',backdropFilter:'blur(16px)',
                    border:'1px solid rgba(229,221,255,0.7)',borderRadius:11,
                    boxShadow:'0 8px 30px rgba(124,58,237,0.12), 0 2px 8px rgba(0,0,0,0.06)',
                    padding:4,overflow:'hidden',
                  }}>
                    {(format==='MP3'?Q_MP3:format==='MP4'?Q_MP4:Q_ART).map(q=>(
                      <button key={q} onClick={()=>{setQual(q);setQDropOpen(false)}}
                        style={{
                          width:'100%',padding:'8px 11px',fontSize:12.5,fontWeight:quality===q?600:500,
                          color:quality===q?'#7C3AED':'var(--text-374151)',
                          background:quality===q?'var(--rgba-124-58-237-0_08)':'transparent',
                          border:'none',borderRadius:8,cursor:'pointer',textAlign:'left',
                          transition:'all 0.12s',display:'flex',alignItems:'center',gap:8,
                        }}
                        onMouseOver={e=>{if(quality!==q)e.currentTarget.style.background='var(--rgba-124-58-237-0_04)'}}
                        onMouseOut={e=>{if(quality!==q)e.currentTarget.style.background='transparent'}}
                      >
                        {quality===q && <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>}
                        {q}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
            <p style={{fontSize:11,color:'var(--text-9ca3af)',marginTop:7,lineHeight:1.5}}>{Q_DESC[quality]}</p>
          </div>

          {/* Save to */}
          <div>
            <p style={S.label}>{t('convert_save_to')}</p>
            <div className="inner-card" style={{display:'flex',alignItems:'center',gap:8,padding:'9px 11px'}}>
              <svg style={{color:'var(--text-9ca3af)',flexShrink:0}} width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>
              <span style={{fontSize:12,color:'var(--text-4b5563)',flex:1,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}} title={dir ? dir + '/' + sub : ''}>{shortDir}</span>
              <button onClick={async()=>{
                const f=await window.api.chooseFolder()
                if(f){
                  setDir(f)
                  const s=await window.api.getSettings()
                  window.api.saveSettings({...s, outputDir:f})
                }
              }} className="no-drag"
                      style={{fontSize:11.5,color:'#7C3AED',fontWeight:600,background:'none',border:'none',cursor:'pointer',flexShrink:0}}>{t('convert_change')}</button>
            </div>
            <p style={{fontSize:11,color:'var(--text-9ca3af)',marginTop:7,lineHeight:1.5}}>{t('convert_save_desc')}</p>
          </div>
        </div>

        {/* Convert Button (integrated inside Conversion Options card) */}
        <div id="tour-convert-btn" style={{marginTop:14,paddingTop:14,borderTop:'1px solid rgba(124,58,237,0.08)'}}>
          <button onClick={download} disabled={!url.trim()||downloading} className="btn-convert no-drag">
          {downloading
            ?<><svg className="animate-spin" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 12a9 9 0 1 1-6.219-8.56"/></svg>{status||t('convert_downloading')}</>
            :<><svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>{t('convert_btn')}</>
          }
        </button>

        {downloading&&(
          <div style={{marginTop:10}} className="fade-in">
            <div className="progress-bar"><div className="progress-fill" style={{width:`${pct}%`}}/></div>
            <div style={{display:'flex',justifyContent:'space-between',marginTop:6}}>
              <p style={{fontSize:11,color:'var(--text-9ca3af)'}}>{status}</p>
              <div style={{display:'flex',alignItems:'center',gap:10}}>
                <span style={{fontSize:11,color:'var(--text-9ca3af)'}}>{pct}%</span>
                <button onClick={()=>window.api.cancelDownload()} className="no-drag" style={{fontSize:11,color:'#EF4444',fontWeight:600,background:'none',border:'none',cursor:'pointer'}}>{t('convert_cancel')}</button>
              </div>
            </div>
          </div>
        )}

        {!downloading&&(
          <div style={{display:'flex',alignItems:'center',justifyContent:'center',gap:7,marginTop:9}}>
            <span style={{width:7,height:7,borderRadius:'50%',background:done?'#34D399':dlErr?'#F87171':'#34D399',flexShrink:0}}
                  className={done||dlErr?'':'pulse'} />
            <p style={{fontSize:11.5,color:dlErr?'#EF4444':done?'#10B981':'var(--text-9ca3af)',fontWeight:done?500:400}}>
              {dlErr||(done?t('convert_done'):url?t('convert_ready'):t('convert_paste_hint'))}
            </p>
          </div>
        )}
        </div>
      </div>

      {/* Recent Conversions */}
      {history.length>0&&(
        <div style={{...S.section,padding:'13px 15px'}} className="fade-in">
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:10}}>
            <span style={{fontSize:13,fontWeight:600,color:'var(--text-374151)'}}>{t('convert_recent')}</span>
            <button onClick={()=>onNavigate('history')} className="no-drag" style={{fontSize:11.5,color:'#7C3AED',fontWeight:600,background:'none',border:'none',cursor:'pointer'}}>{t('convert_view_all')}</button>
          </div>
          {history.map((e,i)=>{
            const isAI = e.type === 'AI_SEPARATION'
            const pc = PM[e.platform]
            const openEntry = async () => {
              if (isAI) {
                const target = e.outputFiles?.vocalsPath || e.outputFiles?.instrumentalPath
                if (target) await window.api.showInFolder(target)
                else alert('Output files not found.')
                return
              }
              const r = await window.api.openFile(e.filepath)
              if (r?.error) alert('File not found.')
            }
            const displayTitle = isAI ? (e.filename || 'Audio Stems') : (e.title || 'Unknown File')
            const metaParts = isAI
              ? [
                  'Stem Separation',
                  e.outputFormat || null,
                  fmtDate(e.timestamp || e.createdAt),
                ].filter(Boolean)
              : [
                  e.format || null,
                  e.quality || null,
                  fmtDate(e.timestamp),
                ].filter(Boolean)

            return(
              <div key={i} className="history-item" onDoubleClick={openEntry}>
                {pc
                  ? <img src={pc.img} alt={e.platform} style={{width:28,height:28,borderRadius:8,objectFit:'cover',flexShrink:0}} />
                  : isAI
                    ? <div style={{width:28,height:28,borderRadius:8,background:'#F5F3FF',border:'1px solid #EDE9FE',display:'flex',alignItems:'center',justifyContent:'center',color:'#7C3AED',flexShrink:0}}>
                        <AudioLines size={14} strokeWidth={2.2} aria-hidden="true" />
                      </div>
                    : <div style={{width:28,height:28,borderRadius:8,background:'#F3F4F6',border:'1px solid #E5E7EB',display:'flex',alignItems:'center',justifyContent:'center',color:'#6B7280',flexShrink:0}}>
                        <Music2 size={14} strokeWidth={2} aria-hidden="true" />
                      </div>
                }

                {/* ── Thumbnail — load lokal via IPC ── */}
                <div style={{width:50,height:33,borderRadius:9,overflow:'hidden',background:'var(--bg-f3f4f6)',flexShrink:0}}>
                  <HistoryThumb thumbnail={e.thumbnail} format={isAI ? 'MP3' : e.format} />
                </div>

                <div style={{flex:1,minWidth:0}}>
                  <p style={{fontSize:12.5,fontWeight:500,color:'var(--text-1f1547)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{displayTitle}</p>
                  <p style={{fontSize:11,color:'#6B7280',marginTop:2,display:'flex',alignItems:'center',gap:4,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>
                    {!isAI && (e.format === 'MP4' ? <Video size={10} strokeWidth={2} aria-hidden="true"/> : e.format === 'Artwork' ? <Image size={10} strokeWidth={2} aria-hidden="true"/> : <Music2 size={10} strokeWidth={2} aria-hidden="true"/>)}
                    <span>{metaParts.join(' · ')}</span>
                  </p>
                </div>
                <div style={{display:'flex',gap:3,flexShrink:0}}>
                  <button
                    onClick={openEntry}
                    aria-label={isAI ? 'Show stems in folder' : 'Open file'}
                    title={isAI ? 'Show stems in folder' : 'Open file'}
                    className="no-drag"
                    style={{width:28,height:28,borderRadius:8,display:'flex',alignItems:'center',justifyContent:'center',background:'none',border:'none',cursor:'pointer',color:'#6B7280',transition:'color 0.12s, background 0.12s'}}
                    onMouseEnter={ev=>{ev.currentTarget.style.color='#7C3AED';ev.currentTarget.style.background='var(--rgba-124-58-237-0_08)'}}
                    onMouseLeave={ev=>{ev.currentTarget.style.color='#6B7280';ev.currentTarget.style.background='none'}}
                  >
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M7 17L17 7"/><polyline points="7 7 17 7 17 17"/></svg>
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}