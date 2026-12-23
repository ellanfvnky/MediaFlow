'use strict'

const fs             = require('fs')
const { execFile }   = require('child_process')
const { FFMPEG_EXE } = require('../constants/paths')
const { NO_WINDOW }  = require('../utils/constants')

function ffmpegExists() {
  return fs.existsSync(FFMPEG_EXE)
}

function getFfmpegVersion() {
  return new Promise((resolve) => {
    if (!ffmpegExists()) return resolve(null)
    execFile(FFMPEG_EXE, ['-version'], { ...NO_WINDOW, timeout: 5000 }, (err, stdout) => {
      if (err) return resolve(null)
      const match = stdout.match(/ffmpeg version\s+(\S+)/)
      resolve(match ? match[1] : null)
    })
  })
}

function getAudioPeaks(filepath, numPeaks = 2000) {
  return new Promise((resolve, reject) => {
    if (!ffmpegExists()) return reject(new Error('FFmpeg not found'))
    const { spawn } = require('child_process')
    // Downsample to 8000Hz, mono, 16-bit signed PCM
    const args = ['-i', filepath, '-f', 's16le', '-ac', '1', '-ar', '8000', '-']
    const child = spawn(FFMPEG_EXE, args, NO_WINDOW)
    
    const buffers = []
    child.stdout.on('data', (chunk) => buffers.push(chunk))
    
    child.on('close', (code) => {
      if (code !== 0 && buffers.length === 0) {
        return reject(new Error(`FFmpeg exited with code ${code}`))
      }
      const data = Buffer.concat(buffers)
      if (data.length === 0) return resolve([])
      
      const peaks = []
      // 2 bytes per sample
      const totalSamples = Math.floor(data.length / 2)
      const samplesPerPeak = Math.floor(totalSamples / numPeaks)
      
      for (let i = 0; i < numPeaks; i++) {
        const start = i * samplesPerPeak * 2
        let end = start + (samplesPerPeak * 2)
        if (i === numPeaks - 1) end = data.length
        
        let max = 0
        for (let j = start; j < end; j += 2) {
          if (j + 1 >= data.length) break
          const val = data.readInt16LE(j)
          const amp = Math.abs(val)
          if (amp > max) max = amp
        }
        peaks.push(max / 32768) // Normalize to 0.0 - 1.0
      }
      resolve(peaks)
    })
    
    child.on('error', (err) => reject(err))
  })
}


