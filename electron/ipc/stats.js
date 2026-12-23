'use strict'

const { ipcMain }    = require('electron')
const { getStats }   = require('../services/statsService')
const { measurePing } = require('../services/pingService')

ipcMain.handle('get-stats', async () => getStats())

ipcMain.handle('get-ping', async () => {
  const [p1, p2, p3] = await Promise.all([
    measurePing('www.youtube.com'),
    measurePing('www.tiktok.com'),
    measurePing('soundcloud.com'),
  ])
  const pings   = [p1, p2, p3].filter(p => p !== null)
  const avgPing = pings.length > 0 ? Math.round(pings.reduce((a, b) => a + b, 0) / pings.length) : null
  return { ping: avgPing !== null ? `${avgPing}ms` : 'N/A' }
})
