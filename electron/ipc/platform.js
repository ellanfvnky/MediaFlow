'use strict'

const { ipcMain }  = require('electron')
const { spawn }    = require('child_process')
const { detectPlatform, isTikTok } = require('../utils/platformDetect')
const { ytdlpExists, jsRuntimeArgs, tiktokArgs } = require('../services/ytdlpService')
const { YTDLP_EXE }  = require('../constants/paths')
const { NO_WINDOW }  = require('../utils/constants')

ipcMain.handle('detect-platform', (_, url) => detectPlatform(url))
ipcMain.handle('is-tiktok',       (_, url) => isTikTok(url))

// Fetch Info — thumbnail fallback untuk TikTok lama di HistoryPage
ipcMain.handle('fetch-info', async (_, url) => {
  if (!ytdlpExists() || !url) return null
  return new Promise((resolve) => {
    const args = ['--dump-json', '--no-download', '--no-playlist', ...jsRuntimeArgs(), ...(isTikTok(url) ? tiktokArgs() : []), url]
    const proc = spawn(YTDLP_EXE, args, { ...NO_WINDOW, stdio: ['ignore', 'pipe', 'ignore'] })
    let raw = ''
    proc.stdout.setEncoding('utf8')
    proc.stdout.on('data', d => { raw += d })
    proc.on('close', () => { try { resolve(JSON.parse(raw)) } catch { resolve(null) } })
    proc.on('error', () => resolve(null))
    setTimeout(() => { try { proc.kill() } catch {} resolve(null) }, 10000)
  })
})