function editMetadata(inputPath, outputPath, metadata) {
  return new Promise((resolve, reject) => {
    const fs = require('fs')
    const path = require('path')
    
    // Handle in-place overwrite
    const isOverwrite = inputPath === outputPath
    const finalOutputPath = outputPath
    
    const ext = path.extname(inputPath).toLowerCase()
    
    // IF MP3, USE NODE-ID3 FOR PERFECT WINDOWS EXPLORER COMPATIBILITY
    if (ext === '.mp3' && isOverwrite) {
      try {
        const NodeID3 = require('node-id3')
        const tags = {}
        if (metadata.title) tags.title = metadata.title
        if (metadata.artist) tags.artist = metadata.artist
        if (metadata.album) tags.album = metadata.album
        if (metadata.year) tags.year = metadata.year
        if (metadata.track) tags.trackNumber = metadata.track
        if (metadata.genre) tags.genre = metadata.genre
        if (metadata.comment) tags.comment = { language: 'eng', text: metadata.comment }
        if (metadata.albumArtist) tags.performerInfo = metadata.albumArtist
        if (metadata.composer) tags.composer = metadata.composer
        if (metadata.disc) tags.partOfSet = metadata.disc
        if (metadata.coverPath) tags.image = metadata.coverPath
        
        const success = NodeID3.update(tags, inputPath)
        if (success) {
          return resolve(inputPath)
        } else {
          throw new Error('NodeID3 failed to update tags')
        }
      } catch (err) {
        // Fallback to ffmpeg if node-id3 fails
        console.error('NodeID3 error:', err)
      }
    }

    if (isOverwrite) {
      outputPath = inputPath + '.temp' + path.extname(inputPath)
    }
    
    if (!ffmpegExists()) return reject(new Error('FFmpeg not found'))
    
    const args = ['-i', inputPath]
    const isWav = inputPath.toLowerCase().endsWith('.wav')
    
    if (metadata.coverPath && !isWav) {
      args.push('-i', metadata.coverPath, '-map', '0:a', '-map', '1:v')
      args.push('-c:a', 'copy', '-c:v', 'mjpeg', '-id3v2_version', '3')
      args.push('-metadata:s:v', 'title=Album cover', '-metadata:s:v', 'comment=Cover (front)')
    } else {
      args.push('-c', 'copy')
    }
    
    if (metadata.title) args.push('-metadata', 'title=' + metadata.title)
    if (metadata.artist) args.push('-metadata', 'artist=' + metadata.artist)
    if (metadata.album) args.push('-metadata', 'album=' + metadata.album)
    if (metadata.year) args.push('-metadata', 'date=' + metadata.year)
    if (metadata.track) args.push('-metadata', 'track=' + metadata.track)
    if (metadata.genre) args.push('-metadata', 'genre=' + metadata.genre)
    if (metadata.comment) args.push('-metadata', 'comment=' + metadata.comment)
    if (metadata.albumArtist) args.push('-metadata', 'album_artist=' + metadata.albumArtist)
    if (metadata.composer) args.push('-metadata', 'composer=' + metadata.composer)
    if (metadata.disc) args.push('-metadata', 'disc=' + metadata.disc)
    
    args.push('-y', outputPath)
    
    const { execFile } = require('child_process')
    execFile(FFMPEG_EXE, args, { ...NO_WINDOW }, (err, stdout, stderr) => {
      if (err) {
        if (isOverwrite && fs.existsSync(outputPath)) fs.unlinkSync(outputPath)
        return reject(new Error(stderr || err.message))
      }
      
      if (isOverwrite) {
        try {
          fs.renameSync(outputPath, finalOutputPath)
          resolve(finalOutputPath)
        } catch (renameErr) {
          try {
            fs.copyFileSync(outputPath, finalOutputPath)
            fs.unlinkSync(outputPath)
            resolve(finalOutputPath)
          } catch (copyErr) {
            reject(new Error('Failed to overwrite original file: ' + copyErr.message))
          }
        }
      } else {
        resolve(outputPath)
      }
    })
  })
}

function trimAudio(inputPath, outputPath, startSec, endSec, opts = {}) {
  return new Promise((resolve, reject) => {
    if (!ffmpegExists()) return reject(new Error('FFmpeg not found'))
    
    const duration = endSec - startSec
    const { fadeIn = false, fadeInDur = 2, fadeOut = false, fadeOutDur = 2 } = opts

    // Build afade filter chain if fades are requested
    const filters = []
    if (fadeIn) filters.push(`afade=t=in:st=0:d=${fadeInDur}`)
    if (fadeOut) {
      const outStart = Math.max(0, duration - fadeOutDur)
      filters.push(`afade=t=out:st=${outStart}:d=${fadeOutDur}`)
    }

    let args
    if (filters.length > 0) {
      // Need to re-encode when using audio filters
      args = [
        '-ss', startSec.toString(),
        '-i', inputPath,
        '-t', duration.toString(),
        '-af', filters.join(','),
        '-y', outputPath
      ]
    } else {
      // Stream copy when no filters (faster, lossless)
      args = [
        '-ss', startSec.toString(),
        '-i', inputPath,
        '-t', duration.toString(),
        '-c', 'copy',
        '-y', outputPath
      ]
    }
    
    const { execFile } = require('child_process')
    execFile(FFMPEG_EXE, args, { ...NO_WINDOW }, (err, stdout, stderr) => {
      if (err) {
        return reject(new Error(stderr || err.message))
      }
      resolve({ success: true, outputPath })
    })
  })
}


module.exports = {
  ffmpegExists,
  getFfmpegVersion,
  getAudioPeaks,
  editMetadata,
  trimAudio
}
