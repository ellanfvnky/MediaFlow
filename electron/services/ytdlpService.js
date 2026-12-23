'use strict'

const fs               = require('fs')
const path             = require('path')
const https            = require('https')
const http             = require('http')
const { execFile }     = require('child_process')
const { YTDLP_EXE, BIN_DIR } = require('../constants/paths')
const { APP_VERSION, NO_WINDOW } = require('../utils/constants')

function ytdlpExists() {
  return fs.existsSync(YTDLP_EXE)
}

function getYtdlpVersion() {
  return new Promise((resolve) => {
    if (!ytdlpExists()) return resolve(null)
    execFile(YTDLP_EXE, ['--version'], { ...NO_WINDOW, timeout: 10000 }, (err, stdout) => {
      resolve(err ? `Error: ${err.message}` : stdout.trim())
    })
  })
}

function getLatestYtdlpVersion() {
  return new Promise((resolve) => {
    const req = https.get(
      'https://api.github.com/repos/yt-dlp/yt-dlp/releases/latest',
      { headers: { 'User-Agent': `MediaFlow/${APP_VERSION}` } },
      (res) => {
        let data = ''
        res.on('data', (c) => data += c)
        res.on('end', () => {
          try { resolve((JSON.parse(data).tag_name || '').replace(/^v/, '')) }
          catch { resolve(null) }
        })
      }
    )
    req.on('error', () => resolve(null))
    req.setTimeout(10000, () => { req.destroy(); resolve(null) })
  })
}

function downloadYtdlp(onProgress) {
  return new Promise((resolve, reject) => {
    const tmpPath = YTDLP_EXE + '.tmp'
    fs.mkdirSync(path.dirname(YTDLP_EXE), { recursive: true })

    function doGet(getUrl, redirects = 0) {
      if (redirects > 5) return reject(new Error('Too many redirects'))
      const parsed = new URL(getUrl)
      const mod    = parsed.protocol === 'https:' ? https : http

      mod.get(getUrl, { headers: { 'User-Agent': `MediaFlow/${APP_VERSION}` } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location)
          return doGet(res.headers.location, redirects + 1)

        const total    = parseInt(res.headers['content-length'] || '0')
        let downloaded = 0
        const file     = fs.createWriteStream(tmpPath)

        res.on('data', (chunk) => {
          downloaded += chunk.length
          if (onProgress && total > 0)
            onProgress(Math.round(downloaded / total * 100))
        })

        res.pipe(file)
        file.on('finish', () => {
          file.close(() => {
            if (fs.existsSync(YTDLP_EXE)) fs.unlinkSync(YTDLP_EXE)
            fs.renameSync(tmpPath, YTDLP_EXE)
            resolve(true)
          })
        })
        file.on('error', (e) => {
          if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath)
          reject(e)
        })
      }).on('error', reject)
    }

    doGet('https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe')
  })
}

// JS runtime args agar ekstraksi YouTube (n-challenge / EJS) tidak gagal
function jsRuntimeArgs() {
  const args = []
  const bundledDeno = path.join(BIN_DIR, 'deno.exe')
  const bundledNode = path.join(BIN_DIR, 'node.exe')
  if (fs.existsSync(bundledDeno)) {
    args.push('--js-runtimes', `deno:${bundledDeno}`)
  }
  if (fs.existsSync(bundledNode)) {
    args.push('--js-runtimes', `node:${bundledNode}`)
  } else {
    args.push('--js-runtimes', 'node')
  }
  return args
}

// Extra args khusus TikTok agar yt-dlp bisa fetch & download
function tiktokArgs() {
  return [
    '--extractor-args', 'tiktok:api_hostname=api22-normal-c-useast2a.tiktokv.com',
    '--user-agent', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
  ]
}

function getStreamUrl(url) {
  return new Promise((resolve, reject) => {
    if (!ytdlpExists()) return reject(new Error('yt-dlp not found'))
    execFile(YTDLP_EXE, ['-g', '-f', 'bestaudio', ...jsRuntimeArgs(), url, ...tiktokArgs()], { ...NO_WINDOW }, (err, stdout) => {
      if (err) return reject(err)
      
      const lines = stdout.trim().split('\n').filter(line => line.trim().startsWith('http'));
      if (lines.length > 0) {
        resolve(lines[lines.length - 1].trim());
      } else {
        reject(new Error('No stream URL found'));
      }
    })
  })
}

module.exports = {
  ytdlpExists,
  getYtdlpVersion,
  getLatestYtdlpVersion,
  downloadYtdlp,
  jsRuntimeArgs,
  tiktokArgs,
  getStreamUrl,
}
