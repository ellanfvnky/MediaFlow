'use strict'

const fs            = require('fs')
const path          = require('path')
const { spawn }     = require('child_process')
const { Notification } = require('electron')

const { YTDLP_EXE, FFMPEG_DIR, THUMBNAILS_DIR, PUBLIC_DIR } = require('../constants/paths')
const { NO_WINDOW }                  = require('../utils/constants')
const { ytdlpExists, jsRuntimeArgs, tiktokArgs } = require('./ytdlpService')
const { downloadThumbnail }          = require('./thumbnailService')
const { addHistory }                 = require('./historyService')
const { readSettings }               = require('./settingsService')
const { detectPlatform, isTikTok, isSpotify } = require('../utils/platformDetect')
const { resolveSpotifyTrack }        = require('./spotifyService')
const { safeSend }                   = require('../utils/safeSend')

let dlProcess = null  // active yt-dlp subprocess

async function startDownload(event, { url, format, quality, outputDir, title, duration, thumbnail, isAdmin }) {
  // Proceed with download directly since maintenance is removed
  // ────────────────────────────────────────────────────────────────────────

  if (!ytdlpExists()) return { error: 'yt-dlp tidak ditemukan.' }

  const istt = isTikTok(url)
  const isSp = isSpotify(url)

  // FIX: gunakan `let` agar resolvedDuration bisa diisi dari --dump-json
  let resolvedDuration    = duration  || 0
  let resolvedTitle       = title     || ''
  let resolvedThumbnail   = thumbnail || ''
  let spotifyMeta         = null
  let downloadTarget      = url

  if (isSp) {
    safeSend(event.sender, 'download-progress', { pct: 5, status: 'Fetching Spotify track info…' })
    try {
      spotifyMeta = await resolveSpotifyTrack(url)
      resolvedTitle     = spotifyMeta.fullTitle
      resolvedDuration  = spotifyMeta.duration || resolvedDuration
      resolvedThumbnail = spotifyMeta.thumbnail || resolvedThumbnail
      downloadTarget    = format === 'MP4' ? spotifyMeta.searchQueryVideo : spotifyMeta.searchQueryAudio
    } catch (e) {
      return { error: e.message || 'Gagal mengambil info lagu dari Spotify.' }
    }
  }

  // Derive YouTube thumbnail URL dari video ID
  if (!resolvedThumbnail) {
    const ytMatch = url.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([A-Za-z0-9_-]{11})/)
    if (ytMatch) resolvedThumbnail = `https://img.youtube.com/vi/${ytMatch[1]}/mqdefault.jpg`
  }

  // FIX: Selalu fetch --dump-json untuk mendapatkan duration + thumbnail (jika belum ada)
  // Sebelumnya hanya dijalankan jika thumbnail kosong, sehingga duration tidak pernah terisi
  const fetchedInfo = isSp ? null : await new Promise((res) => {
    const infoArgs = ['--dump-json', '--no-download', '--no-playlist', ...jsRuntimeArgs(), ...(isTikTok(url) ? tiktokArgs() : []), url]
    const infoProc = spawn(YTDLP_EXE, infoArgs, { ...NO_WINDOW, stdio: ['ignore', 'pipe', 'ignore'] })
    let raw = ''
    infoProc.stdout.setEncoding('utf8')
    infoProc.stdout.on('data', d => { raw += d })
    infoProc.on('close', () => { try { res(JSON.parse(raw)) } catch { res(null) } })
    infoProc.on('error', () => res(null))
    setTimeout(() => { try { infoProc.kill() } catch {} res(null) }, 8000)
  })

  if (fetchedInfo) {
    if (!resolvedThumbnail && fetchedInfo.thumbnail) resolvedThumbnail = fetchedInfo.thumbnail
    if (!resolvedDuration  && fetchedInfo.duration)  resolvedDuration  = fetchedInfo.duration
    if (!resolvedTitle     && fetchedInfo.title)      resolvedTitle     = fetchedInfo.title
  }

  const subfolderName = format === 'MP3' ? 'Music' : (format === 'MP4' ? 'Video' : 'Artwork')
  const finalOutputDir = path.join(outputDir, subfolderName)
  if (!fs.existsSync(finalOutputDir)) {
    fs.mkdirSync(finalOutputDir, { recursive: true })
  }

  // Spotify Artwork: langsung unduh cover art 640x640 dari Spotify tanpa yt-dlp
  if (isSp && format === 'Artwork' && resolvedThumbnail) {
    safeSend(event.sender, 'download-progress', { pct: 50, status: 'Downloading Spotify cover art…' })
    const thumbFilename = Buffer.from(url).toString('base64').replace(/[/+=]/g, '_').slice(0, 64)
    const localThumb = await downloadThumbnail(resolvedThumbnail, thumbFilename)
    if (!localThumb || !fs.existsSync(localThumb)) {
      return { error: 'Gagal mengunduh cover art Spotify.' }
    }
    const destArt = path.join(finalOutputDir, `${spotifyMeta.safeFilename}.jpg`)
    fs.copyFileSync(localThumb, destArt)
    addHistory({
      title:     resolvedTitle,
      url,
      platform:  'Spotify',
      format:    'Artwork',
      quality,
      filepath:  destArt,
      duration:  resolvedDuration,
      thumbnail: localThumb,
    })
    safeSend(event.sender, 'download-progress', { pct: 100, status: '✓ Done!' })
    return { success: true, filepath: destArt }
  }

  const template = isSp && spotifyMeta
    ? path.join(finalOutputDir, `${spotifyMeta.safeFilename}.%(ext)s`)
    : path.join(finalOutputDir, '%(title)s.%(ext)s')
  const args = [
    '--no-playlist', '--retries', '3',
    '--socket-timeout', '30',
    '--newline', '--progress',
    '--no-update',
    ...jsRuntimeArgs(),
    '--output', template,
    '--ffmpeg-location', FFMPEG_DIR,
  ]
  if (format === 'Artwork') {
    args.push('--skip-download', '--write-thumbnail')
  } else {
    args.push('--add-metadata', '--embed-thumbnail', '--convert-thumbnails', 'png')
    if (istt) args.push(...tiktokArgs(), '--write-thumbnail')
    
    if (format === 'MP3') {
      const bitrate = quality.replace(/\D/g, '') || '192'
      args.push(
        '--format', 'bestaudio/best',
        '--extract-audio',
        '--audio-format', 'mp3',
        '--audio-quality', bitrate + 'k',
      )
    } else {
      const height = quality.replace(/\D/g, '') || '720'
      args.push(
        '--format',
        `bestvideo[height<=${height}][ext=mp4]+bestaudio[ext=m4a]/bestvideo[height<=${height}]+bestaudio/best[height<=${height}]/best`,
        '--merge-output-format', 'mp4',
      )
    }
    args.push('--exec', 'echo MEDIAFLOW_DONE:{}')
  }
  args.push(downloadTarget)

  return new Promise((resolve) => {
    let outputFile   = null
    let errorLines   = []
    let liveThumbUrl = resolvedThumbnail  // sudah terisi YouTube URL jika YouTube

    dlProcess = spawn(YTDLP_EXE, args, { ...NO_WINDOW, stdio: ['ignore', 'pipe', 'pipe'] })

    dlProcess.stdout.setEncoding('utf8')
    dlProcess.stderr.setEncoding('utf8')

    dlProcess.stdout.on('data', (data) => {
      for (const line of data.split('\n')) {
        const l = line.trim()

        // Progress percentage
        if (l.includes('[download]') && l.match(/(\d+\.?\d*)%/)) {
          const pct        = Math.min(parseFloat(l.match(/(\d+\.?\d*)%/)[1]), 94)
          const speedMatch = l.match(/at\s+([\d.]+\s*\w+\/s)/)
          const speed      = speedMatch ? speedMatch[1] : ''
          safeSend(event.sender, 'download-progress', { pct, status: `Downloading… ${speed}`.trim() })
        }

        // Capture --exec final path (paling reliable)
        const execMatch = l.match(/MEDIAFLOW_DONE:(.+)/)
        if (execMatch) outputFile = execMatch[1].trim().replace(/^"|"$/g, '')

        // Capture destination file (fallback)
        const destMatch = l.match(/\[download\] Destination:\s*(.+)/)
        if (destMatch) outputFile = destMatch[1].trim()

        // FIX: Tangkap juga hasil akhir ExtractAudio & Merger
        // (file intermediate .webm/.opus dihapus setelah konversi, jadi outputFile harus diupdate)
        const extractMatch = l.match(/\[ExtractAudio\] Destination:\s*(.+)/)
        if (extractMatch) outputFile = extractMatch[1].trim()

        const mergerMatch = l.match(/\[Merger\] Merging formats into\s+"(.+)"/)
        if (mergerMatch) outputFile = mergerMatch[1].trim()

        // Capture artwork output when using --skip-download
        if (format === 'Artwork') {
          const thumbMatch = l.match(/Writing .*thumbnail .* to: (.+)/)
          if (thumbMatch) {
            outputFile = thumbMatch[1].trim()
          }
        }

        // Conversion / metadata stages
        if (l.includes('[ExtractAudio]') || l.includes('[Merger]'))
          safeSend(event.sender, 'download-progress', { pct: 95, status: 'Converting…' })

        if (l.includes('[EmbedThumbnail]') || l.includes('[ffmpeg]'))
          safeSend(event.sender, 'download-progress', { pct: 97, status: 'Embedding metadata…' })

        if (l.toUpperCase().includes('ERROR')) errorLines.push(l)
      }
    })

    dlProcess.stderr.on('data', (data) => {
      const text = data.trim()
      // yt-dlp kadang print JSON info ke stderr — ambil thumbnail jika belum ada
      if (!liveThumbUrl && text.startsWith('{')) {
        try {
          const info = JSON.parse(text)
          if (info.thumbnail) liveThumbUrl = info.thumbnail
        } catch (_) {}
      }
      // FIX: Tangkap Destination & MEDIAFLOW_DONE dari stderr juga (Windows kadang output ke sini)
      for (const line of text.split('\n')) {
        const l = line.trim()
        const execMatch    = l.match(/MEDIAFLOW_DONE:(.+)/)
        if (execMatch)    outputFile = execMatch[1].trim().replace(/^"|"$/g, '')
        const destMatch    = l.match(/\[download\] Destination:\s*(.+)/)
        if (destMatch)    outputFile = destMatch[1].trim()
        const extractMatch = l.match(/\[ExtractAudio\] Destination:\s*(.+)/)
        if (extractMatch) outputFile = extractMatch[1].trim()
        const mergerMatch  = l.match(/\[Merger\] Merging formats into\s+"(.+)"/)
        if (mergerMatch)  outputFile = mergerMatch[1].trim()
      }
      errorLines.push(text)
    })

    dlProcess.on('close', async (code) => {
      dlProcess = null

      if (code !== 0) {
        const allLines = errorLines
          .flatMap(chunk => chunk.split('\n'))
          .map(l => l.trim())
          .filter(Boolean)
        const realErrors = allLines.filter(l => /^ERROR:/i.test(l))
        const err = (realErrors.length ? realErrors : allLines).join('\n') || 'Download failed.'
        return resolve({ error: err.slice(0, 300) })
      }

      // Resolve final file path
      const ext       = format === 'MP3' ? 'mp3' : format === 'Artwork' ? 'jpg' : 'mp4'
      let   finalPath = null

      if (outputFile) {
        const candidate = outputFile.replace(/\.[^.]+$/, `.${ext}`)
        if (fs.existsSync(candidate))       finalPath = candidate
        else if (fs.existsSync(outputFile)) finalPath = outputFile
      }

      if (!finalPath) {
        try {
          // FIX: perluas fallback — cari .mp3/.mp4 + format audio lain (.m4a, .opus, .webm) atau .jpg
          // dan hapus batasan 60 detik (file bisa jadi sudah ada sebelum close terpanggil)
          const fileExts = format === 'MP3'
            ? ['.mp3', '.m4a', '.opus', '.webm', '.ogg']
            : format === 'Artwork'
            ? ['.jpg', '.jpeg', '.webp', '.png']
            : ['.mp4', '.mkv', '.webm']
          const now   = Date.now()
          const files = fs.readdirSync(finalOutputDir)
            .filter(f => fileExts.some(e => f.toLowerCase().endsWith(e)))
            .filter(f => !f.endsWith('.part') && !f.includes('.temp.'))
            .map(f => ({ f, t: fs.statSync(path.join(finalOutputDir, f)).mtimeMs }))
            .filter(({ t }) => now - t < 600_000)   // perluas ke 10 menit
            .sort((a, b) => b.t - a.t)
          if (files.length) finalPath = path.join(finalOutputDir, files[0].f)
        } catch (_) {}
      }

      // Download thumbnail ke disk
      const thumbFilename = Buffer.from(url).toString('base64').replace(/[/+=]/g, '_').slice(0, 64)
      let localThumb = null

      // FIX: Untuk TikTok — ambil file thumbnail yang di-write yt-dlp langsung ke outputDir
      // (lebih reliable daripada download dari URL yang cepat expire)
      if (istt) {
        try {
          const thumbFiles = fs.readdirSync(finalOutputDir)
            .filter(f => /\.(jpg|jpeg|webp|png)$/i.test(f))
            .map(f => ({ f, t: fs.statSync(path.join(finalOutputDir, f)).mtimeMs }))
            .sort((a, b) => b.t - a.t)

          if (thumbFiles.length) {
            const srcThumb  = path.join(finalOutputDir, thumbFiles[0].f)
            const destThumb = path.join(THUMBNAILS_DIR, thumbFilename + '.jpg')
            fs.mkdirSync(THUMBNAILS_DIR, { recursive: true })
            fs.copyFileSync(srcThumb, destThumb)
            // Hapus file thumbnail sementara dari outputDir HANYA JIKA BUKAN ARTWORK
            if (format !== 'Artwork') {
              try { fs.unlinkSync(srcThumb) } catch (_) {}
            }
            localThumb = destThumb
          }
        } catch (_) {}
      }

      // Non-TikTok atau fallback jika --write-thumbnail gagal
      if (!localThumb) {
        localThumb = await downloadThumbnail(liveThumbUrl, thumbFilename)
      }

      // Untuk Spotify MP3: tanamkan judul, artis, dan cover art asli Spotify ke ID3 tag
      if (isSp && spotifyMeta && format === 'MP3' && finalPath && fs.existsSync(finalPath)) {
        try {
          const NodeID3 = require('node-id3')
          const tags = {
            title: spotifyMeta.title,
            artist: spotifyMeta.artist || undefined,
          }
          if (localThumb && fs.existsSync(localThumb)) {
            tags.image = {
              mime: 'image/jpeg',
              type: { id: 3, name: 'front cover' },
              description: 'Spotify Cover',
              imageBuffer: fs.readFileSync(localThumb),
            }
          }
          NodeID3.update(tags, finalPath)
        } catch (id3Err) {
          console.error('Failed to embed Spotify ID3 tags:', id3Err)
        }
      }

      // Convert/Resize Artwork using FFMPEG for highest quality (WebP support)
      if (format === 'Artwork' && finalPath) {
        try {
          const { execFileSync } = require('child_process')
          const ffmpegExe = path.join(FFMPEG_DIR, 'ffmpeg.exe')
          const ffprobeExe = path.join(FFMPEG_DIR, 'ffprobe.exe')
          
          // Get dimensions via ffprobe (using execFileSync avoids cmd.exe quote parsing issues)
          const ffprobeArgs = [
            '-v', 'error',
            '-select_streams', 'v:0',
            '-show_entries', 'stream=width,height',
            '-of', 'csv=s=x:p=0',
            finalPath
          ]
          const dim = execFileSync(ffprobeExe, ffprobeArgs).toString().trim()
          const [w, h] = dim.split('x').map(Number)
          
          if (w && h) {
            const ratio = w / h
            let scaleFilter = ''
            
            if (quality !== 'Original') {
              if (ratio > 1.3) {
                // Widescreen
                scaleFilter = quality === 'High' ? 'scale=1920:-1' : 'scale=1280:-1'
              } else if (ratio < 0.75) {
                // Portrait
                scaleFilter = quality === 'High' ? 'scale=-1:1920' : 'scale=-1:1280'
              } else {
                // Square
                const target = quality === 'High' ? 1500 : 1000
                scaleFilter = `scale=${target}:${target}`
              }
            }
            
            let jpgPath = finalPath.replace(/\.[^.]+$/, '.jpg')
            let outPath = jpgPath
            
            // If the original file is ALREADY a .jpg, use a temporary file for ffmpeg output
            // to avoid reading and writing to the exact same file simultaneously!
            if (finalPath.toLowerCase() === jpgPath.toLowerCase()) {
              outPath = finalPath + '.temp.jpg'
            }
            
            // FFMPEG conversion (-q:v 1 for maximum JPEG quality)
            const ffmpegArgs = [
              '-i', finalPath
            ]
            if (scaleFilter) {
              ffmpegArgs.push('-vf', scaleFilter)
            }
            ffmpegArgs.push('-map_metadata', '-1', '-q:v', '1', '-y', outPath)
            
            execFileSync(ffmpegExe, ffmpegArgs)
            
            // Inject 300 DPI metadata directly into the JFIF header
            let buf = fs.readFileSync(outPath)
            if (buf.length > 18 && 
                buf[0] === 0xFF && buf[1] === 0xD8 && // SOI
                buf[2] === 0xFF && buf[3] === 0xE0 && // APP0
                buf[6] === 0x4A && buf[7] === 0x46 && buf[8] === 0x49 && buf[9] === 0x46 && buf[10] === 0x00) { // JFIF
              buf[13] = 1;     // Units: DPI
              buf[14] = 0x01;  // X density (300)
              buf[15] = 0x2C;
              buf[16] = 0x01;  // Y density (300)
              buf[17] = 0x2C;
              fs.writeFileSync(outPath, buf)
            }
            
            // Inject EXIF 300 DPI (Overrides any remaining 96 DPI tag that Windows might cache)
            try {
              const piexif = require('piexifjs')
              let jpegData = fs.readFileSync(outPath).toString('binary')
              let exifObj = { '0th': {}, 'Exif': {}, 'GPS': {}, 'Interop': {}, '1st': {} }
              
              // If image already has EXIF, parse it to preserve it while overriding DPI
              try { exifObj = piexif.load(jpegData) } catch (e) {}
              
              exifObj['0th'][piexif.ImageIFD.XResolution] = [300, 1]
              exifObj['0th'][piexif.ImageIFD.YResolution] = [300, 1]
              exifObj['0th'][piexif.ImageIFD.ResolutionUnit] = 2 // 2 = inches (DPI)
              
              const exifbytes = piexif.dump(exifObj)
              const newData = piexif.insert(exifbytes, jpegData)
              fs.writeFileSync(outPath, Buffer.from(newData, 'binary'))
            } catch (exifErr) {
              console.error('Failed to inject EXIF DPI:', exifErr)
            }

            // Replace original with the processed file
            if (outPath !== finalPath) {
              try { fs.unlinkSync(finalPath) } catch (_) {}
              if (outPath !== jpgPath) {
                fs.renameSync(outPath, jpgPath)
              }
            }
            finalPath = jpgPath
          }
        } catch (e) {
          console.error('Failed to process artwork with ffmpeg:', e)
          return resolve({ error: 'Gagal memproses gambar (FFMPEG Error): ' + (e.message || e.toString()) })
        }
      }

      // Save to history
      addHistory({
        title:     resolvedTitle || (finalPath ? path.basename(finalPath) : url),
        url,
        platform:  detectPlatform(url) || 'Unknown',
        format,
        quality,
        filepath:  finalPath || '',
        duration:  resolvedDuration,
        thumbnail: localThumb || liveThumbUrl || '',
      })

      safeSend(event.sender, 'download-progress', { pct: 100, status: '✓ Done!' })

      // Desktop notification
      const cfg = readSettings()
      if (cfg.notifications !== false && Notification.isSupported()) {
        new Notification({
          title: 'MediaFlow – Download Selesai',
          body:  resolvedTitle || 'File berhasil didownload.',
          icon:  path.join(PUBLIC_DIR, 'icon.ico'),
        }).show()
      }

      if (!finalPath) {
        return resolve({ error: 'Download selesai tapi file tidak dapat ditemukan di folder output.' })
      }
      resolve({ success: true, filepath: finalPath })
    })
  })
}

function cancelDownload() {
  if (dlProcess) {
    try { dlProcess.kill() } catch (_) {}
    dlProcess = null
  }
}

module.exports = { startDownload, cancelDownload }