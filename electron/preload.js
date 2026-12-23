/**
 * MediaFlow â€“ Preload Script
 * Secure bridge between Electron main process and React renderer.
 */
const { contextBridge, ipcRenderer } = require('electron')

contextBridge.exposeInMainWorld('api', {
  // â”€â”€ Window controls â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  minimize:    ()       => ipcRenderer.send('window-minimize'),
  maximize:    ()       => ipcRenderer.send('window-maximize'),
  closeWindow: ()       => ipcRenderer.send('window-close'),

  // â”€â”€ Folder â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  chooseFolder:      ()     => ipcRenderer.invoke('choose-folder'),
  getDownloadsDir:   ()     => ipcRenderer.invoke('get-downloads-dir'),

  // â”€â”€ Video info â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  fetchInfo:    (url)         => ipcRenderer.invoke('fetch-info', url),

  // â”€â”€ Download â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  startDownload: (opts)       => ipcRenderer.invoke('start-download', opts),
  cancelDownload: ()          => ipcRenderer.send('cancel-download'),
  getStreamUrl:   (url)       => ipcRenderer.invoke('get-stream-url', url),



  // â”€â”€ Progress listener â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  onProgress: (cb) => {
    ipcRenderer.on('download-progress', (_, data) => cb(data))
    return () => ipcRenderer.removeAllListeners('download-progress')
  },

  // â”€â”€ yt-dlp â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  checkYtdlp: ()              => ipcRenderer.invoke('check-ytdlp'),
  ytdlpSearch: (query)        => ipcRenderer.invoke('ytdlp-search', query),
  ytdlpStreamPort: ()         => ipcRenderer.invoke('ytdlp-stream-port'),
  onYtdlpStatus: (cb) => {
    ipcRenderer.on('ytdlp-status', (_, msg) => cb(msg))
    return () => ipcRenderer.removeAllListeners('ytdlp-status')
  },

  // ── App update ───────────────────────────────────────────────────────────
  onAppUpdateStatus: (cb) => {
    const h = (_, data) => cb(data)
    ipcRenderer.on('app-update-status', h)
    return () => ipcRenderer.removeListener('app-update-status', h)
  },
  downloadAppUpdate: () => ipcRenderer.invoke('download-app-update'),
  installAppUpdate:  () => ipcRenderer.invoke('install-app-update'),

  // â”€â”€ History â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  getHistory:   ()            => ipcRenderer.invoke('get-history'),
  clearHistory: ()            => ipcRenderer.invoke('clear-history'),

  // â”€â”€ File ops â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  openFile:      (filepath)   => ipcRenderer.invoke('open-file', filepath),
  showInFolder:  (filepath)   => ipcRenderer.invoke('show-in-folder', filepath),
  readFolder:    (folderPath) => ipcRenderer.invoke('read-folder', folderPath),
  deleteFile:    (filepath)   => ipcRenderer.invoke('delete-file', filepath),

  // â”€â”€ Thumbnail (load local cached image as base64) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  getThumbnail:  (thumbPath)  => ipcRenderer.invoke('get-thumbnail', thumbPath),

  // â”€â”€ Platform â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  detectPlatform: (url)       => ipcRenderer.invoke('detect-platform', url),
  isTikTok:       (url)       => ipcRenderer.invoke('is-tiktok', url),

  // â”€â”€ Chords â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  searchChords:   (query)     => ipcRenderer.invoke('search-chords', query),
  getChordDetail: (url)       => ipcRenderer.invoke('get-chord-detail', url),

  // â”€â”€ Settings â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  readMetadata: (inputPath) => ipcRenderer.invoke('read-metadata', inputPath),
  editMetadata: (inputPath, outputPath, metadata) => ipcRenderer.invoke('edit-metadata', inputPath, outputPath, metadata),
  trimAudio:    (inputPath, outputPath, startSec, endSec, opts) => ipcRenderer.invoke('trim-audio', inputPath, outputPath, startSec, endSec, opts),
  getSettings:     ()       => ipcRenderer.invoke('get-settings'),
  saveSettings:    (s)      => ipcRenderer.invoke('save-settings', s),
  getYtdlpVersion: ()       => ipcRenderer.invoke('get-ytdlp-version'),
  getFfmpegVersion: ()      => ipcRenderer.invoke('get-ffmpeg-version'),
  checkAppUpdate:  ()       => ipcRenderer.invoke('check-app-update'),
  openExternal:    (url)    => ipcRenderer.invoke('open-external', url),

  // â”€â”€ Stats â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  getStats: ()                => ipcRenderer.invoke('get-stats'),
  getPing:  ()                => ipcRenderer.invoke('get-ping'),

  // â”€â”€ Audio Tools (local file converter) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  chooseInputFile:   ()       => ipcRenderer.invoke('choose-input-file'),
  convertFile:       (opts)   => ipcRenderer.invoke('convert-file', opts),
  onConvertProgress: (cb) => {
    ipcRenderer.on('convert-progress', (_, data) => cb(data))
    return () => ipcRenderer.removeAllListeners('convert-progress')
  },

  // â”€â”€ Tray navigation â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  onTrayNavigate: (cb) => {
    const h = (_, page) => cb(page)
    ipcRenderer.on('tray-navigate', h)
    return () => ipcRenderer.removeListener('tray-navigate', h)
  },

  // ── Bug Report Cooldown ──────────────────────────────────────────────────
  checkBugCooldown: ()        => ipcRenderer.invoke('bug-report:check-cooldown'),
  setBugCooldown:   ()        => ipcRenderer.invoke('bug-report:set-cooldown'),

  // â”€â”€ AI Stem Separator â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  ai: {
    getEngineStatus: (modelId) => ipcRenderer.invoke('ai:get-engine-status', modelId),
    installEngine:   ()        => ipcRenderer.invoke('ai:install-engine'),
    downloadModel:   (modelId) => ipcRenderer.invoke('ai:download-model', modelId),
    getHardwareInfo: ()        => ipcRenderer.invoke('ai:get-hardware-info'),
    getModels:       ()        => ipcRenderer.invoke('ai:get-models'),
    getQueue:        ()        => ipcRenderer.invoke('ai:get-queue'),
    addJob:          (args)    => ipcRenderer.invoke('ai:add-job', args),
    cancelJob:       (jobId)   => ipcRenderer.invoke('ai:cancel-job', jobId),
    removeJob:       (jobId)   => ipcRenderer.invoke('ai:remove-job', jobId),
    saveStem:        (tempPath, destDir, filename) => ipcRenderer.invoke('ai:save-stem', tempPath, destDir, filename),
    readAudio:       (filepath) => ipcRenderer.invoke('ai:read-audio', filepath),
    getAudioPeaks:   (filepath) => ipcRenderer.invoke('ai:get-audio-peaks', filepath),
    getAudioServerPort: () => ipcRenderer.invoke('ai:get-audio-server-port'),
    chooseAudioFiles:()        => ipcRenderer.invoke('ai:choose-audio-files'),
    onEngineInstallProgress: (cb) => {
      const h = (_, data) => cb(data)
      ipcRenderer.on('ai-engine-install-progress', h)
      return () => ipcRenderer.removeListener('ai-engine-install-progress', h)
    },
    onEngineInstallCompleted: (cb) => {
      const h = () => cb()
      ipcRenderer.on('ai-engine-install-completed', h)
      return () => ipcRenderer.removeListener('ai-engine-install-completed', h)
    },
    onEngineInstallFailed: (cb) => {
      const h = (_, data) => cb(data)
      ipcRenderer.on('ai-engine-install-failed', h)
      return () => ipcRenderer.removeListener('ai-engine-install-failed', h)
    },
    onModelInstallProgress: (cb) => {
      const h = (_, data) => cb(data)
      ipcRenderer.on('ai-model-install-progress', h)
      return () => ipcRenderer.removeListener('ai-model-install-progress', h)
    },
    onModelInstallCompleted: (cb) => {
      const h = (_, data) => cb(data)
      ipcRenderer.on('ai-model-install-completed', h)
      return () => ipcRenderer.removeListener('ai-model-install-completed', h)
    },
    onModelInstallFailed: (cb) => {
      const h = (_, data) => cb(data)
      ipcRenderer.on('ai-model-install-failed', h)
      return () => ipcRenderer.removeListener('ai-model-install-failed', h)
    },
    onQueueUpdate: (cb) => {
      const h = (_, data) => cb(data)
      ipcRenderer.on('ai-queue-update', h)
      return () => ipcRenderer.removeListener('ai-queue-update', h)
    }
  },

  // â”€â”€ System Info â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
  getSystemInfo: ()           => ipcRenderer.invoke('get-system-info'),
})

