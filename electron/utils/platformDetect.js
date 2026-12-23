'use strict'

function detectPlatform(url) {
  const u = url.toLowerCase()
  if (u.includes('youtube.com') || u.includes('youtu.be'))  return 'YouTube'
  if (u.includes('tiktok.com')  || u.includes('vt.tiktok')) return 'TikTok'
  if (u.includes('soundcloud.com'))                          return 'SoundCloud'
  if (u.includes('spotify.com') || u.includes('spotify.link')) return 'Spotify'
  return null
}

function isTikTok(url) {
  const u = url.toLowerCase()
  return u.includes('tiktok.com') || u.includes('vt.tiktok')
}

function isSpotify(url) {
  const u = url.toLowerCase()
  return u.includes('spotify.com') || u.includes('spotify.link')
}

module.exports = { detectPlatform, isTikTok, isSpotify }
