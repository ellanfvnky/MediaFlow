/**
 * MediaFlow â€“ Root App
 * Single cohesive window layout matching macOS reference design.
 */
import { useState, useEffect, useCallback, useRef } from 'react'
import TitleBar    from './components/TitleBar'
import Sidebar     from './components/Sidebar'
import StatsBar    from './components/StatsBar'
import SplashScreen from './components/SplashScreen'
import UpdateModal  from './components/UpdateModal'
// â”€â”€ Pages â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
import ConvertPage        from './pages/ConvertPage'
import HistoryPage        from './pages/HistoryPage'
import FilesPage          from './pages/FilesPage'
import SettingsPage       from './pages/SettingsPage'
import AudioToolsPage     from './pages/AudioToolsPage'
import { AISearchPage }   from './pages/AISearchPage'
import ChordPage          from './pages/ChordPage'


// â”€â”€ Update dismiss helpers (localStorage) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const DISMISS_KEY   = 'mf_update_dismiss'
const ONE_WEEK_MS   = 7 * 24 * 60 * 60 * 1000

function shouldShowUpdate(version) {
  try {
    const raw = localStorage.getItem(DISMISS_KEY)
    if (!raw) return true
    const { dismissedVersion, until } = JSON.parse(raw)
    if (dismissedVersion !== version) return true
    if (Date.now() > until) return true
    return false
  } catch {
    return true
  }
}

function saveDismiss(version) {
  try {
    localStorage.setItem(DISMISS_KEY, JSON.stringify({
      dismissedVersion: version,
      until: Date.now() + ONE_WEEK_MS,
    }))
  } catch (_) {}
}


// â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€

