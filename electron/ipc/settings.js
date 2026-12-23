'use strict'

const { ipcMain, app, dialog } = require('electron')
const os   = require('os')
const path = require('path')
const fs   = require('fs')
const { readSettings, writeSettings } = require('../services/settingsService')
const { getYtdlpVersion }             = require('../services/ytdlpService')
const { getFfmpegVersion }            = require('../services/ffmpegService')  // ← baru
const { getMainWindow }               = require('../windows/createWindow')

ipcMain.handle('get-settings',       ()     => readSettings())
ipcMain.handle('save-settings',      (_, s) => {
  writeSettings(s)
  app.setLoginItemSettings({ 
    openAtLogin: !!s.autoStart,
    path: app.getPath('exe'),
    args: ['--hidden']
  })
  return true
})
ipcMain.handle('get-ytdlp-version',  ()     => getYtdlpVersion())
ipcMain.handle('get-ffmpeg-version', ()     => getFfmpegVersion())  // ← baru

ipcMain.handle('choose-folder', async () => {
  const result = await dialog.showOpenDialog(getMainWindow(), { properties: ['openDirectory'] })
  return result.canceled ? null : result.filePaths[0]
})

ipcMain.handle('get-downloads-dir', () => {
  const s = readSettings()
  return s?.outputDir || path.join(os.homedir(), 'Downloads', 'MediaFlow')
})

// ── System Info (akurat via Node.js os module) ────────────────────────────────
ipcMain.handle('get-system-info', () => {
  const type    = os.type()
  const release = os.release()
  const cpus    = os.cpus()

  let osName
  if (type === 'Windows_NT') {
    const build = parseInt(release.split('.')[2] || '0', 10)
    osName = build >= 22000 ? 'Windows 11' : 'Windows 10'
  } else if (type === 'Darwin') {
    osName = 'macOS'
  } else {
    osName = type
  }

  const cpuModel = cpus[0]?.model?.replace(/\s+/g, ' ').trim() || 'Unknown'
  const cpuCount = cpus.length
  const ramGB    = Math.round(os.totalmem() / (1024 ** 3))

  return { os: osName, cpuModel, cpuCount, ramGB }
})

function initDefaultFolders() {
  const s = readSettings()
  const baseDir = s?.outputDir || path.join(os.homedir(), 'Downloads', 'MediaFlow')
  try {
    if (!fs.existsSync(baseDir)) fs.mkdirSync(baseDir, { recursive: true })
    const folders = ['Music', 'Video', 'Artwork', 'Audio Converter', 'AI Stems', 'Metadata', 'Trimmed']
    for (const f of folders) {
      const p = path.join(baseDir, f)
      if (!fs.existsSync(p)) fs.mkdirSync(p, { recursive: true })
    }
  } catch (e) {}
}

module.exports = { initDefaultFolders }