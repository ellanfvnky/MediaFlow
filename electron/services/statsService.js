'use strict'

const fs   = require('fs')
const os   = require('os')
const path = require('path')
const { readHistory }  = require('./historyService')
const { readSettings } = require('./settingsService')
const { measurePing }  = require('./pingService')

async function getStats() {
  const history        = readHistory()
  const totalDownloads = history.length
  const totalSeconds   = history.reduce((s, e) => s + (e.duration || 0), 0)
  const h              = Math.floor(totalSeconds / 3600)
  const m              = Math.floor((totalSeconds % 3600) / 60)
  const timeSaved      = h > 0 ? `${h}h ${m}m` : `${m}m`

  let storageBytes = 0
  let downloadDir  = readSettings()?.outputDir || path.join(os.homedir(), 'Downloads')

  for (const entry of history) {
    if (entry.filepath) {
      try {
        if (fs.existsSync(entry.filepath)) {
          storageBytes += fs.statSync(entry.filepath).size
          downloadDir   = path.dirname(entry.filepath)
        }
      } catch (_) {}
    }
  }

  let diskTotal = 0
  let diskFree  = 0
  try {
    const stat = fs.statfsSync(downloadDir)
    diskTotal  = stat.bsize * stat.blocks
    diskFree   = stat.bsize * stat.bavail
  } catch (_) {}

  const mb        = storageBytes / (1024 * 1024)
  const gb        = storageBytes / (1024 * 1024 * 1024)
  const totalSize = storageBytes === 0 ? '0 MB' : gb >= 1 ? `${gb.toFixed(1)} GB` : `${mb.toFixed(1)} MB`

  // Ukur ping ke YouTube, TikTok, SoundCloud → ambil rata-rata
  const [p1, p2, p3] = await Promise.all([
    measurePing('www.youtube.com'),
    measurePing('www.tiktok.com'),
    measurePing('soundcloud.com'),
  ])
  const pings   = [p1, p2, p3].filter(p => p !== null)
  const avgPing = pings.length > 0 ? Math.round(pings.reduce((a, b) => a + b, 0) / pings.length) : null
  const ping    = avgPing !== null ? `${avgPing}ms` : 'N/A'

  return { totalDownloads, timeSaved, ping, totalSize, storageBytes, diskTotal, diskFree }
}

module.exports = { getStats }
