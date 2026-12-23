'use strict'

const https = require('https')
const http  = require('http')

function fetchUrl(url, redirects = 0) {
  return new Promise((resolve, reject) => {
    if (redirects > 8) return reject(new Error('Too many redirects'))
    const parsed = new URL(url)
    const mod = parsed.protocol === 'https:' ? https : http
    const req = mod.get(url, {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      }
    }, (res) => {
      if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location) {
        res.resume()
        const nextUrl = new URL(res.headers.location, url).href
        return fetchUrl(nextUrl, redirects + 1).then(resolve).catch(reject)
      }
      if (res.statusCode !== 200) {
        res.resume()
        return reject(new Error(`HTTP ${res.statusCode}`))
      }
      let data = ''
      res.setEncoding('utf8')
      res.on('data', chunk => { data += chunk })
      res.on('end', () => resolve({ body: data, finalUrl: url }))
    })
    req.on('error', reject)
    req.setTimeout(12000, () => { req.destroy(); reject(new Error('Request timeout')) })
  })
}

function extractTrackId(url) {
  const m = String(url).match(/spotify\.com\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]+)/i)
  return m ? m[1] : null
}

function sanitizeFilename(name) {
  return String(name || 'Spotify Track')
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140) || 'Spotify Track'
}

/**
 * Resolve Spotify track metadata (title, artist, duration, 640x640 cover art)
 * without requiring login or API keys.
 */
async function resolveSpotifyTrack(rawUrl) {
  let trackId = extractTrackId(rawUrl)

  // Resolve short links like https://spotify.link/...
  if (!trackId && /spotify\.link/i.test(rawUrl)) {
    const { finalUrl } = await fetchUrl(rawUrl)
    trackId = extractTrackId(finalUrl)
  }

  if (!trackId) {
    if (/spotify\.com\/(?:intl-[a-z-]+\/)?(playlist|album)\//i.test(rawUrl)) {
      throw new Error('Saat ini baru mendukung link lagu (track) Spotify, belum playlist/album.')
    }
    throw new Error('Link Spotify tidak valid. Pastikan memakai link track (open.spotify.com/track/...).')
  }

  // 1. Primary: Spotify embed page (__NEXT_DATA__ contains title, artists, duration, 640px cover)
  try {
    const { body } = await fetchUrl(`https://open.spotify.com/embed/track/${trackId}`)
    const match = body.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
    if (match) {
      const json = JSON.parse(match[1])
      const entity = json?.props?.pageProps?.state?.data?.entity
      if (entity && entity.name) {
        const title = entity.name.trim()
        const artist = Array.isArray(entity.artists)
          ? entity.artists.map(a => a.name).filter(Boolean).join(', ')
          : ''
        const duration = entity.duration ? Math.round(entity.duration / 1000) : 0
        const images = entity.visualIdentity?.image || entity.coverArt?.sources || []
        const bestImg = [...images].sort((a, b) => (b.maxWidth || b.width || 0) - (a.maxWidth || a.width || 0))[0]
        const thumbnail = bestImg?.url || ''
        const fullTitle = artist ? `${artist} - ${title}` : title

        return {
          trackId,
          title,
          artist,
          fullTitle,
          safeFilename: sanitizeFilename(fullTitle),
          duration,
          thumbnail,
          searchQueryAudio: `ytsearch1:${fullTitle} audio`,
          searchQueryVideo: `ytsearch1:${fullTitle} official video`,
        }
      }
    }
  } catch (_) {}

  // 2. Fallback: Spotify oEmbed API
  const { body: oeRaw } = await fetchUrl(`https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${trackId}`)}`)
  const oe = JSON.parse(oeRaw)
  const title = (oe.title || 'Spotify Track').trim()
  return {
    trackId,
    title,
    artist: '',
    fullTitle: title,
    safeFilename: sanitizeFilename(title),
    duration: 0,
    thumbnail: oe.thumbnail_url || '',
    searchQueryAudio: `ytsearch1:${title} audio`,
    searchQueryVideo: `ytsearch1:${title} official video`,
  }
}

module.exports = {
  resolveSpotifyTrack,
  extractTrackId,
  sanitizeFilename,
}
