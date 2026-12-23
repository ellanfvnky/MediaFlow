'use strict'

const { ipcMain, shell } = require('electron')
const fs   = require('fs')
const path = require('path')

ipcMain.handle('open-file', async (_, filepath) => {
  if (!filepath || typeof filepath !== 'string' || !filepath.trim())
    return { error: 'File not found.' }
  const resolved = path.resolve(filepath)
  if (!fs.existsSync(resolved)) return { error: 'File not found.' }
  const result = await shell.openPath(resolved)
  return result !== '' ? { error: 'File not found.' } : { success: true }
})

ipcMain.handle('show-in-folder', (_, filepath) => {
  if (filepath && fs.existsSync(filepath)) shell.showItemInFolder(filepath)
})

ipcMain.handle('read-folder', async (_, folderPath) => {
  try {
    const result = []
    
    const scanDir = (dir) => {
      if (!fs.existsSync(dir)) return
      try {
        for (const f of fs.readdirSync(dir)) {
          const ext = path.extname(f).toLowerCase()
          if (ext !== '.mp3' && ext !== '.mp4' && ext !== '.jpg' && ext !== '.png' && ext !== '.webp') continue
          const full = path.join(dir, f)
          try {
            const stat = fs.statSync(full)
            if (stat.isDirectory()) continue
            result.push({
              name:     f,
              filepath: full,
              ext:      ext.replace('.', '').toUpperCase(),
              size:     stat.size,
              mtime:    stat.mtime.toISOString(),
            })
          } catch (_) {}
        }
      } catch (e) {}
    }

    scanDir(folderPath)
    scanDir(path.join(folderPath, 'Music'))
    scanDir(path.join(folderPath, 'Video'))
    scanDir(path.join(folderPath, 'Artwork'))

    return result.sort((a, b) => new Date(b.mtime) - new Date(a.mtime))
  } catch (e) {
    return { error: e.message }
  }
})

ipcMain.handle('delete-file', async (_, filepath) => {
  try {
    if (!fs.existsSync(filepath)) return { error: 'File not found.' }
    fs.unlinkSync(filepath)
    return { success: true }
  } catch (e) {
    return { error: e.message }
  }
})

ipcMain.handle('open-external', (_, url) => shell.openExternal(url))

ipcMain.handle('get-thumbnail', (_, thumbPath) => {
  try {
    if (!thumbPath || !fs.existsSync(thumbPath)) return null
    const data = fs.readFileSync(thumbPath)
    return 'data:image/jpeg;base64,' + data.toString('base64')
  } catch { return null }
})
