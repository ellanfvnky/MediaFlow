'use strict'

const fs    = require('fs')
const path  = require('path')
const https = require('https')
const http  = require('http')
const { THUMBNAILS_DIR } = require('../constants/paths')
const { APP_VERSION }    = require('../utils/constants')

/**
 * Download & Cache Thumbnail to Local Disk.
 * Returns local file path, atau null jika gagal.
 */
function downloadThumbnail(thumbnailUrl, filename) {
  return new Promise((resolve) => {
    if (!thumbnailUrl) return resolve(null)
    try {
      fs.mkdirSync(THUMBNAILS_DIR, { recursive: true })
    } catch { return resolve(null) }

    const destPath = path.join(THUMBNAILS_DIR, filename + '.jpg')

    // Return cached version if already exists
    if (fs.existsSync(destPath)) return resolve(destPath)

    function doGet(getUrl, redirects = 0) {
      if (redirects > 5) return resolve(null)
      const parsed = new URL(getUrl)
      const mod    = parsed.protocol === 'https:' ? https : http
      mod.get(getUrl, { headers: { 'User-Agent': `MediaFlow/${APP_VERSION}` } }, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location)
          return doGet(res.headers.location, redirects + 1)
        if (res.statusCode !== 200) return resolve(null)
        const file = fs.createWriteStream(destPath)
        res.pipe(file)
        file.on('finish', () => file.close(() => resolve(destPath)))
        file.on('error',  () => { try { fs.unlinkSync(destPath) } catch {} resolve(null) })
      }).on('error', () => resolve(null))
    }

    doGet(thumbnailUrl)
  })
}

module.exports = { downloadThumbnail }
