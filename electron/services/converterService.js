'use strict'

const fs   = require('fs')
const path = require('path')
const { spawn } = require('child_process')
const { FFMPEG_DIR } = require('../constants/paths')
const { safeSend }   = require('../utils/safeSend')
const { addHistory } = require('./historyService')

const FFMPEG_EXE = path.join(FFMPEG_DIR, 'ffmpeg.exe')

// Extension output per format
const EXT_MAP = {
  MP3: 'mp3', WAV: 'wav', FLAC: 'flac',
  AAC: 'm4a', OGG: 'ogg', OPUS: 'opus',
}

// ffmpeg codec args per format
function getCodecArgs(format, quality) {
  switch (format) {
    case 'MP3':  return ['-codec:a', 'libmp3lame', '-b:a', quality]
    case 'WAV': {
      const codec = quality === '24bit' ? 'pcm_s24le'
                  : quality === '32bit' ? 'pcm_f32le'
                  : 'pcm_s16le'
      return ['-codec:a', codec]
    }
    case 'FLAC': return ['-codec:a', 'flac', '-compression_level', quality]
    case 'AAC':  return ['-codec:a', 'aac', '-b:a', quality, '-movflags', '+faststart']
    case 'OGG':  return ['-codec:a', 'libvorbis', '-b:a', quality]
    case 'OPUS': return ['-codec:a', 'libopus', '-b:a', quality]
    default:     return ['-codec:a', 'copy']
  }
}

async function convertFile(event, { inputPath, outputDir, format, quality }) {
  if (!inputPath || !fs.existsSync(inputPath)) return { error: 'File input tidak ditemukan.' }
  if (!fs.existsSync(FFMPEG_EXE))              return { error: 'ffmpeg tidak ditemukan di folder bin/.' }

  if (outputDir && !fs.existsSync(outputDir)) {
    fs.mkdirSync(outputDir, { recursive: true })
  }

  const ext        = EXT_MAP[format] || format.toLowerCase()
  const baseName   = path.basename(inputPath, path.extname(inputPath))
  const outputPath = path.join(outputDir, `${baseName}.${ext}`)

  const args = [
    '-i', inputPath,
    '-y',                          // overwrite output jika sudah ada
    '-vn',                         // strip video track (audio only)
    ...getCodecArgs(format, quality),
    outputPath,
  ]

  return new Promise((resolve) => {
    let duration   = 0
    let errorLines = []

    const proc = spawn(FFMPEG_EXE, args, { stdio: ['ignore', 'ignore', 'pipe'] })
    proc.stderr.setEncoding('utf8')

    proc.stderr.on('data', (data) => {
      for (const line of data.split('\n')) {
        const l = line.trim()

        // Parse total duration
        const durMatch = l.match(/Duration:\s*(\d+):(\d+):(\d+\.\d+)/)
        if (durMatch) {
          duration = parseInt(durMatch[1]) * 3600
                   + parseInt(durMatch[2]) * 60
                   + parseFloat(durMatch[3])
        }

        // Parse current time → hitung progress %
        const timeMatch = l.match(/time=(\d+):(\d+):(\d+\.\d+)/)
        if (timeMatch && duration > 0) {
          const current = parseInt(timeMatch[1]) * 3600
                        + parseInt(timeMatch[2]) * 60
                        + parseFloat(timeMatch[3])
          const pct = Math.min(Math.round((current / duration) * 100), 99)
          safeSend(event.sender, 'convert-progress', { pct, status: 'Converting…' })
        }

        if (l.toLowerCase().includes('error')) errorLines.push(l)
      }
    })

    proc.on('close', (code) => {
      if (code !== 0) {
        const err = errorLines.join('\n') || 'Konversi gagal.'
        return resolve({ error: err.slice(0, 300) })
      }
      addHistory({
        type:     'AUDIO_CONVERT',
        title:    path.basename(outputPath),
        format,
        quality,
        filepath: outputPath,
        duration: Math.round(duration),
      })
      safeSend(event.sender, 'convert-progress', { pct: 100, status: '✓ Selesai!' })
      resolve({ success: true, outputPath })
    })

    proc.on('error', (e) => resolve({ error: e.message }))
  })
}

module.exports = { convertFile }
