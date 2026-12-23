'use strict'

const { ipcMain } = require('electron')
const fs = require('fs')
const path = require('path')
const { execFile } = require('child_process')
const { editMetadata, trimAudio } = require('../services/ffmpegService')
const { addHistory } = require('../services/historyService')
const { FFMPEG_DIR } = require('../constants/paths')
const { NO_WINDOW } = require('../utils/constants')

ipcMain.handle('read-metadata', async (event, inputPath) => {
  if (!inputPath || !fs.existsSync(inputPath)) return { success: false, error: 'File not found' }

  const result = {
    title: '', artist: '', album: '', year: '', track: '',
    genre: '', comment: '', albumArtist: '', composer: '', disc: '',
    coverDataUrl: null,
  }

  // 1. Try node-id3 first (fast & extracts embedded cover art for MP3)
  if (inputPath.toLowerCase().endsWith('.mp3')) {
    try {
      const NodeID3 = require('node-id3')
      const tags = NodeID3.read(inputPath) || {}
      if (tags.title) result.title = String(tags.title)
      if (tags.artist) result.artist = String(tags.artist)
      if (tags.album) result.album = String(tags.album)
      if (tags.year) result.year = String(tags.year)
      if (tags.trackNumber) result.track = String(tags.trackNumber)
      if (tags.genre) result.genre = String(tags.genre)
      if (tags.comment) result.comment = typeof tags.comment === 'object' ? (tags.comment.text || '') : String(tags.comment)
      if (tags.performerInfo) result.albumArtist = String(tags.performerInfo)
      if (tags.composer) result.composer = String(tags.composer)
      if (tags.partOfSet) result.disc = String(tags.partOfSet)
      if (tags.image && tags.image.imageBuffer) {
        const mime = tags.image.mime || 'image/jpeg'
        result.coverDataUrl = `data:${mime};base64,${Buffer.from(tags.image.imageBuffer).toString('base64')}`
      }
    } catch (_) {}
  }

  // 2. Fallback / supplement via ffprobe (supports FLAC, M4A, OGG, WAV, etc.)
  const ffprobeExe = path.join(FFMPEG_DIR, 'ffprobe.exe')
  if (fs.existsSync(ffprobeExe)) {
    try {
      const raw = await new Promise((resolve) => {
        execFile(ffprobeExe, ['-v', 'quiet', '-print_format', 'json', '-show_format', inputPath], { ...NO_WINDOW, timeout: 5000 }, (err, stdout) => {
          resolve(err ? '' : stdout)
        })
      })
      if (raw) {
        const parsed = JSON.parse(raw)
        const t = parsed?.format?.tags || {}
        const get = (...keys) => {
          for (const k of keys) {
            for (const tk of Object.keys(t)) {
              if (tk.toLowerCase() === k.toLowerCase() && t[tk]) return String(t[tk])
            }
          }
          return ''
        }
        if (!result.title)       result.title       = get('title')
        if (!result.artist)      result.artist      = get('artist')
        if (!result.album)       result.album       = get('album')
        if (!result.year)        result.year        = get('date', 'year').slice(0, 4)
        if (!result.track)       result.track       = get('track', 'tracknumber')
        if (!result.genre)       result.genre       = get('genre')
        if (!result.comment)     result.comment     = get('comment', 'description')
        if (!result.albumArtist) result.albumArtist = get('album_artist', 'albumartist')
        if (!result.composer)    result.composer    = get('composer')
        if (!result.disc)        result.disc        = get('disc', 'discnumber')
      }
    } catch (_) {}
  }

  return { success: true, metadata: result }
})

ipcMain.handle('edit-metadata', async (event, inputPath, outputPath, metadata) => {
  try {
    const outDir = path.dirname(outputPath)
    if (outDir && !fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true })
    const result = await editMetadata(inputPath, outputPath, metadata)
    addHistory({
      type:     'AUDIO_METADATA',
      title:    path.basename(result),
      format:   path.extname(result).replace('.', '').toUpperCase() || 'AUDIO',
      filepath: result,
    })
    return { success: true, path: result }
  } catch (err) {
    console.error('Metadata Error:', err)
    return { success: false, error: err.message }
  }
})

ipcMain.handle('trim-audio', async (event, inputPath, outputPath, startSec, endSec, opts) => {
  try {
    const outDir = path.dirname(outputPath)
    if (outDir && !fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true })
    const result = await trimAudio(inputPath, outputPath, startSec, endSec, opts || {})
    addHistory({
      type:     'AUDIO_TRIM',
      title:    path.basename(result),
      format:   path.extname(result).replace('.', '').toUpperCase() || 'AUDIO',
      filepath: result,
      duration: Math.max(0, Math.round((Number(endSec) || 0) - (Number(startSec) || 0))),
    })
    return { success: true, path: result }
  } catch (err) {
    console.error('Trim Error:', err)
    return { success: false, error: err.message }
  }
})
