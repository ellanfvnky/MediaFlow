/**
 * MediaFlow – SettingsPage
 */
import { useState, useEffect } from 'react'
import { useI18n } from '../i18n/I18nContext'
import { LANGUAGES } from '../i18n/translations'
import { version } from '../../package.json'

const DEFAULT_SETTINGS = {
  outputDir:       '',
  defaultFormat:   'MP3',
  defaultQuality:  '320 kbps',
  autoStart:       false,
  notifications:   true,
  language:        'en',
}

const Q_MP3 = ['320 kbps', '192 kbps', '128 kbps']
const Q_MP4 = ['2160p', '1440p', '1080p', '720p', '480p', '360p']
const Q_ART = ['Original', 'High', 'Medium']
const FORMATS = ['MP3', 'MP4', 'Artwork']

// ── Icon components ──────────────────────────────────────────────────────────
const IconFolder = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
  </svg>
)
const IconMusic = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 18V5l12-2v13"/>
    <circle cx="6" cy="18" r="3"/>
    <circle cx="18" cy="16" r="3"/>
  </svg>
)
const IconSlider = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="4" y1="6" x2="20" y2="6"/>
    <line x1="4" y1="12" x2="20" y2="12"/>
    <line x1="4" y1="18" x2="20" y2="18"/>
    <circle cx="8" cy="6" r="2" fill="#7C3AED" stroke="none"/>
    <circle cx="16" cy="12" r="2" fill="#7C3AED" stroke="none"/>
    <circle cx="10" cy="18" r="2" fill="#7C3AED" stroke="none"/>
  </svg>
)
const IconGlobe = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <line x1="2" y1="12" x2="22" y2="12"/>
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>
  </svg>
)
const IconRocket = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/>
    <path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/>
    <path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/>
    <path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>
  </svg>
)
const IconBell = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/>
    <path d="M13.73 21a2 2 0 0 1-3.46 0"/>
  </svg>
)
const IconInfo = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10"/>
    <line x1="12" y1="16" x2="12" y2="12"/>
    <line x1="12" y1="8" x2="12.01" y2="8"/>
  </svg>
)
const IconTerminal = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="4 17 10 11 4 5"/>
    <line x1="12" y1="19" x2="20" y2="19"/>
  </svg>
)
const IconCode = () => (
  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="16 18 22 12 16 6"/>
    <polyline points="8 6 2 12 8 18"/>
  </svg>
)

