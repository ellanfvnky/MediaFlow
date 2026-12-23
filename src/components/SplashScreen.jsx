/**
 * MediaFlow - SplashScreen
 * Clean, fast desktop startup screen with real yt-dlp check.
 */
import { useState, useEffect, useRef } from 'react'
import { version } from '../../package.json'

const PLATFORMS = [
  { name: 'YouTube',    img: './youtube.png' },
  { name: 'TikTok',     img: './tiktok.png' },
  { name: 'SoundCloud', img: './soundcloud.png' },
  { name: 'Spotify',    img: './spotify.svg' },
]

export default function SplashScreen({ onDone, onUpdateFound }) {
  const [progress, setProgress]     = useState(0)
  const [statusText, setStatusText] = useState('Starting MediaFlow...')
  const [done, setDone]             = useState(false)
  const progressRef                 = useRef(0)
  const targetRef                   = useRef(0)
  const onDoneRef                   = useRef(onDone)
  const onUpdateFoundRef            = useRef(onUpdateFound)
  onDoneRef.current                 = onDone
  onUpdateFoundRef.current          = onUpdateFound

  // Smooth progress interpolator
  useEffect(() => {
    let raf
    const tick = () => {
      const diff = targetRef.current - progressRef.current
      if (diff > 0.1) {
        progressRef.current += diff * 0.08
        setProgress(Math.min(100, Math.round(progressRef.current)))
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  const animateTo = (t) => { targetRef.current = Math.min(t, 100) }

  // Real startup sequence
  useEffect(() => {
    let cancelled = false
    let unsubStatus = null

    const run = async () => {
      // Phase 1: Boot
      animateTo(24)
      await delay(450); if (cancelled) return

      // Phase 2: App update check
      animateTo(44)
      setStatusText('Checking for updates...')
      if (window.api?.checkAppUpdate) {
        try {
          const [res] = await Promise.all([
            Promise.race([
              window.api.checkAppUpdate(),
              delay(3500).then(() => null),
            ]),
            delay(650),
          ])
          if (cancelled) return
          if (res?.hasUpdate) {
            setStatusText(`Update v${res.latest} available`)
            onUpdateFoundRef.current?.(res)
          } else if (res && !res.error) {
            setStatusText('App is up to date')
          } else {
            setStatusText('Skipped update check')
          }
        } catch {
          if (cancelled) return
        }
      } else {
        await delay(650); if (cancelled) return
      }

      animateTo(62)
      await delay(420); if (cancelled) return

      // Phase 3: yt-dlp engine check
      setStatusText('Checking media engine...')
      if (window.api?.onYtdlpStatus) {
        unsubStatus = window.api.onYtdlpStatus((msg) => {
          if (!msg) return
          setStatusText(msg)
          if (msg.includes('Mendownload') || msg.includes('Mengupdate')) {
            const m = msg.match(/(\d+)%/)
            animateTo(m ? 62 + Math.floor(parseInt(m[1], 10) * 0.30) : 74)
          } else if (msg.includes('✓') || msg.includes('siap') || msg.includes('diupdate')) {
            animateTo(92)
          }
        })
      }

      if (window.api?.checkYtdlp) {
        await Promise.all([window.api.checkYtdlp(), delay(550)])
      } else {
        await delay(550)
      }
      if (cancelled) return

      if (unsubStatus) { try { unsubStatus() } catch (_) {} }

      // Phase 4: Launch
      animateTo(100)
      setStatusText('Ready')
      await delay(500); if (cancelled) return

      setDone(true)
      await delay(300)
      if (!cancelled) onDoneRef.current?.()
    }

    run()
    return () => {
      cancelled = true
      if (unsubStatus) { try { unsubStatus() } catch (_) {} }
    }
  }, [])

  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 9999,
      background: 'linear-gradient(180deg, #FAF9FF 0%, #F1EDFF 100%)',
      display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
      overflow: 'hidden', WebkitAppRegion: 'drag',
      opacity: done ? 0 : 1,
      transform: done ? 'scale(1.015)' : 'scale(1)',
      transition: 'opacity 0.28s ease, transform 0.28s ease',
      userSelect: 'none',
    }}>
      {/* Center brand + loader */}
      <div style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        width: 280,
      }}>
        {/* Logo */}
        <div style={{
          width: 72, height: 72, borderRadius: 20,
          background: '#FFFFFF',
          border: '1px solid rgba(124, 58, 237, 0.12)',
          boxShadow: '0 10px 30px rgba(124, 58, 237, 0.12), 0 1px 2px rgba(0, 0, 0, 0.04)',
          display: 'flex', alignItems: 'center', justifyContent: 'center',
          marginBottom: 18,
        }}>
          <img
            src="./logo.png"
            alt="MediaFlow"
            style={{ width: 48, height: 48, objectFit: 'contain' }}
          />
        </div>

        {/* Title */}
        <h1 style={{
          margin: '0 0 6px', fontSize: 28, fontWeight: 800, letterSpacing: '-0.03em',
          lineHeight: 1,
          fontFamily: '"SF Pro Display", -apple-system, BlinkMacSystemFont, sans-serif',
        }}>
          <span style={{ color: '#1F1547' }}>Media</span>
          <span style={{ color: '#7C3AED' }}>Flow</span>
        </h1>

        <p style={{
          margin: '0 0 30px', fontSize: 12.5, color: '#6B7280', fontWeight: 400,
        }}>
          Media Downloader &amp; AI Audio Suite
        </p>

        {/* Sleek progress bar */}
        <div style={{
          width: '100%', height: 4, borderRadius: 99,
          background: 'rgba(124, 58, 237, 0.12)',
          overflow: 'hidden',
          marginBottom: 12,
        }}>
          <div style={{
            width: `${Math.max(4, progress)}%`,
            height: '100%',
            borderRadius: 99,
            background: 'linear-gradient(90deg, #7C3AED 0%, #9F67FF 100%)',
            transition: 'width 0.15s ease-out',
          }} />
        </div>

        {/* Status + percentage */}
        <div style={{
          width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          gap: 12,
        }}>
          <span style={{
            fontSize: 11.5, color: '#6B7280', fontWeight: 500,
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            {statusText}
          </span>
          <span style={{
            fontSize: 11.5, color: '#7C3AED', fontWeight: 600,
            fontVariantNumeric: 'tabular-nums', flexShrink: 0,
          }}>
            {progress}%
          </span>
        </div>
      </div>

      {/* Supported platforms footer */}
      <div style={{
        position: 'absolute', bottom: 26,
        display: 'flex', alignItems: 'center', gap: 20,
      }}>
        {PLATFORMS.map((p) => (
          <div key={p.name} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <img
              src={p.img}
              alt={p.name}
              style={{ width: 16, height: 16, objectFit: 'contain', borderRadius: 3 }}
            />
            <span style={{ fontSize: 12, fontWeight: 500, color: '#4B5563' }}>
              {p.name}
            </span>
          </div>
        ))}
      </div>

      {/* Subtle version label */}
      <span style={{
        position: 'absolute', bottom: 26, right: 24,
        fontSize: 11, fontWeight: 500, color: '#9CA3AF',
      }}>
        v{version}
      </span>
    </div>
  )
}

const delay = (ms) => new Promise(r => setTimeout(r, ms))
