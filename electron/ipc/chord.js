'use strict'

const { ipcMain, BrowserWindow } = require('electron')
const cheerio = require('cheerio')

// Helper: buat hidden BrowserWindow dengan sesi terisolasi
function createScrapeWindow() {
  return new BrowserWindow({
    show: true,
    x: -10000,
    y: -10000,
    width: 1280,
    height: 800,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      partition: 'persist:scraper'
    }
  })
}

// Helper: load URL, tunggu load selesai (skip Cloudflare), lalu jalankan callback
function loadAndExecute(url, onReady) {
  return new Promise((resolve) => {
    let settled = false
    const done = (val) => { if (!settled) { settled = true; resolve(val) } }

    const win = createScrapeWindow()

    win.webContents.on('did-finish-load', async () => {
      try {
        const title = await win.webContents.executeJavaScript('document.title')
        if (title.includes('Attention Required') || title.includes('Just a moment')) {
          return // tunggu Cloudflare redirect, did-finish-load akan fire lagi
        }
        // Tunggu 3 detik agar AJAX/Google CSE selesai render
        setTimeout(async () => {
          if (win.isDestroyed()) return
          try {
            const result = await onReady(win)
            if (!win.isDestroyed()) win.destroy()
            done(result)
          } catch (err) {
            console.error('[chord] executeJS error:', err)
            if (!win.isDestroyed()) win.destroy()
            done(null)
          }
        }, 3000)
      } catch (err) {
        console.error('[chord] title check error:', err)
        if (!win.isDestroyed()) win.destroy()
        done(null)
      }
    })

    win.webContents.on('did-fail-load', () => {
      if (!win.isDestroyed()) win.destroy()
      done(null)
    })

    // Hard timeout 25 detik
    setTimeout(() => {
      if (!win.isDestroyed()) win.destroy()
      done(null)
    }, 25000)

    win.loadURL(url)
  })
}

// ══════════════════════════════════════════════════════════════════════════════
// SEARCH CHORDS
// ══════════════════════════════════════════════════════════════════════════════
ipcMain.handle('search-chords', async (_, query) => {
  try {
    const url = `https://www.chordtela.com/search?q=${encodeURIComponent(query)}`

    const results = await loadAndExecute(url, async (win) => {
      // Langsung query DOM di browser — cari semua <a> yang mengarah ke chordtela
      const json = await win.webContents.executeJavaScript(`
        (function() {
          var all = document.querySelectorAll('a');
          var results = [];
          for (var i = 0; i < all.length; i++) {
            var a = all[i];
            var t = a.textContent.trim();
            var u = a.href;
            if (t && u && u.indexOf('chordtela.com') !== -1 && u.indexOf('.html') !== -1 && t.length > 5) {
              var exists = false;
              for (var j = 0; j < results.length; j++) {
                if (results[j].url === u) { exists = true; break; }
              }
              if (!exists) results.push({ title: t, url: u });
            }
          }
          return JSON.stringify(results);
        })()
      `)
      const allResults = JSON.parse(json)
      
      // Filter: hanya tampilkan yang relevan dengan query
      const queryWords = query.toLowerCase().split(/\s+/)
      const filtered = allResults.filter(r => {
        const titleLower = r.title.toLowerCase()
        const urlLower = r.url.toLowerCase()
        return queryWords.some(w => titleLower.includes(w) || urlLower.includes(w))
      })
      
      return filtered.length > 0 ? filtered : allResults
    })

    return results || []
  } catch (error) {
    console.error('[chord] search error:', error)
    return []
  }
})

// ══════════════════════════════════════════════════════════════════════════════
// GET CHORD DETAIL
// ══════════════════════════════════════════════════════════════════════════════
ipcMain.handle('get-chord-detail', async (_, url) => {
  try {
    const content = await loadAndExecute(url, async (win) => {
      const html = await win.webContents.executeJavaScript('document.documentElement.outerHTML')
      const $ = cheerio.load(html)

      // Cari konten chord di post-body atau entry-content
      const postBody = $('.post-body, .entry-content, .entry-content-wrap')
      if (!postBody.length) return 'Chord tidak ditemukan pada halaman ini.'

      // Hapus elemen sampah sebelum extract teks
      postBody.find('script, style, iframe, noscript, ins, .adsbygoogle, .widget, .follow-widget, .bandsintown-widget').remove()
      // Hapus elemen iklan/tracking
      postBody.find('[id*="ads"], [class*="ads"], [id*="banner"], [class*="banner"]').remove()
      // Hapus toolbar bawaan Chordtela (Mode Lirik, Auto Scroll, transpose, font size)
      postBody.find('.tela-button, .mode-button, .scroll-button, .autoscroll, #transup, #transdown, input[type="button"], .tools-chord, .tools-wrap, .notranslate, [onclick]').remove()
      postBody.find('button').remove()

      const postBodyHtml = postBody.html()
      if (!postBodyHtml) return 'Chord tidak ditemukan pada halaman ini.'

      const textWithNewlines = postBodyHtml
        .replace(/<br\s*[\/]?>/gi, '\n')
        .replace(/<\/p>/gi, '\n\n')
        .replace(/<\/div>/gi, '\n')

      const $clean = cheerio.load(textWithNewlines)
      // Hapus lagi script/style yang mungkin tersisa
      $clean('script, style').remove()
      
      let text = $clean.text().trim()
      
      // Bersihkan teks UI bawaan Chordtela yang ikut ter-scrape
      text = text.replace(/Mode Lirik/gi, '')
      text = text.replace(/Auto Scroll/gi, '')
      text = text.replace(/\[.*?Transpose.*?\]/gi, '')
      text = text.replace(/Font Size/gi, '')
      
      // Bersihkan baris kosong berlebihan (lebih dari 2 baris kosong jadi 2)
      text = text.replace(/\n{3,}/g, '\n\n')
      text = text.trim()
      
      return text
    })

    return content || 'Gagal memuat chord.'
  } catch (error) {
    console.error('[chord] detail error:', error)
    return 'Gagal mengambil data chord.'
  }
})
