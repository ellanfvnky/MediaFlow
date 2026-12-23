'use strict'

const { autoUpdater }  = require('electron-updater')
const { Notification } = require('electron')
const path             = require('path')
const https            = require('https')
const { isDev, PUBLIC_DIR } = require('../constants/paths')
const { APP_VERSION }       = require('../utils/constants')
const { safeSend }          = require('../utils/safeSend')
const { getMainWindow }     = require('../windows/createWindow')

const RELEASES_API_URL = 'https://api.github.com/repos/ellanfvnky/MediaFlow/releases/latest'
const RELEASES_WEB_URL = 'https://github.com/ellanfvnky/MediaFlow/releases/latest'

let initialized = false

function emitStatus(payload) {
  safeSend(getMainWindow()?.webContents, 'app-update-status', payload)
}

function isNewer(latest, current) {
  const l = String(latest || '').replace(/[^0-9.]/g, '').split('.').map(Number)
  const c = String(current || '').replace(/[^0-9.]/g, '').split('.').map(Number)
  for (let i = 0; i < 3; i++) {
    if ((l[i] || 0) > (c[i] || 0)) return true
    if ((l[i] || 0) < (c[i] || 0)) return false
  }
  return false
}

function formatReleaseNotes(raw) {
  if (!raw) return ''
  let text = ''
  if (Array.isArray(raw)) {
    text = raw.map(r => (typeof r === 'string' ? r : r?.note || '')).join('\n')
  } else {
    text = String(raw)
  }
  const lines = text
    .replace(/<[^>]+>/g, '\n')
    .split(/\r?\n/)
    .map(l => l.replace(/^[-*•\s]+/, '').trim())
    .filter(Boolean)
    .slice(0, 6)
  return lines.join(' | ')
}

function fetchLatestGithubRelease() {
  return new Promise((resolve) => {
    const req = https.get(
      RELEASES_API_URL,
      { headers: { 'User-Agent': `MediaFlow/${APP_VERSION}`, Accept: 'application/vnd.github+json' } },
      (res) => {
        let data = ''
        res.on('data', c => { data += c })
        res.on('end', () => {
          try {
            if (res.statusCode !== 200) {
              return resolve({ hasUpdate: false, current: APP_VERSION, error: `GitHub HTTP ${res.statusCode}` })
            }
            const json = JSON.parse(data)
            const latest = String(json.tag_name || json.name || '').replace(/^v/i, '').trim()
            if (!latest) return resolve({ hasUpdate: false, current: APP_VERSION })
            resolve({
              hasUpdate:     isNewer(latest, APP_VERSION),
              latest,
              current:       APP_VERSION,
              downloadUrl:   json.html_url || RELEASES_WEB_URL,
              notes:         formatReleaseNotes(json.body),
              canAutoUpdate: false,
            })
          } catch {
            resolve({ hasUpdate: false, current: APP_VERSION, error: 'Failed to parse release info.' })
          }
        })
      }
    )
    req.on('error', () => resolve({ hasUpdate: false, current: APP_VERSION, error: 'No internet connection.' }))
    req.setTimeout(10000, () => { req.destroy(); resolve({ hasUpdate: false, current: APP_VERSION, error: 'Connection timed out.' }) })
  })
}

function setupAutoUpdater() {
  if (isDev || initialized) return
  initialized = true

  autoUpdater.autoDownload         = false
  autoUpdater.autoInstallOnAppQuit = true

  autoUpdater.on('checking-for-update', () => {
    emitStatus({ status: 'checking' })
  })

  autoUpdater.on('update-available', (info) => {
    emitStatus({
      status:        'available',
      version:       info.version,
      notes:         formatReleaseNotes(info.releaseNotes),
      downloadUrl:   RELEASES_WEB_URL,
      canAutoUpdate: true,
    })
  })

  autoUpdater.on('update-not-available', () => {
    emitStatus({ status: 'latest' })
  })

  autoUpdater.on('download-progress', (progress) => {
    emitStatus({
      status:         'downloading',
      percent:        Math.round(progress.percent || 0),
      bytesPerSecond: progress.bytesPerSecond || 0,
      transferred:    progress.transferred || 0,
      total:          progress.total || 0,
    })
  })

  autoUpdater.on('update-downloaded', (info) => {
    emitStatus({
      status:        'downloaded',
      version:       info.version,
      notes:         formatReleaseNotes(info.releaseNotes),
      canAutoUpdate: true,
    })

    if (Notification.isSupported()) {
      new Notification({
        title: 'MediaFlow Update Ready',
        body:  `Version ${info.version} is ready to install. Restart MediaFlow to apply the update.`,
        icon:  path.join(PUBLIC_DIR, 'icon.ico'),
      }).show()
    }
  })

  autoUpdater.on('error', (err) => {
    emitStatus({ status: 'error', message: err?.message || 'Update failed.' })
  })

  // Silent check 5 seconds after startup
  setTimeout(() => {
    autoUpdater.checkForUpdates().catch(() => {})
  }, 5000)
}

async function checkForAppUpdate() {
  if (isDev) {
    return fetchLatestGithubRelease()
  }

  try {
    const res = await autoUpdater.checkForUpdates()
    const latest = res?.updateInfo?.version || ''
    if (latest && isNewer(latest, APP_VERSION)) {
      return {
        hasUpdate:     true,
        latest,
        current:       APP_VERSION,
        downloadUrl:   RELEASES_WEB_URL,
        notes:         formatReleaseNotes(res.updateInfo.releaseNotes),
        canAutoUpdate: true,
      }
    }
    return { hasUpdate: false, latest: latest || APP_VERSION, current: APP_VERSION, canAutoUpdate: true }
  } catch {
    // Fallback to GitHub Releases API if latest.yml is missing or network hiccup
    return fetchLatestGithubRelease()
  }
}

async function downloadAppUpdate() {
  if (isDev) {
    return { error: 'Auto-download is only available in installed builds.', fallbackUrl: RELEASES_WEB_URL }
  }
  try {
    emitStatus({ status: 'downloading', percent: 0, bytesPerSecond: 0, transferred: 0, total: 0 })
    await autoUpdater.downloadUpdate()
    return { success: true }
  } catch (err) {
    const msg = err?.message || 'Download failed.'
    emitStatus({ status: 'error', message: msg, downloadUrl: RELEASES_WEB_URL })
    return { error: msg, fallbackUrl: RELEASES_WEB_URL }
  }
}

function installAppUpdate() {
  if (isDev) return { error: 'Not available in dev mode.' }
  autoUpdater.quitAndInstall(false, true)
  return { success: true }
}

module.exports = {
  setupAutoUpdater,
  checkForAppUpdate,
  downloadAppUpdate,
  installAppUpdate,
}
