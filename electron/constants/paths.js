'use strict'

const { app } = require('electron')
const fs      = require('fs')
const path    = require('path')

const isDev    = !app.isPackaged
const ROOT_DIR = path.join(__dirname, '..', '..')

const BIN_DIR = isDev
  ? path.join(ROOT_DIR, 'bin')
  : path.join(process.resourcesPath, 'bin')

const USER_BIN_DIR  = path.join(app.getPath('userData'), 'bin')
const BUNDLED_YTDLP = path.join(BIN_DIR, 'yt-dlp.exe')
let   YTDLP_EXE     = BUNDLED_YTDLP

// Di versi ter-package, simpan & update yt-dlp di userData/bin agar selalu writable
// (tidak gagal EPERM jika aplikasi di-install di Program Files)
if (!isDev) {
  const userYtdlp = path.join(USER_BIN_DIR, 'yt-dlp.exe')
  try {
    fs.mkdirSync(USER_BIN_DIR, { recursive: true })
    if (!fs.existsSync(userYtdlp) && fs.existsSync(BUNDLED_YTDLP)) {
      fs.copyFileSync(BUNDLED_YTDLP, userYtdlp)
    }
    YTDLP_EXE = userYtdlp
  } catch (_) {
    YTDLP_EXE = BUNDLED_YTDLP
  }
}

const FFMPEG_DIR      = BIN_DIR
const FFMPEG_EXE      = path.join(BIN_DIR, 'ffmpeg.exe')
const PUBLIC_DIR      = path.join(ROOT_DIR, 'public')
const HISTORY_FILE    = path.join(app.getPath('userData'), 'history.json')
const SETTINGS_FILE   = path.join(app.getPath('userData'), 'settings.json')
const LAST_CHECK_FILE = path.join(app.getPath('userData'), 'last_check.txt')
const THUMBNAILS_DIR  = path.join(app.getPath('userData'), 'thumbnails')

module.exports = {
  isDev,
  ROOT_DIR,
  BIN_DIR,
  USER_BIN_DIR,
  YTDLP_EXE,
  FFMPEG_DIR,
  FFMPEG_EXE,
  PUBLIC_DIR,
  HISTORY_FILE,
  SETTINGS_FILE,
  LAST_CHECK_FILE,
  THUMBNAILS_DIR,
}