export default function SettingsPage() {
  const { lang: activeLang, setLang, t } = useI18n()
  const [settings, setSettings] = useState(DEFAULT_SETTINGS)
  const [initialSettings, setInitialSettings] = useState(DEFAULT_SETTINGS)
  const [ytdlpVer, setYtdlpVer] = useState('')
  const [ffmpegVer, setFfmpegVer] = useState('')
  const [saved, setSaved]       = useState(false)
  const [loading, setLoading]   = useState(true)

  const [updateStatus, setUpdateStatus] = useState('')
  const [checkingUpdate, setCheckingUpdate] = useState(false)
  const [hasUpdate, setHasUpdate] = useState(false)
  const [updateReady, setUpdateReady] = useState(false)
  const [downloadingUpdate, setDownloadingUpdate] = useState(false)
  const [downloadPct, setDownloadPct] = useState(0)
  const [canAutoUpdate, setCanAutoUpdate] = useState(false)
  const [updateUrl, setUpdateUrl] = useState('')
  const [fmtDropOpen, setFmtDropOpen] = useState(false)
  const [qDropOpen, setQDropOpen] = useState(false)
  const [langDropOpen, setLangDropOpen] = useState(false)

  useEffect(() => {
    Promise.all([
      window.api.getSettings(),
      window.api.getDownloadsDir(),
      window.api.getYtdlpVersion(),
      window.api.getFfmpegVersion(),
    ]).then(([s, defaultDir, ver, ffver]) => {
      const savedDir = s?.outputDir || s?.downloadDir || defaultDir
      const loaded = { ...DEFAULT_SETTINGS, ...s, outputDir: savedDir }
      setSettings(loaded)
      setInitialSettings(loaded)
      setYtdlpVer(ver || 'Unknown')
      setFfmpegVer(ffver || 'Unknown')
      setLoading(false)
    })
  }, [])

  const update = (key, val) => setSettings(prev => ({ ...prev, [key]: val }))

  const hasChanges = JSON.stringify(settings) !== JSON.stringify(initialSettings)

  const save = async () => {
    if (!hasChanges) return
    await window.api.saveSettings(settings)
    if (settings.language) setLang(settings.language)
    setInitialSettings(settings)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  const resetChanges = () => {
    setSettings(initialSettings)
  }

  const chooseFolder = async () => {
    const f = await window.api.chooseFolder()
    if (f) update('outputDir', f)
  }

  useEffect(() => {
    if (!window.api?.onAppUpdateStatus) return
    const unsub = window.api.onAppUpdateStatus((data) => {
      if (!data) return
      if (data.status === 'available') {
        setHasUpdate(true)
        setCanAutoUpdate(data.canAutoUpdate !== false)
        setUpdateStatus(`Update available: v${data.version}`)
      } else if (data.status === 'downloading') {
        setDownloadingUpdate(true)
        setDownloadPct(data.percent || 0)
        setUpdateStatus(`Downloading update… ${data.percent || 0}%`)
      } else if (data.status === 'downloaded') {
        setDownloadingUpdate(false)
        setUpdateReady(true)
        setHasUpdate(true)
        setUpdateStatus(`v${data.version || ''} ready to install`)
      } else if (data.status === 'error') {
        setDownloadingUpdate(false)
        setUpdateStatus(data.message || 'Update failed')
      }
    })
    return () => { try { unsub?.() } catch (_) {} }
  }, [])

  const checkUpdate = async () => {
    setCheckingUpdate(true)
    setUpdateStatus('Checking for updates…')
    setHasUpdate(false)
    setUpdateReady(false)
    const r = await window.api.checkAppUpdate()
    setCheckingUpdate(false)
    if (r?.hasUpdate) {
      setUpdateStatus(`Update available: v${r.latest}`)
      setHasUpdate(true)
      setCanAutoUpdate(!!r.canAutoUpdate)
      if (r.downloadUrl) setUpdateUrl(r.downloadUrl)
    } else if (r?.error) {
      setUpdateStatus('Failed to check update')
    } else {
      setUpdateStatus('Already up to date ✓')
    }
  }

  const handleUpdateAction = async () => {
    if (updateReady) {
      window.api.installAppUpdate?.()
      return
    }
    if (hasUpdate) {
      if (canAutoUpdate && window.api?.downloadAppUpdate) {
        setDownloadingUpdate(true)
        setDownloadPct(0)
        setUpdateStatus('Starting download…')
        const r = await window.api.downloadAppUpdate()
        if (r?.error) {
          setDownloadingUpdate(false)
          setCanAutoUpdate(false)
          if (r.fallbackUrl) setUpdateUrl(r.fallbackUrl)
          setUpdateStatus(r.error)
        }
      } else {
        window.api.openExternal(updateUrl || 'https://github.com/ellanfvnky/MediaFlow/releases/latest')
      }
      return
    }
    checkUpdate()
  }

  const shortDir = settings.outputDir
    ? settings.outputDir.split(/[/\\]/).slice(-2).join('/')
    : 'Downloads'

  const S = {
    wrap:    { padding: '56px 22px 20px', display: 'flex', flexDirection: 'column', gap: 14 },
    section: {
      background: 'var(--rgba-255-255-255-0_86)',
      border: '1px solid rgba(229,221,255,0.55)',
      borderRadius: 16,
      boxShadow: '0 1px 0 rgba(255,255,255,1) inset, 0 2px 10px rgba(124,58,237,0.05)',
    },
    sectionTitle: {
      fontSize: 11, fontWeight: 600, color: 'var(--text-9ca3af)', letterSpacing: '0.06em',
      textTransform: 'uppercase', padding: '13px 16px 0',
    },
    row: {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '12px 16px', borderBottom: '1px solid rgba(124,58,237,0.05)',
    },
    rowLast: {
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '12px 16px',
    },
    labelRow: { display: 'flex', alignItems: 'center', gap: 9 },
    label:   { fontSize: 13, fontWeight: 500, color: 'var(--text-1f1547)' },
    sub:     { fontSize: 11, color: 'var(--text-9ca3af)', marginTop: 2 },
  }

  if (loading) return (
    <div style={{ ...S.wrap, alignItems: 'center', justifyContent: 'center', minHeight: 300 }}>
      <svg className="animate-spin" width="22" height="22" viewBox="0 0 24 24"
           fill="none" stroke="#A78BFA" strokeWidth="2">
        <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
      </svg>
    </div>
  )

  return (
    <div style={S.wrap}>

      {/* Header */}
      <div>
        <h1 style={{ fontSize: 24, fontWeight: 800, color: 'var(--text-1f1547)', letterSpacing: '-0.02em' }}>
          {t('settings_title')}
        </h1>
        <p style={{ fontSize: 12.5, color: 'var(--text-9ca3af)', marginTop: 3 }}>{t('settings_subtitle')}</p>
      </div>

      {/* ── Download ─────────────────────────────────────────── */}
      <div style={S.section}>
        <p style={S.sectionTitle}>{t('settings_section_download')}</p>

        <div style={S.row}>
          <div style={S.labelRow}>
            <IconFolder />
            <div>
              <p style={S.label}>{t('settings_output_folder')}</p>
              <p style={S.sub} title={settings.outputDir}>{shortDir}</p>
            </div>
          </div>
          <button onClick={chooseFolder} className="no-drag"
                  style={{ fontSize: 12, fontWeight: 600, color: '#7C3AED',
                           background: 'var(--rgba-124-58-237-0_08)', border: 'none',
                           borderRadius: 8, padding: '6px 12px', cursor: 'pointer' }}>
            {t('convert_change')}
          </button>
        </div>

        <div style={S.row}>
          <div style={S.labelRow}>
            <IconMusic />
            <div>
              <p style={S.label}>{t('settings_default_format')}</p>
              <p style={S.sub}>{t('settings_default_format_sub')}</p>
            </div>
          </div>
          <div style={{ position: 'relative' }}>
            <button onClick={() => setFmtDropOpen(o => !o)} className="no-drag"
                    style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-374151)',
                             background: 'var(--rgba-124-58-237-0_06)', border: '1.5px solid rgba(124,58,237,0.15)',
                             borderRadius: 8, padding: '5px 10px', cursor: 'pointer',
                             display: 'flex', alignItems: 'center', gap: 8, minWidth: 112, justifyContent: 'space-between' }}>
              {settings.defaultFormat}
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.5"
                   style={{ transform: fmtDropOpen ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s', flexShrink: 0 }}>
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
            {fmtDropOpen && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setFmtDropOpen(false)} />
                <div style={{
                  position: 'absolute', top: 'calc(100% + 4px)', right: 0, zIndex: 100, minWidth: 126,
                  background: 'var(--rgba-255-255-255-0_98)', backdropFilter: 'blur(16px)',
                  border: '1px solid rgba(229,221,255,0.7)', borderRadius: 10,
                  boxShadow: '0 8px 24px rgba(124,58,237,0.10), 0 2px 6px rgba(0,0,0,0.05)',
                  padding: 4, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 2
                }}>
                  {FORMATS.map(f => (
                    <button key={f} onClick={() => {
                      update('defaultFormat', f)
                      update('defaultQuality', f === 'MP3' ? '320 kbps' : f === 'MP4' ? '1080p' : 'Original')
                      setFmtDropOpen(false)
                    }}
                      className="no-drag"
                      style={{
                        width: '100%', padding: '6px 10px', fontSize: 12, fontWeight: settings.defaultFormat === f ? 600 : 500,
                        color: settings.defaultFormat === f ? '#7C3AED' : 'var(--text-374151)',
                        background: settings.defaultFormat === f ? 'var(--rgba-124-58-237-0_08)' : 'transparent',
                        border: 'none', borderRadius: 6, cursor: 'pointer', textAlign: 'left',
                        display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', transition: 'background 0.12s'
                      }}
                      onMouseOver={e => { if (settings.defaultFormat !== f) e.currentTarget.style.background = 'var(--rgba-124-58-237-0_04)' }}
                      onMouseOut={e => { if (settings.defaultFormat !== f) e.currentTarget.style.background = 'transparent' }}
                    >
                      {settings.defaultFormat === f ? <svg style={{ flexShrink: 0 }} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg> : <span style={{ width: 12, flexShrink: 0 }} />}
                      <span>{f}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>

        <div style={S.rowLast}>
          <div style={S.labelRow}>
            <IconSlider />
            <div>
              <p style={S.label}>{t('settings_default_quality')}</p>
              <p style={S.sub}>{t('settings_default_quality_sub')}</p>
            </div>
          </div>
          <div style={{ position: 'relative' }}>
            <button onClick={() => setQDropOpen(o => !o)} className="no-drag"
                    style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-374151)',
                             background: 'var(--rgba-124-58-237-0_06)', border: '1.5px solid rgba(124,58,237,0.15)',
                             borderRadius: 8, padding: '5px 10px', cursor: 'pointer',
                             display: 'flex', alignItems: 'center', gap: 8, minWidth: 112, justifyContent: 'space-between' }}>
              {settings.defaultQuality}
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.5"
                   style={{ transform: qDropOpen ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s', flexShrink: 0 }}>
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
            {qDropOpen && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setQDropOpen(false)} />
                <div style={{
                  position: 'absolute', top: 'calc(100% + 4px)', right: 0, zIndex: 100, minWidth: 126,
                  background: 'var(--rgba-255-255-255-0_98)', backdropFilter: 'blur(16px)',
                  border: '1px solid rgba(229,221,255,0.7)', borderRadius: 10,
                  boxShadow: '0 8px 24px rgba(124,58,237,0.10), 0 2px 6px rgba(0,0,0,0.05)',
                  padding: 4, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 2
                }}>
                  {(settings.defaultFormat === 'MP3' ? Q_MP3 : settings.defaultFormat === 'MP4' ? Q_MP4 : Q_ART).map(q => {
                    return (
                      <button key={q} onClick={() => { 
                        update('defaultQuality', q); setQDropOpen(false);
                      }}
                        className="no-drag"
                        style={{
                          width: '100%', padding: '6px 10px', fontSize: 12, fontWeight: settings.defaultQuality === q ? 600 : 500,
                          color: settings.defaultQuality === q ? '#7C3AED' : 'var(--text-374151)',
                          background: settings.defaultQuality === q ? 'var(--rgba-124-58-237-0_08)' : 'transparent',
                          border: 'none', borderRadius: 6, cursor: 'pointer', textAlign: 'left',
                          display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', transition: 'background 0.12s'
                        }}
                        onMouseOver={e => { if (settings.defaultQuality !== q) e.currentTarget.style.background = 'var(--rgba-124-58-237-0_04)' }}
                        onMouseOut={e => { if (settings.defaultQuality !== q) e.currentTarget.style.background = 'transparent' }}
                      >
                        {settings.defaultQuality === q ? <svg style={{ flexShrink: 0 }} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg> : <span style={{ width: 12, flexShrink: 0 }} />}
                        <span>{q}</span>
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── System ───────────────────────────────────────────── */}
      <div style={S.section}>
        <p style={S.sectionTitle}>{t('settings_section_system')}</p>

        <div style={S.row}>
          <div style={S.labelRow}>
            <IconGlobe />
            <div>
              <p style={S.label}>{t('settings_language')}</p>
              <p style={S.sub}>{t('settings_language_sub')}</p>
            </div>
          </div>
          <div style={{ position: 'relative' }}>
            <button onClick={() => setLangDropOpen(o => !o)} className="no-drag"
                    style={{ fontSize: 12, fontWeight: 500, color: 'var(--text-374151)',
                             background: 'var(--rgba-124-58-237-0_06)', border: '1.5px solid rgba(124,58,237,0.15)',
                             borderRadius: 8, padding: '5px 10px', cursor: 'pointer',
                             display: 'flex', alignItems: 'center', gap: 8, minWidth: 112, justifyContent: 'space-between' }}>
              {LANGUAGES.find(l => l.id === (settings.language || activeLang))?.label || 'English'}
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2.5"
                   style={{ transform: langDropOpen ? 'rotate(180deg)' : 'rotate(0)', transition: 'transform 0.2s', flexShrink: 0 }}>
                <polyline points="6 9 12 15 18 9"/>
              </svg>
            </button>
            {langDropOpen && (
              <>
                <div style={{ position: 'fixed', inset: 0, zIndex: 99 }} onClick={() => setLangDropOpen(false)} />
                <div style={{
                  position: 'absolute', top: 'calc(100% + 4px)', right: 0, zIndex: 100, minWidth: 132,
                  background: 'var(--rgba-255-255-255-0_98)', backdropFilter: 'blur(16px)',
                  border: '1px solid rgba(229,221,255,0.7)', borderRadius: 10,
                  boxShadow: '0 8px 24px rgba(124,58,237,0.10), 0 2px 6px rgba(0,0,0,0.05)',
                  padding: 4, overflow: 'hidden', display: 'flex', flexDirection: 'column', gap: 2
                }}>
                  {LANGUAGES.map(lang => {
                    const selectedLang = settings.language || activeLang
                    return (
                      <button key={lang.id} onClick={() => {
                                update('language', lang.id)
                                setLangDropOpen(false)
                              }}
                              className="no-drag"
                              style={{
                                width: '100%', padding: '6px 10px', fontSize: 12, fontWeight: selectedLang === lang.id ? 600 : 500,
                                color: selectedLang === lang.id ? '#7C3AED' : 'var(--text-374151)',
                                background: selectedLang === lang.id ? 'var(--rgba-124-58-237-0_08)' : 'transparent',
                                border: 'none', borderRadius: 6, cursor: 'pointer', textAlign: 'left',
                                transition: 'background 0.12s', display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap'
                              }}
                              onMouseOver={e => { if (selectedLang !== lang.id) e.currentTarget.style.background = 'var(--rgba-124-58-237-0_04)' }}
                              onMouseOut={e => { if (selectedLang !== lang.id) e.currentTarget.style.background = 'transparent' }}
                      >
                        {selectedLang === lang.id ? <svg style={{ flexShrink: 0 }} width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="3"><polyline points="20 6 9 17 4 12" /></svg> : <span style={{ width: 12, flexShrink: 0 }} />}
                        <span>{lang.label}</span>
                      </button>
                    )
                  })}
                </div>
              </>
            )}
          </div>
        </div>

        <div style={S.row}>
          <div style={S.labelRow}>
            <IconRocket />
            <div>
              <p style={S.label}>{t('settings_autostart')}</p>
              <p style={S.sub}>{t('settings_autostart_sub')}</p>
            </div>
          </div>
          <Toggle value={settings.autoStart} onChange={v => update('autoStart', v)} />
        </div>

        <div style={S.rowLast}>
          <div style={S.labelRow}>
            <IconBell />
            <div>
              <p style={S.label}>{t('settings_notifications')}</p>
              <p style={S.sub}>{t('settings_notifications_sub')}</p>
            </div>
          </div>
          <Toggle value={settings.notifications} onChange={v => update('notifications', v)} />
        </div>
      </div>

      {/* ── About ────────────────────────────────────────────── */}
      <div style={S.section}>
        <p style={S.sectionTitle}>{t('settings_section_about')}</p>

        <div style={S.row}>
          <div style={S.labelRow}>
            <IconInfo />
            <p style={S.label}>MediaFlow</p>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <p style={{ fontSize: 12, color: 'var(--text-9ca3af)' }}>v{version}</p>
              <button onClick={handleUpdateAction}
                      disabled={checkingUpdate || downloadingUpdate} className="no-drag"
                      style={{ fontSize: 12, fontWeight: 600,
                               color: (updateReady || hasUpdate) ? 'var(--bg-white)' : '#7C3AED',
                               background: updateReady
                                 ? 'linear-gradient(135deg,#059669,#10B981)'
                                 : hasUpdate
                                 ? 'linear-gradient(135deg,#7C3AED,#8B5CF6)'
                                 : 'var(--rgba-124-58-237-0_08)',
                               border: 'none', borderRadius: 8, padding: '6px 12px',
                               cursor: (checkingUpdate || downloadingUpdate) ? 'not-allowed' : 'pointer',
                               opacity: (checkingUpdate || downloadingUpdate) ? 0.65 : 1,
                               transition: 'all 0.2s' }}>
                {checkingUpdate
                  ? 'Checking…'
                  : downloadingUpdate
                  ? `Downloading ${downloadPct}%…`
                  : updateReady
                  ? 'Restart & Install'
                  : hasUpdate
                  ? (canAutoUpdate ? 'Update Now' : 'Download ↗')
                  : t('settings_check_update')}
              </button>
            </div>
            {updateStatus && (
              <p style={{ fontSize: 11, color: updateStatus.includes('✓') ? '#10B981' : updateStatus.includes('available') ? '#F59E0B' : 'var(--text-9ca3af)' }}>
                {updateStatus}
              </p>
            )}
          </div>
        </div>

        <div style={S.row}>
          <div style={S.labelRow}>
            <IconTerminal />
            <p style={S.label}>yt-dlp version</p>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-9ca3af)', fontFamily: 'monospace' }}>{ytdlpVer}</p>
        </div>

        <div style={S.row}>
          <div style={S.labelRow}>
            <IconTerminal />
            <p style={S.label}>FFmpeg version</p>
          </div>
          <p style={{ fontSize: 12, color: 'var(--text-9ca3af)', fontFamily: 'monospace' }}>{ffmpegVer}</p>
        </div>

        {/* ── Developer Credit ── */}
        <div style={S.rowLast}>
          <div style={S.labelRow}>
            <IconCode />
            <div>
              <p style={S.label}>{t('settings_developer')}</p>
              <p style={S.sub}>{t('settings_developer_sub')}</p>
            </div>
          </div>
          <p style={{
            fontSize: 12,
            fontWeight: 700,
            background: 'linear-gradient(135deg, #7C3AED, #9B5CF6)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            fontFamily: 'monospace',
            letterSpacing: '0.02em',
          }}>Ellan Fvnky</p>
        </div>

      </div>


      {/* Floating Save Settings Pop-up Bar (only visible when there are unsaved changes or just saved) */}
      {(hasChanges || saved) && (
        <div
          className="fade-in"
          style={{
            position: 'sticky',
            bottom: 14,
            zIndex: 50,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 14,
            padding: '10px 14px 10px 18px',
            borderRadius: 14,
            background: saved ? 'var(--rgba-16-185-129-0_10)' : 'var(--rgba-255-255-255-0_97)',
            backdropFilter: 'blur(12px)',
            border: saved ? '1px solid rgba(16, 185, 129, 0.35)' : '1px solid var(--rgba-229-221-255-0_7)',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.16), 0 2px 6px rgba(124, 58, 237, 0.10)',
          }}
        >
          <span style={{ fontSize: 13, fontWeight: 600, color: saved ? '#10B981' : 'var(--text-1f1547)' }}>
            {saved ? `✓ ${t('settings_saved')}` : t('settings_unsaved')}
          </span>
          {hasChanges && !saved && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <button
                onClick={resetChanges}
                className="no-drag"
                style={{
                  padding: '7px 14px',
                  borderRadius: 9,
                  background: 'var(--bg-f3f4f6)',
                  color: 'var(--text-4b5563)',
                  fontSize: 12.5,
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                }}
              >
                {t('settings_reset')}
              </button>
              <button
                onClick={save}
                className="no-drag"
                style={{
                  padding: '7px 18px',
                  borderRadius: 9,
                  background: 'linear-gradient(135deg, #8B5CF6, #7C3AED)',
                  color: '#FFFFFF',
                  fontSize: 12.5,
                  fontWeight: 600,
                  border: 'none',
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(124, 58, 237, 0.25)',
                }}
              >
                {t('settings_save_btn')}
              </button>
            </div>
          )}
        </div>
      )}


    </div>
  )
}

function Toggle({ value, onChange }) {
  return (
    <button onClick={() => onChange(!value)} className="no-drag"
            style={{ width: 42, height: 24, borderRadius: 12, border: 'none', cursor: 'pointer',
                     background: value ? '#7C3AED' : 'var(--bg-e5e7eb)', transition: 'background 0.2s',
                     position: 'relative', flexShrink: 0 }}>
      <span style={{ position: 'absolute', top: 3, width: 18, height: 18, borderRadius: '50%',
                     background: '#FFFFFF', transition: 'left 0.2s',
                     left: value ? 21 : 3,
                     boxShadow: '0 1px 4px rgba(0,0,0,0.22)' }} />
    </button>
  )
}
