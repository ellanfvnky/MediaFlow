'use strict'

const { Tray, Menu, Notification, app, shell, nativeImage } = require('electron')
const fs   = require('fs')
const path = require('path')
const { PUBLIC_DIR }        = require('../constants/paths')
const { APP_VERSION }       = require('../utils/constants')
const { getMainWindow }     = require('../windows/createWindow')
const { readSettings }      = require('../services/settingsService')
const { checkForAppUpdate } = require('../services/updaterService')
const { safeSend }          = require('../utils/safeSend')

let tray = null
let checkingUpdate = false

const TRAY_LABELS = {
  en: {
    show:        'Show MediaFlow',
    hide:        'Hide MediaFlow',
    newDl:       'New Download',
    audioTools:  'Audio Tools',
    history:     'History',
    openFolder:  'Open Download Folder',
    settings:    'Settings',
    checkUpdate: 'Check for Updates',
    checking:    'Checking for Updates...',
    quit:        'Quit MediaFlow',
    upToDate:    `MediaFlow v${APP_VERSION} is already up to date.`,
    updateFound: (v) => `MediaFlow v${v} is available.`,
    updateErr:   'Could not check for updates.',
  },
  id: {
    show:        'Tampilkan MediaFlow',
    hide:        'Sembunyikan MediaFlow',
    newDl:       'Download Baru',
    audioTools:  'Audio Tools',
    history:     'Riwayat',
    openFolder:  'Buka Folder Download',
    settings:    'Pengaturan',
    checkUpdate: 'Cek Update',
    checking:    'Memeriksa Update...',
    quit:        'Keluar',
    upToDate:    `MediaFlow v${APP_VERSION} sudah versi terbaru.`,
    updateFound: (v) => `MediaFlow v${v} tersedia untuk diunduh.`,
    updateErr:   'Gagal memeriksa update.',
  },
  es: {
    show:        'Mostrar MediaFlow',
    hide:        'Ocultar MediaFlow',
    newDl:       'Nueva Descarga',
    audioTools:  'Herramientas de Audio',
    history:     'Historial',
    openFolder:  'Abrir Carpeta de Descargas',
    settings:    'Ajustes',
    checkUpdate: 'Buscar Actualizaciones',
    checking:    'Buscando Actualizaciones...',
    quit:        'Salir',
    upToDate:    `MediaFlow v${APP_VERSION} ya está actualizado.`,
    updateFound: (v) => `MediaFlow v${v} está disponible.`,
    updateErr:   'No se pudo buscar actualizaciones.',
  },
  ja: {
    show:        'MediaFlowを表示',
    hide:        'MediaFlowを隠す',
    newDl:       '新規ダウンロード',
    audioTools:  'オーディオツール',
    history:     '履歴',
    openFolder:  '保存フォルダを開く',
    settings:    '設定',
    checkUpdate: 'アップデートを確認',
    checking:    'アップデート確認中...',
    quit:        '終了',
    upToDate:    `MediaFlow v${APP_VERSION} は最新です。`,
    updateFound: (v) => `MediaFlow v${v} が利用可能です。`,
    updateErr:   'アップデートの確認に失敗しました。',
  },
}

function getLabels() {
  const settings = readSettings()
  const lang = settings?.language || 'en'
  return TRAY_LABELS[lang] || TRAY_LABELS.en
}

function showWindow() {
  const win = getMainWindow()
  if (!win || win.isDestroyed()) return null
  if (win.isMinimized()) win.restore()
  if (!win.isVisible()) win.show()
  win.focus()
  return win
}

function showAndNavigate(page) {
  const win = showWindow()
  if (!win) return
  safeSend(win.webContents, 'tray-navigate', page)
}

function getDownloadFolder() {
  const settings = readSettings()
  const dir = settings?.outputDir || settings?.downloadDir || path.join(app.getPath('downloads'), 'MediaFlow')
  try { fs.mkdirSync(dir, { recursive: true }) } catch (_) {}
  return dir
}

function notify(title, body) {
  if (!Notification.isSupported()) return
  new Notification({
    title,
    body,
    icon: path.join(PUBLIC_DIR, 'icon.ico'),
  }).show()
}

function icon(name) {
  const img = nativeImage.createFromPath(path.join(PUBLIC_DIR, 'tray-icons', name))
  return img.isEmpty() ? undefined : img
}

async function handleCheckUpdate() {
  if (checkingUpdate) return
  checkingUpdate = true
  const L = getLabels()

  try {
    const res = await checkForAppUpdate()
    if (res?.hasUpdate) {
      const win = showWindow()
      if (win) {
        safeSend(win.webContents, 'app-update-status', {
          status:        'available',
          version:       res.latest,
          notes:         res.notes || '',
          downloadUrl:   res.downloadUrl || '',
          canAutoUpdate: !!res.canAutoUpdate,
        })
      }
      notify('MediaFlow', L.updateFound(res.latest))
    } else if (res?.error) {
      notify('MediaFlow', L.updateErr)
    } else {
      notify('MediaFlow', L.upToDate)
    }
  } catch {
    notify('MediaFlow', L.updateErr)
  } finally {
    checkingUpdate = false
  }
}

function buildMenu() {
  const L = getLabels()
  const win = getMainWindow()
  const isVisible = Boolean(win && !win.isDestroyed() && win.isVisible() && !win.isMinimized())

  return Menu.buildFromTemplate([
    {
      label: `MediaFlow v${APP_VERSION}`,
      enabled: false,
    },
    { type: 'separator' },
    {
      label: isVisible ? L.hide : L.show,
      click: () => {
        if (isVisible) {
          win.hide()
        } else {
          showWindow()
        }
      },
    },
    {
      label: L.newDl,
      icon: icon('tray-download.png'),
      click: () => showAndNavigate('convert'),
    },
    {
      label: L.audioTools,
      click: () => showAndNavigate('audio-tools'),
    },
    {
      label: L.history,
      icon: icon('tray-history.png'),
      click: () => showAndNavigate('history'),
    },
    {
      label: L.openFolder,
      icon: icon('tray-folder.png'),
      click: () => shell.openPath(getDownloadFolder()),
    },
    { type: 'separator' },
    {
      label: L.settings,
      icon: icon('tray-settings.png'),
      click: () => showAndNavigate('settings'),
    },
    {
      label: checkingUpdate ? L.checking : L.checkUpdate,
      icon: icon('tray-update.png'),
      enabled: !checkingUpdate,
      click: () => handleCheckUpdate(),
    },
    { type: 'separator' },
    {
      label: L.quit,
      icon: icon('tray-exit.png'),
      click: () => { app.isQuiting = true; app.quit() },
    },
  ])
}

function createTray() {
  tray = new Tray(path.join(PUBLIC_DIR, 'icon.ico'))
  tray.setToolTip(`MediaFlow v${APP_VERSION}`)

  // Build fresh menu on every right-click so language & Show/Hide state stay live
  tray.on('right-click', () => {
    tray.popUpContextMenu(buildMenu())
  })

  // Left-click toggles window visibility cleanly
  tray.on('click', () => {
    const win = getMainWindow()
    if (!win || win.isDestroyed()) return
    if (win.isVisible() && !win.isMinimized() && win.isFocused()) {
      win.hide()
    } else {
      showWindow()
    }
  })
}

module.exports = { createTray }
