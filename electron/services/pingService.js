'use strict'

const https = require('https')

/**
 * Ukur latensi ke hostname tertentu
 */
function measurePing(hostname) {
  return new Promise((resolve) => {
    const start = Date.now()
    const req = https.request(
      { hostname, path: '/', method: 'HEAD', timeout: 5000 },
      () => { resolve(Date.now() - start); req.destroy() }
    )
    req.on('error',   () => resolve(null))
    req.on('timeout', () => { req.destroy(); resolve(null) })
    req.end()
  })
}

module.exports = { measurePing }
