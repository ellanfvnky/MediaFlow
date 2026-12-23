import { useState, useRef, useEffect, useCallback } from 'react'
import { Scissors, Play, Pause, Loader2, CheckCircle, AlertCircle, Upload, Music, Folder } from 'lucide-react'
import { useI18n } from '../i18n/I18nContext'

function fmt(s) {
  if (!s || isNaN(s) || s < 0) s = 0
  const m = Math.floor(s / 60)
  const sec = Math.floor(s % 60)
  const cs = Math.floor((s % 1) * 100)
  return `${m}:${String(sec).padStart(2, '0')}.${String(cs).padStart(2, '0')}`
}

export default function TrimmerTab() {
  const { t } = useI18n()
  const [file, setFile] = useState(null)
  const [duration, setDuration] = useState(0)
  const [startSec, setStartSec] = useState(0)
  const [endSec, setEndSec] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)
  const [status, setStatus] = useState({ type: '', msg: '' })
  const [blobUrl, setBlobUrl] = useState(null)
  const [fadeIn, setFadeIn] = useState(false)
  const [fadeInDur, setFadeInDur] = useState(2)
  const [fadeOut, setFadeOut] = useState(false)
  const [fadeOutDur, setFadeOutDur] = useState(2)
  const [outputDir, setOutputDir] = useState('')
  const [isDragging, setIsDragging] = useState(false)

  const audioRef = useRef(null)
  const fileInputRef = useRef(null)
  const canvasRef = useRef(null)
  const waveBoxRef = useRef(null)
  const peaksRef = useRef([])
  const stateRef = useRef({ duration: 0, startSec: 0, endSec: 0 })

  useEffect(() => {
    stateRef.current = { duration, startSec, endSec }
  }, [duration, startSec, endSec])

  useEffect(() => {
    const saved = window.localStorage.getItem('mf_dir_trimmer')
    if (saved) {
      setOutputDir(saved)
      return
    }
    window.api?.getDownloadsDir?.().then(d => {
      if (d) {
        const slash = d.includes('\\') ? '\\' : '/'
        setOutputDir(`${d}${slash}Trimmed`)
      }
    })
  }, [])

  const handleChooseFolder = async () => {
    const folder = await window.api?.chooseFolder?.()
    if (folder) {
      setOutputDir(folder)
      window.localStorage.setItem('mf_dir_trimmer', folder)
    }
  }

  const drawWaveform = useCallback((time) => {
    const canvas = canvasRef.current
    if (!canvas) return
    const dpr = window.devicePixelRatio || 1
    const rect = canvas.getBoundingClientRect()
    if (!rect.width || !rect.height) return

    const w = Math.round(rect.width * dpr)
    const h = Math.round(rect.height * dpr)
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w
      canvas.height = h
    }

    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, w, h)

    const { duration: dur, startSec: sSec, endSec: eSec } = stateRef.current
    if (!dur) return

    const startX = (sSec / dur) * w
    const endX = (eSec / dur) * w
    const playX = Math.max(0, Math.min(w, (time / dur) * w))

    // Subtle highlighted trim region background
    ctx.fillStyle = 'rgba(124, 58, 237, 0.06)'
    ctx.fillRect(startX, 0, Math.max(0, endX - startX), h)

    const peaks = peaksRef.current
    const barCount = Math.max(60, Math.floor(rect.width / 4))
    const step = w / barCount
    const barWidth = Math.max(1.5 * dpr, step * 0.56)
    const midY = h / 2
    const maxBarH = h * 0.84

    for (let i = 0; i < barCount; i++) {
      let amp = 0.25
      if (peaks && peaks.length > 0) {
        const s = Math.floor((i / barCount) * peaks.length)
        const e = Math.max(s + 1, Math.floor(((i + 1) / barCount) * peaks.length))
        let max = 0
        for (let j = s; j < e && j < peaks.length; j++) {
          if (peaks[j] > max) max = peaks[j]
        }
        amp = max
      }
      const barH = Math.max(2 * dpr, Math.min(maxBarH, amp * maxBarH))
      const x = i * step + (step - barWidth) / 2
      const cx = x + barWidth / 2
      const y = midY - barH / 2

      if (cx < startX || cx > endX) {
        ctx.fillStyle = '#E2E8F0'
      } else if (cx <= playX) {
        ctx.fillStyle = '#7C3AED'
      } else {
        ctx.fillStyle = '#C4B5FD'
      }

      if (ctx.roundRect) {
        ctx.beginPath()
        ctx.roundRect(x, y, barWidth, barH, barWidth / 2)
        ctx.fill()
      } else {
        ctx.fillRect(x, y, barWidth, barH)
      }
    }

    // Start & End trim boundary lines
    const edgeW = Math.max(2 * dpr, 2)
    ctx.fillStyle = '#7C3AED'
    ctx.fillRect(Math.max(0, startX - edgeW / 2), 0, edgeW, h)
    ctx.fillRect(Math.min(w - edgeW, endX - edgeW / 2), 0, edgeW, h)

    // Playhead line
    ctx.fillStyle = '#1F1547'
    ctx.fillRect(Math.max(0, Math.min(w - edgeW, playX - edgeW / 2)), 0, edgeW, h)
  }, [])

  const loadFile = async (f) => {
    if (!f) return
    if (blobUrl) URL.revokeObjectURL(blobUrl)
    const url = URL.createObjectURL(f)
    setBlobUrl(url)
    setFile(f)
    setIsLoading(true)
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)
    setStartSec(0)
    setEndSec(0)
    setStatus({ type: '', msg: '' })
    peaksRef.current = []

    if (f.path && window.api?.ai?.getAudioPeaks) {
      window.api.ai.getAudioPeaks(f.path)
        .then(p => {
          peaksRef.current = Array.isArray(p) ? p : []
          drawWaveform(audioRef.current?.currentTime || 0)
        })
        .catch(() => {})
    }
  }

  useEffect(() => {
    return () => { if (blobUrl) URL.revokeObjectURL(blobUrl) }
  }, [blobUrl])

  const handleMetadata = () => {
    const audio = audioRef.current
    if (!audio) return
    const dur = audio.duration
    setDuration(dur)
    setStartSec(0)
    setEndSec(dur)
    setCurrentTime(0)
    setIsLoading(false)
    stateRef.current = { duration: dur, startSec: 0, endSec: dur }
    requestAnimationFrame(() => drawWaveform(0))
  }

  useEffect(() => {
    if (!isLoading && duration > 0) {
      drawWaveform(audioRef.current?.currentTime || currentTime)
    }
  }, [isLoading, duration, startSec, endSec, drawWaveform])

  useEffect(() => {
    if (!waveBoxRef.current) return
    const ro = new ResizeObserver(() => {
      if (duration > 0) drawWaveform(audioRef.current?.currentTime || 0)
    })
    ro.observe(waveBoxRef.current)
    return () => ro.disconnect()
  }, [duration, drawWaveform])

  // Smooth 60fps playhead & live fade preview
  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return

    let rafId = null
    const tick = () => {
      const t = audio.currentTime
      if (t >= endSec && endSec > 0) {
        audio.pause()
        audio.currentTime = startSec
        setCurrentTime(startSec)
        setIsPlaying(false)
        drawWaveform(startSec)
        return
      }

      let vol = 1.0
      if (fadeIn && fadeInDur > 0) {
        const sinceStart = t - startSec
        if (sinceStart < fadeInDur) vol = Math.min(vol, Math.max(0, sinceStart / fadeInDur))
      }
      if (fadeOut && fadeOutDur > 0) {
        const untilEnd = endSec - t
        if (untilEnd < fadeOutDur) vol = Math.min(vol, Math.max(0, untilEnd / fadeOutDur))
      }
      audio.volume = Math.max(0, Math.min(1, vol))

      drawWaveform(t)
      setCurrentTime(t)

      if (!audio.paused) {
        rafId = requestAnimationFrame(tick)
      }
    }

    if (isPlaying) {
      rafId = requestAnimationFrame(tick)
    } else {
      audio.volume = 1
    }

    return () => { if (rafId) cancelAnimationFrame(rafId) }
  }, [isPlaying, fadeIn, fadeOut, fadeInDur, fadeOutDur, startSec, endSec, drawWaveform])

  const togglePlay = () => {
    const audio = audioRef.current
    if (!audio || duration === 0) return
    if (isPlaying) {
      audio.pause()
    } else {
      if (audio.currentTime < startSec || audio.currentTime >= endSec) {
        audio.currentTime = startSec
      }
      audio.play()
    }
  }

  const handleWaveformClick = (e) => {
    if (!duration || !waveBoxRef.current || !audioRef.current) return
    const rect = waveBoxRef.current.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const t = Math.max(startSec, Math.min(endSec, ratio * duration))
    audioRef.current.currentTime = t
    setCurrentTime(t)
    drawWaveform(t)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (!isDragging) setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.currentTarget === e.target) setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    setIsDragging(false)
    const f = e.dataTransfer?.files?.[0]
    if (f) loadFile(f)
  }

  const handleTrim = async () => {
    if (!file || !file.path) return
    setIsProcessing(true)
    setStatus({ type: '', msg: '' })
    try {
      let targetDir = outputDir
      if (!targetDir) {
        const base = await window.api.getDownloadsDir()
        const s = base.includes('\\') ? '\\' : '/'
        targetDir = `${base}${s}Trimmed`
      }
      const ext = file.name.split('.').pop()
      const slash = targetDir.includes('\\') ? '\\' : '/'
      const name = file.name.replace(/\.[^/.]+$/, '')
      const outPath = `${targetDir}${slash}${name}_trimmed_${Date.now()}.${ext}`
      const res = await window.api.trimAudio(file.path, outPath, startSec, endSec, { fadeIn, fadeInDur, fadeOut, fadeOutDur })
      if (res && res.success) {
        setStatus({ type: 'success', msg: `Trimmed audio saved to ${targetDir}` })
      } else {
        setStatus({ type: 'error', msg: (res && res.error) || 'Failed to trim.' })
      }
    } catch (e) {
      setStatus({ type: 'error', msg: e.message })
    } finally {
      setIsProcessing(false)
    }
  }

  const trimLen = Math.max(0, endSec - startSec)
  const startPct = duration > 0 ? (startSec / duration) * 100 : 0
  const endPct = duration > 0 ? (endSec / duration) * 100 : 100

  return (
    <div
      className={`fade-in rounded-2xl p-5 bg-white/90 border transition-colors ${
        isDragging ? 'border-[#7C3AED] border-dashed bg-[#F5F3FF]/50' : 'border-[#E5DDFF]/70'
      }`}
      style={{ boxShadow: '0 1px 0 rgba(255,255,255,1) inset, 0 2px 10px rgba(124,58,237,0.04)' }}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        ref={fileInputRef}
        type="file"
        accept="audio/*"
        className="hidden"
        onChange={e => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (f) loadFile(f)
        }}
      />

      {blobUrl && (
        <audio
          ref={audioRef}
          src={blobUrl}
          preload="auto"
          onLoadedMetadata={handleMetadata}
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          className="hidden"
        />
      )}

      {!file ? (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="w-full py-12 px-6 rounded-xl border-2 border-dashed border-[#D8CEFF] hover:border-[#7C3AED] bg-[#FAFAFF] hover:bg-[#F5F3FF]/70 flex flex-col items-center justify-center gap-2.5 transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-[#F5F3FF] border border-[#EDE9FE] text-[#7C3AED] flex items-center justify-center">
            <Music size={22} aria-hidden="true" />
          </div>
          <span className="text-[15px] font-semibold text-[#1F1547]">{t('trim_select')}</span>
          <span className="text-[12.5px] text-[#6B7280]">MP3, WAV, FLAC, M4A, OGG</span>
        </button>
      ) : (
        <div className="flex flex-col gap-4">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#F3F4F6]">
            <div className="min-w-0 flex-1">
              <h2 className="text-[15px] font-bold text-[#1F1547] truncate" title={file.name}>
                {file.name}
              </h2>
              <p className="text-[12px] text-[#6B7280] mt-0.5">
                {t('trim_selection')} <span className="font-semibold text-[#7C3AED] font-mono">{fmt(trimLen)}</span>
                {duration > 0 && <span> / {fmt(duration)}</span>}
              </p>
            </div>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#E5E7EB] bg-white hover:bg-[#F9FAFB] text-[12px] font-semibold text-[#374151] transition-colors cursor-pointer shrink-0"
            >
              <Upload size={13} aria-hidden="true" />
              {t('trim_change_file')}
            </button>
          </div>

          {/* Waveform & Trim Controls */}
          <div className="rounded-xl bg-[#F9FAFB] border border-[#E5E7EB] p-4 flex flex-col gap-4">
            {isLoading ? (
              <div className="h-[72px] flex items-center justify-center gap-2 text-[13px] text-[#6B7280]">
                <Loader2 size={18} className="animate-spin text-[#7C3AED]" />
                <span>Loading audio…</span>
              </div>
            ) : (
              <>
                <div
                  ref={waveBoxRef}
                  onClick={handleWaveformClick}
                  className="relative w-full h-[72px] rounded-lg overflow-hidden cursor-pointer select-none"
                >
                  <canvas ref={canvasRef} className="w-full h-full block" />
                </div>

                {/* Transport Row */}
                <div className="flex items-center justify-between pt-2 border-t border-[#E5E7EB]/80">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={togglePlay}
                      aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
                      className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all active:scale-95 cursor-pointer ${
                        isPlaying
                          ? 'bg-[#F5F3FF] border-[#C4B5FD] text-[#7C3AED]'
                          : 'bg-white hover:bg-[#F5F3FF] border-[#E5E7EB] hover:border-[#DDD6FE] text-[#7C3AED] shadow-sm'
                      }`}
                    >
                      {isPlaying ? <Pause size={15} className="fill-current" /> : <Play size={15} className="fill-current ml-0.5" />}
                    </button>
                    <span className="text-[12.5px] font-mono">
                      <span className="font-semibold text-[#1F1547]">{fmt(currentTime)}</span>
                      <span className="text-[#6B7280]"> / {fmt(duration)}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-4 text-[12px] font-mono text-[#4B5563]">
                    <span>In: <strong className="text-[#1F1547]">{fmt(startSec)}</strong></span>
                    <span>Out: <strong className="text-[#1F1547]">{fmt(endSec)}</strong></span>
                  </div>
                </div>

                {/* Start & End Sliders */}
                <div className="flex flex-col gap-3 pt-1">
                  <div className="flex items-center gap-3">
                    <label htmlFor="trim-start" className="w-10 text-[12px] font-semibold text-[#4B5563]">Start</label>
                    <input
                      id="trim-start"
                      type="range"
                      min={0}
                      max={duration}
                      step={0.1}
                      value={startSec}
                      onChange={e => {
                        const v = parseFloat(e.target.value)
                        if (v < endSec - 0.5) {
                          setStartSec(v)
                          if (audioRef.current) {
                            audioRef.current.currentTime = v
                            setCurrentTime(v)
                          }
                        }
                      }}
                      style={{
                        background: `linear-gradient(to right, #7C3AED 0%, #7C3AED ${startPct}%, #E5E7EB ${startPct}%, #E5E7EB 100%)`
                      }}
                      className="flex-1 h-1.5 rounded-full appearance-none accent-[#7C3AED] cursor-pointer"
                    />
                    <span className="w-16 text-right text-[12px] font-mono font-semibold text-[#1F1547]">{fmt(startSec)}</span>
                  </div>

                  <div className="flex items-center gap-3">
                    <label htmlFor="trim-end" className="w-10 text-[12px] font-semibold text-[#4B5563]">End</label>
                    <input
                      id="trim-end"
                      type="range"
                      min={0}
                      max={duration}
                      step={0.1}
                      value={endSec}
                      onChange={e => {
                        const v = parseFloat(e.target.value)
                        if (v > startSec + 0.5) {
                          setEndSec(v)
                          if (audioRef.current && audioRef.current.currentTime > v) {
                            audioRef.current.currentTime = Math.max(startSec, v - 2)
                          }
                        }
                      }}
                      style={{
                        background: `linear-gradient(to right, #7C3AED 0%, #7C3AED ${endPct}%, #E5E7EB ${endPct}%, #E5E7EB 100%)`
                      }}
                      className="flex-1 h-1.5 rounded-full appearance-none accent-[#7C3AED] cursor-pointer"
                    />
                    <span className="w-16 text-right text-[12px] font-mono font-semibold text-[#1F1547]">{fmt(endSec)}</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Fade Effects */}
          <div className="rounded-xl bg-white border border-[#E5E7EB] p-3.5 grid grid-cols-2 gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={fadeIn}
                aria-label="Toggle Fade In"
                onClick={() => setFadeIn(v => !v)}
                className={`w-9 h-5 rounded-full relative transition-colors cursor-pointer shrink-0 ${
                  fadeIn ? 'bg-[#7C3AED]' : 'bg-[#D1D5DB]'
                }`}
              >
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${
                  fadeIn ? 'left-[18px]' : 'left-0.5'
                }`} />
              </button>
              <span className={`text-[12.5px] font-semibold shrink-0 ${fadeIn ? 'text-[#1F1547]' : 'text-[#6B7280]'}`}>Fade In</span>
              {fadeIn && (
                <>
                  <input
                    type="range"
                    min={0.5}
                    max={8}
                    step={0.5}
                    value={fadeInDur}
                    onChange={e => setFadeInDur(parseFloat(e.target.value))}
                    aria-label="Fade In duration"
                    className="flex-1 h-1.5 accent-[#7C3AED] cursor-pointer"
                  />
                  <span className="text-[12px] font-mono font-semibold text-[#7C3AED] w-8 text-right">{fadeInDur}s</span>
                </>
              )}
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                role="switch"
                aria-checked={fadeOut}
                aria-label="Toggle Fade Out"
                onClick={() => setFadeOut(v => !v)}
                className={`w-9 h-5 rounded-full relative transition-colors cursor-pointer shrink-0 ${
                  fadeOut ? 'bg-[#7C3AED]' : 'bg-[#D1D5DB]'
                }`}
              >
                <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow-sm transition-all ${
                  fadeOut ? 'left-[18px]' : 'left-0.5'
                }`} />
              </button>
              <span className={`text-[12.5px] font-semibold shrink-0 ${fadeOut ? 'text-[#1F1547]' : 'text-[#6B7280]'}`}>Fade Out</span>
              {fadeOut && (
                <>
                  <input
                    type="range"
                    min={0.5}
                    max={8}
                    step={0.5}
                    value={fadeOutDur}
                    onChange={e => setFadeOutDur(parseFloat(e.target.value))}
                    aria-label="Fade Out duration"
                    className="flex-1 h-1.5 accent-[#7C3AED] cursor-pointer"
                  />
                  <span className="text-[12px] font-mono font-semibold text-[#7C3AED] w-8 text-right">{fadeOutDur}s</span>
                </>
              )}
            </div>
          </div>

          {/* Output Folder */}
          <div className="flex items-center justify-between gap-3 bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl px-3.5 py-2.5">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <Folder size={14} className="text-[#7C3AED] shrink-0" aria-hidden="true" />
              <span className="text-[12px] font-semibold text-[#4B5563] shrink-0">Save to:</span>
              <span className="text-[12px] text-[#374151] truncate" title={outputDir}>
                {outputDir || 'Default folder'}
              </span>
            </div>
            <button
              type="button"
              onClick={handleChooseFolder}
              className="text-[12px] font-semibold text-[#7C3AED] bg-[#F5F3FF] hover:bg-[#EDE9FE] border border-[#DDD6FE] rounded-lg px-3 py-1 transition-colors cursor-pointer shrink-0"
            >
              Change
            </button>
          </div>

          {status.msg && (
            <div className={`px-3.5 py-2.5 rounded-xl text-[12.5px] font-medium flex items-center gap-2.5 border ${
              status.type === 'success'
                ? 'bg-[#ECFDF5] text-[#065F46] border-[#A7F3D0]'
                : 'bg-[#FEF2F2] text-[#991B1B] border-[#FECACA]'
            }`}>
              {status.type === 'success' ? <CheckCircle size={15} className="shrink-0" /> : <AlertCircle size={15} className="shrink-0" />}
              <span>{status.msg}</span>
            </div>
          )}

          <div className="flex justify-end pt-1">
            <button
              type="button"
              onClick={handleTrim}
              disabled={isProcessing || isLoading || duration === 0 || trimLen <= 0}
              className="flex items-center justify-center gap-2 py-2.5 px-5 rounded-xl text-[13px] font-semibold text-white bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] hover:from-[#7C3AED] hover:to-[#6D28D9] shadow-sm transition-colors disabled:opacity-50 cursor-pointer"
            >
              {isProcessing ? <Loader2 size={16} className="animate-spin" /> : <Scissors size={16} />}
              {isProcessing ? t('trim_exporting') : t('trim_export_btn')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
