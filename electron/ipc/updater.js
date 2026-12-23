'use strict'

const { ipcMain } = require('electron')
const fs = require('fs')
const { LAST_CHECK_FILE } = require('../constants/paths')
const { safeSend }        = require('../utils/safeSend')
const {
  checkForAppUpdate,
  downloadAppUpdate,
  installAppUpdate,
} = require('../services/updaterService')
const {
  ytdlpExists,
  getYtdlpVersion,
  getLatestYtdlpVersion,
  downloadYtdlp,
} = require('../services/ytdlpService')

// ── App Auto-Update (electron-updater + GitHub Releases fallback) ────────────
ipcMain.handle('check-app-update',    () => checkForAppUpdate())
ipcMain.handle('download-app-update', () => downloadAppUpdate())
ipcMain.handle('install-app-update',  () => installAppUpdate())

// ── Check & Update yt-dlp ────────────────────────────────────────────────────
ipcMain.handle('check-ytdlp', async (event) => {
  // ── Case 1: yt-dlp not installed yet → download fresh
  if (!ytdlpExists()) {
    safeSend(event.sender, 'ytdlp-status', 'Mendownload yt-dlp…')
    try {
      await downloadYtdlp((pct) => safeSend(event.sender, 'ytdlp-status', `Mendownload yt-dlp… ${pct}%`))
      safeSend(event.sender, 'ytdlp-status', 'yt-dlp siap ✓')
      return { success: true }
    } catch (e) {
      safeSend(event.sender, 'ytdlp-status', 'Gagal download yt-dlp')
      return { error: e.message }
    }
  }

  // ── Case 2: already checked today → skip
  const today = new Date().toISOString().slice(0, 10)
  try {
    if (fs.existsSync(LAST_CHECK_FILE) && fs.readFileSync(LAST_CHECK_FILE, 'utf8').trim() === today) {
      safeSend(event.sender, 'ytdlp-status', '')
      return { success: true, upToDate: true }
    }
  } catch (_) {}

  // ── Case 3: check for update
  safeSend(event.sender, 'ytdlp-status', 'Memeriksa update yt-dlp…')
  const [local, latest] = await Promise.all([getYtdlpVersion(), getLatestYtdlpVersion()])

  if (!latest) {
    safeSend(event.sender, 'ytdlp-status', '')
    return { success: true }
  }

  if (local === latest) {
    try { fs.writeFileSync(LAST_CHECK_FILE, today, 'utf8') } catch (_) {}
    safeSend(event.sender, 'ytdlp-status', '')
    return { success: true, upToDate: true }
  }

  // ── Case 4: update available → download
  safeSend(event.sender, 'ytdlp-status', `Update yt-dlp (${local} → ${latest})…`)
  try {
    await downloadYtdlp((pct) => safeSend(event.sender, 'ytdlp-status', `Mengupdate yt-dlp… ${pct}%`))
    try { fs.writeFileSync(LAST_CHECK_FILE, today, 'utf8') } catch (_) {}
    safeSend(event.sender, 'ytdlp-status', 'yt-dlp diupdate ✓')
    return { success: true }
  } catch (e) {
    safeSend(event.sender, 'ytdlp-status', '')
    return { error: e.message }
  }
})
