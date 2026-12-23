'use strict'

const { ipcMain, dialog } = require('electron')
const { convertFile }     = require('../services/converterService')
const { getMainWindow }   = require('../windows/createWindow')

// ── Jalankan konversi file ───────────────────────────────────────────────────
ipcMain.handle('convert-file', (event, opts) => convertFile(event, opts))

// ── Buka file picker untuk input file ────────────────────────────────────────
ipcMain.handle('choose-input-file', async () => {
  const result = await dialog.showOpenDialog(getMainWindow(), {
    title: 'Pilih File Audio / Video',
    properties: ['openFile'],
    filters: [
      {
        name: 'Audio & Video',
        extensions: ['mp3', 'wav', 'flac', 'm4a', 'aac', 'ogg', 'opus',
                     'mp4', 'mkv', 'avi', 'mov', 'webm'],
      },
    ],
  })
  return result.canceled ? null : result.filePaths[0]
})
