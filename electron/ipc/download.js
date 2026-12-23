'use strict'

const { ipcMain } = require('electron')
const { startDownload, cancelDownload } = require('../services/downloaderService')
const { getStreamUrl } = require('../services/ytdlpService')

ipcMain.handle('start-download', (event, opts) => startDownload(event, opts))
ipcMain.handle('get-stream-url', (_, url) => getStreamUrl(url).catch(e => ({ error: e.message })))
ipcMain.on('cancel-download',   ()             => cancelDownload())