// â”€â”€ Developer Center Bridge â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
contextBridge.exposeInMainWorld('devAPI', {

  // Auth
  validateDevAccess:  (key)            => ipcRenderer.invoke('dev:validateAccess', key),
  isDevDevice:        ()               => ipcRenderer.invoke('dev:isDevDevice'),

  // Remote Config
  fetchRemoteConfig:  ()               => ipcRenderer.invoke('dev:config:fetch'),
  saveRemoteConfig:   (json)           => ipcRenderer.invoke('dev:config:save', json),
  refreshConfig:      ()               => ipcRenderer.invoke('dev:config:refresh'),
  saveFeatureFlags:   (flags)          => ipcRenderer.invoke('dev:config:saveFlags', flags),

  // Maintenance
  toggleMaintenance:  (en, msg, time)  => ipcRenderer.invoke('dev:maintenance:toggle', { enabled: en, message: msg, returnTime: time }),
  getMaintenance:     ()               => ipcRenderer.invoke('dev:maintenance:get'),   // â† BARU

  // Announcements
  sendAnnouncement:   (msg, enabled, title, type, dismissible) =>
                        ipcRenderer.invoke('dev:announcement:send', { message: msg, enabled, title, type, dismissible }),
  getAnnouncement:    ()               => ipcRenderer.invoke('dev:announcement:get'),

  // Update Control
  saveUpdateControl:  (data)           => ipcRenderer.invoke('dev:update:saveControl', data),

  // System Actions
  clearCache:         ()               => ipcRenderer.invoke('dev:system:clearCache'),
  restartApp:         ()               => ipcRenderer.invoke('dev:system:restart'),
  disableDownloads:   (disabled, platforms) => ipcRenderer.invoke('dev:system:disableDownloads', disabled, platforms),

  // Logs
  getLogs:            (filter)         => ipcRenderer.invoke('dev:logs:get', filter),
  clearLogs:          ()               => ipcRenderer.invoke('dev:logs:clear'),

  // Performance & Status
  getSystemStatus:    ()               => ipcRenderer.invoke('dev:system:status'),
  getPerformanceStats:()               => ipcRenderer.invoke('dev:system:perfStats'),

  // Push events: main â†’ renderer
  onLog: (cb) => {
    const h = (_, entry) => cb(entry)
    ipcRenderer.on('dev:push:log', h)
    return () => ipcRenderer.removeListener('dev:push:log', h)
  },
  onConfigUpdate: (cb) => {
    const h = (_, cfg) => cb(cfg)
    ipcRenderer.on('dev:push:configUpdate', h)
    return () => ipcRenderer.removeListener('dev:push:configUpdate', h)
  },
  onDevCenterOpen: (cb) => {
    const h = () => cb()
    ipcRenderer.on('dev:shortcut:open', h)
    return () => ipcRenderer.removeListener('dev:shortcut:open', h)
  },
  onMaintenanceChange: (cb) => {
    const h = (_, state) => cb(state)
    ipcRenderer.on('dev:push:maintenanceChange', h)
    return () => ipcRenderer.removeListener('dev:push:maintenanceChange', h)
  },

  // [SIM] Buka window kedua sebagai user biasa
  openUserSimulator: (options) => ipcRenderer.invoke('dev:sim:openUserWindow', options),
})


