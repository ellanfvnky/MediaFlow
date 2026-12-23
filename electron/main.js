'use strict'

const { app, BrowserWindow } = require('electron')

// Increase memory limit for Web Audio API decoding in renderer
app.commandLine.appendSwitch('js-flags', '--max-old-space-size=4096')

// â”€â”€ Single Instance Lock â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const gotLock = app.requestSingleInstanceLock()
if (!gotLock) { app.quit(); process.exit(0) }

// â”€â”€ Core Modules â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
const { createWindow, getMainWindow } = require('./windows/createWindow')
const { createTray }                  = require('./tray/tray')
const { setupAutoUpdater }            = require('./services/updaterService')

// â”€â”€ IPC Modules (auto-register saat di-require) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
require('./ipc/download')
require('./ipc/history')
require('./ipc/settings')
require('./ipc/stats')
require('./ipc/updater')
require('./ipc/file')
require('./ipc/platform')
require('./ipc/converter')
require('./ipc/search')      // ← AI Search
require('./ipc/chord')       // ← Chord Search
require('./ipc/ai')
require('./ipc/audioTools')          // ← AI Stem Separator

// ————————————————————————————————————————————————————————————————————————————————
const { protocol } = require('electron')
protocol.registerSchemesAsPrivileged([
  { scheme: 'mf-media', privileges: { secure: true, standard: true, supportFetchAPI: true, bypassCSP: true, corsEnabled: true, stream: true } }
])

// â”€â”€ Local Audio Server â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
// Spin up a tiny HTTP server on a random port to serve temp audio files.
// This is the ONLY reliable way to feed local .wav files to WaveSurfer/Chromium
// because <audio> elements reject blob:, file://, and custom protocol URLs
// with "Media load rejected by URL safety check".
const http = require('http')
const fs = require('fs')
const audioPath = require('path')

let audioServerPort = 0

const audioServer = http.createServer((req, res) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    res.writeHead(204, {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET',
      'Access-Control-Allow-Headers': '*',
    })
    return res.end()
  }

    if (req.url.startsWith('/proxy?url=')) {
      const target = decodeURIComponent(req.url.replace('/proxy?url=', ''))
      const { spawn } = require('child_process')
      const { YTDLP_EXE } = require('./constants/paths')
      const { jsRuntimeArgs, tiktokArgs } = require('./services/ytdlpService')
      
      const args = ['-o', '-', '-f', 'bestaudio', ...jsRuntimeArgs(), target, ...tiktokArgs()]
      const ytdlp = spawn(YTDLP_EXE, args, { windowsHide: true })
      
      res.writeHead(200, {
        'Content-Type': 'audio/webm', // typically webm or m4a
        'Access-Control-Allow-Origin': '*',
        'Accept-Ranges': 'none' // Streaming directly, no seeking
      })
      
      ytdlp.stdout.pipe(res)
      
      ytdlp.stderr.on('data', (d) => {
        // console.log('[yt-dlp stream]', d.toString())
      })
      
      req.on('close', () => {
        ytdlp.kill()
      })
      return
    }

    const filepath = decodeURIComponent(req.url.slice(1)) // strip leading /
  
  if (!fs.existsSync(filepath)) {
    res.writeHead(404, { 'Access-Control-Allow-Origin': '*' })
    return res.end('Not found: ' + filepath)
  }

  const stat = fs.statSync(filepath)
  const ext = audioPath.extname(filepath).toLowerCase()
  const mimeMap = { '.wav': 'audio/wav', '.mp3': 'audio/mpeg', '.flac': 'audio/flac', '.m4a': 'audio/mp4' }
  const contentType = mimeMap[ext] || 'application/octet-stream'

  // Support Range requests for seeking
  const range = req.headers.range
  if (range) {
    const parts = range.replace(/bytes=/, '').split('-')
    const start = parseInt(parts[0], 10)
    const end = parts[1] ? parseInt(parts[1], 10) : stat.size - 1
    res.writeHead(206, {
      'Content-Range': `bytes ${start}-${end}/${stat.size}`,
      'Accept-Ranges': 'bytes',
      'Content-Length': end - start + 1,
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
    })
    fs.createReadStream(filepath, { start, end }).pipe(res)
  } else {
    res.writeHead(200, {
      'Content-Length': stat.size,
      'Content-Type': contentType,
      'Access-Control-Allow-Origin': '*',
    })
    fs.createReadStream(filepath).pipe(res)
  }
})

audioServer.listen(0, '127.0.0.1', () => {
  audioServerPort = audioServer.address().port
  global.audioServerPort = audioServerPort
  console.log(`[MediaFlow] Audio server running on http://127.0.0.1:${audioServerPort}`)
})

// â”€â”€ App Lifecycle â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
app.whenReady().then(() => {

  // Set App User Model ID agar notifikasi Windows tampil "MediaFlow" bukan "electron.app.Electron"
  app.setAppUserModelId('MediaFlow')

  // Inisialisasi remoteConfig lebih awal agar path tersedia sebelum IPC apapun dipanggil
  
  // Inisialisasi default folders (IDM style)
  const { initDefaultFolders } = require('./ipc/settings')
  initDefaultFolders()

  const isHidden = process.argv.includes('--hidden')
  createWindow(isHidden)
  createTray()
  setupAutoUpdater()

  // Fokuskan window existing jika ada second instance yang mencoba buka
  app.on('second-instance', (event, commandLine) => {
    const win = getMainWindow()
    if (win) {
      if (!commandLine.includes('--hidden')) {
        win.show()
        win.focus()
      }
    }
  })
})

app.on('window-all-closed', () => { if (process.platform !== 'darwin') return; app.quit() })
app.on('activate',           () => { if (BrowserWindow.getAllWindows().length === 0) createWindow() })
app.on('before-quit',        () => { app.isQuiting = true })

// Export for IPC handlers
module.exports = { get audioServerPort() { return audioServerPort } }

