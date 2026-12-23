'use strict'

const { BrowserWindow, Menu, ipcMain, app } = require('electron')
const path = require('path')
const { isDev, PUBLIC_DIR } = require('../constants/paths')

let mainWindow = null

function createWindow(hidden = false) {
  mainWindow = new BrowserWindow({
    width:           1200,
    height:          820,
    minWidth:        900,
    minHeight:       600,
    frame:           false,
    transparent:     false,
    backgroundColor: '#F0EFFE',
    titleBarStyle:   'hidden',
    trafficLightPosition: { x: -100, y: -100 },
    webPreferences: {
      preload:          path.join(__dirname, '..', 'preload.js'),
      contextIsolation: true,
      nodeIntegration:  false,
      devTools:         isDev,
    },
    icon: path.join(PUBLIC_DIR, 'icon.ico'),
    show: false,
  })

  if (isDev) {
    mainWindow.loadURL('http://localhost:5173')
  } else {
    Menu.setApplicationMenu(null)
    mainWindow.loadFile(path.join(__dirname, '..', '..', 'dist', 'index.html'))
  }

  // Override CSP — must delete ALL case variants because Vite sends lowercase headers
  // and having two CSP headers causes the browser to use the most restrictive one.
  mainWindow.webContents.session.webRequest.onHeadersReceived((details, callback) => {
    const responseHeaders = { ...details.responseHeaders }
    // Delete every case variant of CSP
    for (const key of Object.keys(responseHeaders)) {
      if (key.toLowerCase() === 'content-security-policy') {
        delete responseHeaders[key]
      }
    }
    responseHeaders['Content-Security-Policy'] = [
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https: blob:; connect-src 'self' https: http://127.0.0.1:* ws://localhost:* blob:; media-src 'self' http://127.0.0.1:* blob: https:; frame-src 'self' https://www.youtube.com https://w.soundcloud.com;"
    ]
    callback({ responseHeaders })
  })

  mainWindow.once('ready-to-show', () => {
    if (!hidden) mainWindow.show()
  })

  mainWindow.on('close', (e) => {
    if (!app.isQuiting) {
      e.preventDefault()
      mainWindow.hide()
    }
  })
}

function getMainWindow() {
  return mainWindow
}

// ── Window Controls IPC ──────────────────────────────────────────────────────
// [SIM] Diupdate: pakai getFocusedWindow() supaya window kedua (sim)
//       juga bisa dikontrol dengan tombol minimize/maximize/close yang sama.
ipcMain.on('window-minimize', () => {
  BrowserWindow.getFocusedWindow()?.minimize()
})

ipcMain.on('window-maximize', () => {
  const win = BrowserWindow.getFocusedWindow()
  if (!win) return
  if (win.isMaximized()) win.unmaximize()
  else win.maximize()
})

ipcMain.on('window-close', () => {
  const win = BrowserWindow.getFocusedWindow()
  if (!win) return
  // Main window → hide ke tray (behavior asli)
  // Sim window  → close langsung (tidak perlu hide ke tray)
  if (win === mainWindow) mainWindow.hide()
  else win.close()
})

module.exports = { createWindow, getMainWindow }