export default function App() {
  const [showSplash, setShowSplash]           = useState(true)
  const [page, setPage]                       = useState('convert')
  const [stats, setStats]                     = useState(null)
  const [ytdlpMsg, setYtdlpMsg]               = useState('')
  const [historyKey, setHistKey]              = useState(0)
  const [updateInfo, setUpdateInfo]           = useState(null)
  const [showUpdateModal, setShowUpdateModal] = useState(false)


  // â”€â”€ Download state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [downloading, setDl]   = useState(false)
  const [pct, setPct]          = useState(0)
  const [status, setStat]      = useState('')
  const [dlErr, setDlErr]      = useState('')
  const [done, setDone]        = useState(false)
  const unsubRef               = useRef(null)

  // â”€â”€ URL state â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  const [url, setUrl]         = useState('')
  const [platform, setPl]     = useState(null)
  const [isTikTok, setTT]     = useState(false)

  const refreshStats = useCallback(async () => {
    const s = await window.api.getStats()
    setStats(s)
  }, [])

  const refreshStatsOnly = useCallback(async () => {
    const s = await window.api.getStats()
    setStats(prev => ({ ...s, ping: prev?.ping ?? s?.ping }))
  }, [])

  const resetHistoryStats = useCallback(() => {
    setStats(prev => prev ? { ...prev, totalDownloads: 0, timeSaved: '0m', totalSize: '0 MB' } : prev)
  }, [])

  const refreshPing = useCallback(async () => {
    const s = await window.api.getPing()
    setStats(prev => prev ? { ...prev, ping: s?.ping ?? prev.ping } : prev)
  }, [])

  // â”€â”€ Listen navigasi dari system tray â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (!window.api?.onTrayNavigate) return
    const unsub = window.api.onTrayNavigate((targetPage) => {
      setPage(targetPage)
    })
    return () => { try { unsub?.() } catch (_) {} }
  }, [])

  // â”€â”€ Listen dev center shortcut dari main process â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  useEffect(() => {
    if (!window.devAPI?.onDevCenterOpen) return
    const unsub = window.devAPI.onDevCenterOpen(() => {
      
    })
    return unsub
  }, [])

  useEffect(() => {
    document.documentElement.classList.remove('dark-theme')
    localStorage.removeItem('mf_theme')
  }, [])

  useEffect(() => {
    refreshStats()
  }, [refreshStats])

  useEffect(() => {
    const interval = setInterval(refreshPing, 20000)
    return () => clearInterval(interval)
  }, [refreshPing])

  // ── Listen app-update-status (electron-updater) ──────────────────────────
  useEffect(() => {
    if (!window.api?.onAppUpdateStatus) return
    const unsub = window.api.onAppUpdateStatus((data) => {
      if (!data) return
      if (data.status === 'available') {
        const ver = data.version || ''
        setUpdateInfo({
          status: 'available',
          version: ver,
          notes: data.notes || '',
          downloadUrl: data.downloadUrl || '',
          canAutoUpdate: data.canAutoUpdate !== false,
          percent: 0,
        })
        if (shouldShowUpdate(ver)) setShowUpdateModal(true)
      } else if (data.status === 'downloading') {
        setUpdateInfo(prev => ({
          ...(prev || {}),
          status: 'downloading',
          percent: data.percent ?? prev?.percent ?? 0,
          bytesPerSecond: data.bytesPerSecond || 0,
          transferred: data.transferred || 0,
          total: data.total || 0,
        }))
      } else if (data.status === 'downloaded') {
        setUpdateInfo(prev => ({
          ...(prev || {}),
          status: 'downloaded',
          version: data.version || prev?.version || '',
          notes: data.notes || prev?.notes || '',
          percent: 100,
        }))
        setShowUpdateModal(true)
      } else if (data.status === 'error') {
        setUpdateInfo(prev => prev ? ({
          ...prev,
          status: 'error',
          error: data.message || 'Update failed.',
          downloadUrl: data.downloadUrl || prev.downloadUrl,
        }) : prev)
      }
    })
    return () => { try { unsub?.() } catch (_) {} }
  }, [])

  const onDownloadDone = useCallback(() => {
    refreshStats()
    setHistKey(k => k + 1)
  }, [refreshStats])

  // ── Update modal handlers ─────────────────────────────────────────────────
  const handleUpdateLater = (dontShow) => {
    if (dontShow && updateInfo?.version) saveDismiss(updateInfo.version)
    setShowUpdateModal(false)
  }

  const handleUpdateNow = async () => {
    if (updateInfo?.canAutoUpdate && window.api?.downloadAppUpdate) {
      setUpdateInfo(prev => ({ ...(prev || {}), status: 'downloading', percent: 0 }))
      const res = await window.api.downloadAppUpdate()
      if (res?.error) {
        setUpdateInfo(prev => ({
          ...(prev || {}),
          status: 'error',
          error: res.error,
          downloadUrl: res.fallbackUrl || prev?.downloadUrl,
        }))
      }
    } else {
      setShowUpdateModal(false)
      window.api?.openExternal?.(updateInfo?.downloadUrl || 'https://github.com/ellanfvnky/MediaFlow/releases/latest')
    }
  }

  const handleInstallNow = () => {
    window.api?.installAppUpdate?.()
  }

  const handleFallbackDownload = () => {
    setShowUpdateModal(false)
    window.api?.openExternal?.(updateInfo?.downloadUrl || 'https://github.com/ellanfvnky/MediaFlow/releases/latest')
  }

  const renderPage = () => {
    switch (page) {
      case 'convert':   return (
        <ConvertPage
          onDownloadComplete={onDownloadDone}
          onNavigate={setPage}
          downloading={downloading} setDl={setDl}
          pct={pct} setPct={setPct}
          status={status} setStat={setStat}
          dlErr={dlErr} setDlErr={setDlErr}
          done={done} setDone={setDone}
          unsubRef={unsubRef}
          url={url} setUrl={setUrl}
          platform={platform} setPl={setPl}
          isTikTok={isTikTok} setTT={setTT}
          downloadBlocked={false}
          isAdmin={false}
        />
      )
      case 'history':   return <HistoryPage refreshKey={historyKey} onClearAll={resetHistoryStats} />
      case 'files':
      case 'downloads': return <FilesPage onFileDeleted={refreshStatsOnly} />
      case 'settings':  return <SettingsPage />
      case 'ai-search':    return <AISearchPage onDownloadDone={onDownloadDone} />
      case 'audio-tools':  return <AudioToolsPage />
      default:          return (
        <ConvertPage
          onDownloadComplete={onDownloadDone}
          onNavigate={setPage}
          downloading={downloading} setDl={setDl}
          pct={pct} setPct={setPct}
          status={status} setStat={setStat}
          dlErr={dlErr} setDlErr={setDlErr}
          done={done} setDone={setDone}
          unsubRef={unsubRef}
          url={url} setUrl={setUrl}
          platform={platform} setPl={setPl}
          isTikTok={isTikTok} setTT={setTT}
          downloadBlocked={false}
          isAdmin={false}
        />
      )
    }
  }


  return (
    <div className="app-bg">

      {showSplash && (
        <SplashScreen
          onDone={() => setShowSplash(false)}
          onUpdateFound={(r) => {
            if (!r?.hasUpdate) return
            setUpdateInfo({
              status: 'available',
              version: r.latest,
              notes: r.notes || '',
              downloadUrl: r.downloadUrl || '',
              canAutoUpdate: !!r.canAutoUpdate,
              percent: 0,
            })
            if (shouldShowUpdate(r.latest)) setShowUpdateModal(true)
          }}
        />
      )}
      

      {ytdlpMsg && (
        <div className="ytdlp-toast fade-in">
          <svg className="animate-spin" width="11" height="11" viewBox="0 0 24 24"
               fill="none" stroke="currentColor" strokeWidth="3">
            <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
          </svg>
          {ytdlpMsg}
        </div>
      )}

      <div className="app-window">
        <TitleBar onNavigate={setPage} splashDone={!showSplash} />
        <div className="app-body">
          <Sidebar activePage={page} onNavigate={setPage} stats={stats} featureFlags={{}} />
          <div className="app-right">
                          <div className="app-content page-wrapper" style={{ position: 'relative', overflowY: page === 'chords' ? 'hidden' : undefined }}>
                {/* Halaman yang TETAP MOUNTED */}
                <div className={page === 'chords' ? 'page-transition' : ''} style={{ display: page === 'chords' ? 'flex' : 'none', flex: 1, flexDirection: 'column', minHeight: 0 }}>
                  <ChordPage />
                </div>
                {/* AISearchPage selalu mounted agar search state tidak hilang saat pindah tab */}
                <div className={page === 'ai-search' ? 'page-transition' : ''} style={{ display: page === 'ai-search' ? 'flex' : 'none', flex: 1, flexDirection: 'column', minHeight: 0 }}>
                  <AISearchPage onDownloadDone={onDownloadDone} />
                </div>
                {/* AudioToolsPage selalu mounted agar file & tab aktif tidak hilang */}
                <div className={page === 'audio-tools' ? 'page-transition' : ''} style={{
                  display: page === 'audio-tools' ? 'flex' : 'none', flex: 1, flexDirection: 'column', minHeight: 0
                }}>
                  <AudioToolsPage />
                </div>
                {/* FilesPage selalu mounted agar filter & search tidak hilang */}
                <div className={(page === 'files' || page === 'downloads') ? 'page-transition' : ''} style={{
                  display: (page === 'files' || page === 'downloads') ? 'flex' : 'none', flex: 1, flexDirection: 'column', minHeight: 0
                }}>
                  <FilesPage
                    isActive={page === 'files' || page === 'downloads'}
                    refreshKey={historyKey}
                    onFileDeleted={refreshStatsOnly}
                  />
                </div>
                {page !== 'chords' && page !== 'ai-search' && page !== 'audio-tools' && page !== 'files' && page !== 'downloads' && (
                  <div key={page} className="page-transition" style={{ flex: 1, flexDirection: 'column', minHeight: 0, display: 'flex' }}>
                    {renderPage()}
                  </div>
                )}
              </div>
            <StatsBar stats={stats} />
          </div>
        </div>
      </div>

      {showUpdateModal && updateInfo && (
        <UpdateModal
          version={updateInfo.version}
          notes={updateInfo.notes}
          status={updateInfo.status || 'available'}
          percent={updateInfo.percent || 0}
          bytesPerSecond={updateInfo.bytesPerSecond || 0}
          transferred={updateInfo.transferred || 0}
          total={updateInfo.total || 0}
          error={updateInfo.error || ''}
          canAutoUpdate={updateInfo.canAutoUpdate !== false}
          onUpdate={handleUpdateNow}
          onInstall={handleInstallNow}
          onFallback={handleFallbackDownload}
          onLater={handleUpdateLater}
        />
      )}

    </div>
  )
}



