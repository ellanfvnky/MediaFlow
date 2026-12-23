'use strict'

const { ipcMain } = require('electron')
const { execFile, spawn } = require('child_process')
const http = require('http')
const fs = require('fs')
const path = require('path')
const os = require('os')
const { YTDLP_EXE } = require('../constants/paths')
const { jsRuntimeArgs } = require('../services/ytdlpService')

// ── Temp file cache ───────────────────────────────────────────────────────────
// Maps SoundCloud URL -> { path, ready, downloadingCallbacks }
const tempCache = new Map()

function getTempEntry (targetUrl) {
  if (!tempCache.has(targetUrl)) {
    const tmpPath = path.join(os.tmpdir(), `mf_sc_${Date.now()}.mp3`)
    tempCache.set(targetUrl, { path: tmpPath, ready: false, callbacks: [] })
  }
  return tempCache.get(targetUrl)
}

function downloadSoundCloud (targetUrl, entry) {
  if (entry.downloading) return // already running
  entry.downloading = true

  const proc = execFile(
    YTDLP_EXE,
    ['-o', entry.path, '--no-warnings', '-x', '--audio-format', 'mp3', targetUrl],
    { timeout: 120000 },
    (err) => {
      if (!err) {
        entry.ready = true
        console.log('[StreamServer] Download done:', entry.path)
      } else {
        console.error('[StreamServer] Download error:', err.message)
        entry.error = true
      }
      entry.callbacks.forEach(cb => cb(err ? null : entry.path))
      entry.callbacks = []
    }
  )

  proc.stderr?.on('data', d => {
    // yt-dlp prints progress to stderr
  })
}

// ── Local Audio Streaming Server ─────────────────────────────────────────────
let streamServer = null
let streamPort = null

function startStreamServer () {
  if (streamServer) return Promise.resolve(streamPort)

  return new Promise((resolve) => {
    streamServer = http.createServer((req, res) => {
      const urlObj = new URL(req.url, 'http://localhost')
      const targetUrl = urlObj.searchParams.get('url')

      if (!targetUrl) {
        res.writeHead(400)
        res.end('Missing url param')
        return
      }

      const entry = getTempEntry(targetUrl)

      const serveFile = () => {
        try {
          const stat = fs.statSync(entry.path)
          const fileSize = stat.size
          const rangeHeader = req.headers.range

          if (rangeHeader) {
            const match = rangeHeader.match(/bytes=(\d+)-(\d*)/)
            const start = parseInt(match[1])
            const end = match[2] ? parseInt(match[2]) : fileSize - 1
            const chunkSize = end - start + 1
            res.writeHead(206, {
              'Content-Type': 'audio/mpeg',
              'Content-Range': `bytes ${start}-${end}/${fileSize}`,
              'Content-Length': chunkSize,
              'Accept-Ranges': 'bytes',
              'Access-Control-Allow-Origin': '*',
            })
            fs.createReadStream(entry.path, { start, end }).pipe(res)
          } else {
            res.writeHead(200, {
              'Content-Type': 'audio/mpeg',
              'Content-Length': fileSize,
              'Accept-Ranges': 'bytes',
              'Access-Control-Allow-Origin': '*',
            })
            fs.createReadStream(entry.path).pipe(res)
          }
        } catch (e) {
          res.writeHead(500)
          res.end()
        }
      }

      if (entry.ready) {
        serveFile()
      } else if (entry.error) {
        res.writeHead(500)
        res.end()
      } else {
        // Wait for download to complete
        entry.callbacks.push((filePath) => {
          if (filePath) serveFile()
          else { res.writeHead(500); res.end() }
        })
        downloadSoundCloud(targetUrl, entry)
      }
    })

    streamServer.listen(0, '127.0.0.1', () => {
      streamPort = streamServer.address().port
      console.log('[StreamServer] Listening on port', streamPort)
      resolve(streamPort)
    })
  })
}

ipcMain.handle('ytdlp-stream-port', async () => {
  return startStreamServer()
})

// ── Search ────────────────────────────────────────────────────────────────────
ipcMain.handle('ytdlp-search', async (_, searchQuery) => {
  const ytdlpPath = YTDLP_EXE

  return new Promise((resolve) => {
    const args = [
      searchQuery,
      '--dump-json',
      '--flat-playlist',
      '--no-warnings',
      '--no-call-home',
      '--skip-download',
      ...jsRuntimeArgs(),
    ]

    let stdout = ''
    let stderr = ''

    const proc = execFile(ytdlpPath, args, { timeout: 60000 }, (err) => {
      if (err && !stdout) {
        console.error('[Search IPC] yt-dlp error:', stderr)
        resolve([])
        return
      }

      const results = stdout
        .split('\n')
        .filter(line => line.trim().startsWith('{'))
        .map(line => {
          try { return JSON.parse(line) } catch { return null }
        })
        .filter(Boolean)

      resolve(results)
    })

    proc.stdout?.on('data', d => { stdout += d })
    proc.stderr?.on('data', d => { stderr += d })
  })
})
