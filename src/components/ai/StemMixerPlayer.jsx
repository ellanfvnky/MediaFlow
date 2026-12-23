import React, { useEffect, useRef, useState, useCallback } from 'react'
import { Play, Pause, Download, Loader2, CheckCircle2, RotateCcw } from 'lucide-react'
import { useI18n } from '../../i18n/I18nContext'

// Shared AudioContext (never closed) so createMediaElementSource never detaches to a dead context
let sharedAudioCtx = null
const mediaGraphMap = new WeakMap()

function getGainForElement(el) {
  if (!el) return null
  if (mediaGraphMap.has(el)) {
    const entry = mediaGraphMap.get(el)
    if (entry.ctx.state === 'suspended') entry.ctx.resume().catch(() => {})
    return entry
  }
  try {
    const AudioCtx = window.AudioContext || window.webkitAudioContext
    if (!AudioCtx) return null
    if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
      sharedAudioCtx = new AudioCtx()
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume().catch(() => {})
    }
    const src = sharedAudioCtx.createMediaElementSource(el)
    const gain = sharedAudioCtx.createGain()
    src.connect(gain)
    gain.connect(sharedAudioCtx.destination)
    const entry = { ctx: sharedAudioCtx, gain }
    mediaGraphMap.set(el, entry)
    return entry
  } catch (_) {
    return null
  }
}

function fmtTime(sec) {
  if (!sec || isNaN(sec) || sec < 0) return '0:00'
  const m = Math.floor(sec / 60)
  const s = Math.floor(sec % 60)
  return `${m}:${String(s).padStart(2, '0')}`
}

function extractStemName(filePath) {
  if (!filePath) return ''
  const base = filePath.split(/[/\\]/).pop() || ''
  const m = base.match(/_\(([^)]+)\)_/)
  if (m && m[1]) return m[1].trim()
  return ''
}

function getStemLabels(instPath, vocPath, t) {
  const rawInst = extractStemName(instPath)
  const rawVoc  = extractStemName(vocPath)
  const isVocalPair = !rawVoc || /^vocals?$/i.test(rawVoc)

  if (isVocalPair && (!rawInst || /^(instrumental|no[\s_-]?vocals?|other)$/i.test(rawInst))) {
    return {
      preset1:   t('ai_karaoke'),
      preset2:   t('ai_acapella'),
      legend1:   t('ai_legend_music'),
      legend2:   t('ai_legend_vocals'),
      title1:    t('ai_music_title'),
      sub1:      t('ai_music_sub'),
      title2:    t('ai_vocals_title'),
      sub2:      t('ai_vocals_sub'),
    }
  }

  const label2 = rawVoc || 'Target Stem'
  const label1 = rawInst || `No ${label2}`
  return {
    preset1: label1,
    preset2: `${label2} Only`,
    legend1: label1,
    legend2: label2,
    title1:  label1,
    sub1:    `Without ${label2}`,
    title2:  label2,
    sub2:    `Isolated ${label2} Track`,
  }
}

export default function StemMixerPlayer({
  instPath,
  vocPath,
  format = 'WAV',
  onSaveInst,
  onSaveVoc,
  onNewSong,
}) {
  const { t } = useI18n()
  const fmt = (format || 'WAV').toUpperCase()

  const [port, setPort] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const [isPlaying, setIsPlaying] = useState(false)

  // Mixer state
  const [instVol, setInstVol] = useState(100)
  const [vocVol, setVocVol] = useState(100)
  const [instMuted, setInstMuted] = useState(false)
  const [vocMuted, setVocMuted] = useState(false)
  const [instSolo, setInstSolo] = useState(false)
  const [vocSolo, setVocSolo] = useState(false)

  // Download feedback
  const [savingInst, setSavingInst] = useState(false)
  const [savedInst, setSavedInst] = useState(false)
  const [savingVoc, setSavingVoc] = useState(false)
  const [savedVoc, setSavedVoc] = useState(false)
  const [savingAll, setSavingAll] = useState(false)
  const [savedAll, setSavedAll] = useState(false)

  // Streaming <audio> elements (routed via shared GainNode for zipper-free faders)
  const instAudioRef = useRef(null)
  const vocAudioRef = useRef(null)
  const playingRef = useRef(false)
  const rafRef = useRef(null)
  const lastSecRef = useRef(-1)
  const lastSyncCheckRef = useRef(0)

  // Waveform peaks & canvas
  const instPeaksRef = useRef([])
  const vocPeaksRef = useRef([])
  const canvasRef = useRef(null)
  const waveformBoxRef = useRef(null)
  const durationRef = useRef(0)

  // Ref mirror of mixer state so rAF loop always reads latest values with zero stale closures
  const mixerRef = useRef({ instVol: 100, vocVol: 100, instMuted: false, vocMuted: false, instSolo: false, vocSolo: false })

  const getEffectiveVolumes = useCallback((m = mixerRef.current) => {
    const anySolo = m.instSolo || m.vocSolo
    const iActive = anySolo ? m.instSolo : !m.instMuted
    const vActive = anySolo ? m.vocSolo : !m.vocMuted
    return {
      inst: iActive ? Math.max(0, Math.min(1, m.instVol / 100)) : 0,
      voc: vActive ? Math.max(0, Math.min(1, m.vocVol / 100)) : 0,
    }
  }, [])

  const ensureAudioGraph = useCallback(() => {
    if (instAudioRef.current) {
      instAudioRef.current.muted = false
      instAudioRef.current.volume = 1
      getGainForElement(instAudioRef.current)
    }
    if (vocAudioRef.current) {
      vocAudioRef.current.muted = false
      vocAudioRef.current.volume = 1
      getGainForElement(vocAudioRef.current)
    }
  }, [])

  const applyVolumesNow = useCallback((m = mixerRef.current) => {
    const { inst, voc } = getEffectiveVolumes(m)
    const iGraph = instAudioRef.current ? mediaGraphMap.get(instAudioRef.current) : null
    if (iGraph) {
      iGraph.gain.gain.setTargetAtTime(inst, iGraph.ctx.currentTime, 0.015)
    } else if (instAudioRef.current) {
      instAudioRef.current.volume = inst
    }
    const vGraph = vocAudioRef.current ? mediaGraphMap.get(vocAudioRef.current) : null
    if (vGraph) {
      vGraph.gain.gain.setTargetAtTime(voc, vGraph.ctx.currentTime, 0.015)
    } else if (vocAudioRef.current) {
      vocAudioRef.current.volume = voc
    }
  }, [getEffectiveVolumes])

  // Apply volume smoothly via GainNode (zero crackle/stutter while dragging slider)
  useEffect(() => {
    mixerRef.current = { instVol, vocVol, instMuted, vocMuted, instSolo, vocSolo }
    applyVolumesNow(mixerRef.current)
  }, [instVol, vocVol, instMuted, vocMuted, instSolo, vocSolo, applyVolumesNow])

  // Draw crisp 2-layer waveform on canvas (reads mixerRef so rAF never fights stale closures)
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

    const { inst: iGain, voc: vGain } = getEffectiveVolumes(mixerRef.current)
    const iPeaks = instPeaksRef.current
    const vPeaks = vocPeaksRef.current

    const barCount = Math.max(60, Math.floor(rect.width / 4))
    const step = w / barCount
    const barWidth = Math.max(1.5 * dpr, step * 0.56)
    const dur = durationRef.current || 1
    const progress = Math.max(0, Math.min(1, time / dur))
    const playX = progress * w

    const samplePeak = (arr, idx) => {
      if (!arr || arr.length === 0) return 0
      const start = Math.floor((idx / barCount) * arr.length)
      const end = Math.max(start + 1, Math.floor(((idx + 1) / barCount) * arr.length))
      let max = 0
      for (let i = start; i < end && i < arr.length; i++) {
        if (arr[i] > max) max = arr[i]
      }
      return max
    }

    const midY = h / 2
    const maxBarH = h * 0.88

    const drawBar = (x, barH, fill) => {
      const y = midY - barH / 2
      ctx.fillStyle = fill
      if (ctx.roundRect) {
        ctx.beginPath()
        ctx.roundRect(x, y, barWidth, barH, barWidth / 2)
        ctx.fill()
      } else {
        ctx.fillRect(x, y, barWidth, barH)
      }
    }

    const m = mixerRef.current
    const anySolo = m.instSolo || m.vocSolo
    const showInst = anySolo ? m.instSolo : true
    const showVoc = anySolo ? m.vocSolo : true

    // Layer 1 (Back / Shadow): Instrumental (Musik) — hidden only when Vokal is Soloed
    if (iPeaks && iPeaks.length > 0 && showInst) {
      const onlyInst = !showVoc
      const instPlayed = onlyInst ? '#10B981' : 'rgba(16, 185, 129, 0.45)'
      const instUnplayed = onlyInst ? '#CBD5E1' : 'rgba(148, 163, 184, 0.35)'

      for (let i = 0; i < barCount; i++) {
        const amp = samplePeak(iPeaks, i)
        const barH = Math.max(2 * dpr, Math.min(maxBarH, amp * maxBarH))
        const x = i * step + (step - barWidth) / 2
        drawBar(x, barH, x + barWidth / 2 <= playX ? instPlayed : instUnplayed)
      }
    }

    // Layer 2 (Front): Vocals (Vokal) — hidden only when Musik is Soloed
    if (vPeaks && vPeaks.length > 0 && showVoc) {
      const vocPlayed = '#7C3AED'
      const vocUnplayed = showInst ? 'rgba(124, 58, 237, 0.38)' : '#CBD5E1'

      for (let i = 0; i < barCount; i++) {
        const raw = samplePeak(vPeaks, i)
        const barH = Math.max(2 * dpr, Math.min(maxBarH, raw * maxBarH))
        const x = i * step + (step - barWidth) / 2
        drawBar(x, barH, x + barWidth / 2 <= playX ? vocPlayed : vocUnplayed)
      }
    }

    // Playhead line
    const playheadColor = (showInst && !showVoc) ? '#10B981' : '#7C3AED'
    ctx.fillStyle = playheadColor
    const lineW = Math.max(2 * dpr, 2)
    ctx.fillRect(Math.max(0, Math.min(w - lineW, playX - lineW / 2)), 2 * dpr, lineW, h - 4 * dpr)
  }, [getEffectiveVolumes])

  // Fetch local audio server port + FFmpeg-generated peaks (fast, zero RAM spike)
  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(null)

    async function init() {
      try {
        const p = await window.api.ai.getAudioServerPort()
        if (cancelled) return
        setPort(p)

        const [iPeaks, vPeaks] = await Promise.all([
          instPath ? window.api.ai.getAudioPeaks(instPath).catch(() => []) : Promise.resolve([]),
          vocPath ? window.api.ai.getAudioPeaks(vocPath).catch(() => []) : Promise.resolve([]),
        ])
        if (cancelled) return

        instPeaksRef.current = Array.isArray(iPeaks) ? iPeaks : []
        vocPeaksRef.current = Array.isArray(vPeaks) ? vPeaks : []
        setLoading(false)
      } catch (err) {
        if (!cancelled) {
          console.error('StemMixerPlayer init error:', err)
          setError(err.message || 'Failed to initialize player')
          setLoading(false)
        }
      }
    }

    init()
    return () => {
      cancelled = true
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      instAudioRef.current?.pause()
      vocAudioRef.current?.pause()
    }
  }, [instPath, vocPath])

  // Redraw waveform when peaks load or mixer state changes while paused
  useEffect(() => {
    if (!loading && !playingRef.current) {
      const master = instAudioRef.current || vocAudioRef.current
      drawWaveform(master?.currentTime || 0)
    }
  }, [loading, instVol, vocVol, instMuted, vocMuted, instSolo, vocSolo, drawWaveform])

  // Resize observer for responsive canvas
  useEffect(() => {
    if (!waveformBoxRef.current) return
    const ro = new ResizeObserver(() => {
      if (!loading) {
        const master = instAudioRef.current || vocAudioRef.current
        drawWaveform(master?.currentTime || 0)
      }
    })
    ro.observe(waveformBoxRef.current)
    return () => ro.disconnect()
  }, [loading, drawWaveform])

  const handleLoadedMetadata = () => {
    const d1 = instAudioRef.current?.duration || 0
    const d2 = vocAudioRef.current?.duration || 0
    const d = Math.max(isFinite(d1) ? d1 : 0, isFinite(d2) ? d2 : 0)
    if (d > 0) {
      durationRef.current = d
      setDuration(d)
    }
  }

  const stopLoop = useCallback(() => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current)
      rafRef.current = null
    }
    if (vocAudioRef.current) vocAudioRef.current.playbackRate = 1
  }, [])

  const startLoop = useCallback(() => {
    stopLoop()
    const tick = () => {
      const master = instAudioRef.current || vocAudioRef.current
      const follower = instAudioRef.current && vocAudioRef.current ? vocAudioRef.current : null
      if (!master || !playingRef.current) {
        rafRef.current = null
        return
      }

      // Gentle periodic drift check (every 400ms, 35ms deadzone) so slider drags never cause vocal stutter
      const nowPerf = performance.now()
      if (follower && !follower.paused && !master.paused && nowPerf - lastSyncCheckRef.current > 400) {
        lastSyncCheckRef.current = nowPerf
        const diff = master.currentTime - follower.currentTime
        if (Math.abs(diff) > 0.15) {
          follower.currentTime = master.currentTime
          follower.playbackRate = 1
        } else if (Math.abs(diff) > 0.035) {
          follower.playbackRate = diff > 0 ? 1.015 : 0.985
        } else if (follower.playbackRate !== 1) {
          follower.playbackRate = 1
        }
      }

      const t = master.currentTime || 0
      drawWaveform(t)
      const sec = Math.floor(t)
      if (sec !== lastSecRef.current) {
        lastSecRef.current = sec
        setCurrentTime(t)
      }
      rafRef.current = requestAnimationFrame(tick)
    }
    rafRef.current = requestAnimationFrame(tick)
  }, [stopLoop, drawWaveform])

  const togglePlay = async () => {
    if (loading || error) return
    const iEl = instAudioRef.current
    const vEl = vocAudioRef.current
    const master = iEl || vEl
    if (!master) return

    if (playingRef.current) {
      playingRef.current = false
      stopLoop()
      iEl?.pause()
      vEl?.pause()
      setIsPlaying(false)
      return
    }

    // Wire GainNodes & apply current volumes before starting both streams together
    ensureAudioGraph()
    applyVolumesNow(mixerRef.current)

    const startTime = master.currentTime || 0
    if (iEl && Math.abs(iEl.currentTime - startTime) > 0.01) iEl.currentTime = startTime
    if (vEl && Math.abs(vEl.currentTime - startTime) > 0.01) vEl.currentTime = startTime

    playingRef.current = true
    setIsPlaying(true)
    try {
      await Promise.all([
        iEl ? iEl.play() : Promise.resolve(),
        vEl ? vEl.play() : Promise.resolve(),
      ])
      startLoop()
    } catch (e) {
      console.error('Playback error:', e)
      playingRef.current = false
      setIsPlaying(false)
    }
  }

  const handleEnded = () => {
    playingRef.current = false
    stopLoop()
    if (instAudioRef.current) { instAudioRef.current.pause(); instAudioRef.current.currentTime = 0 }
    if (vocAudioRef.current) { vocAudioRef.current.pause(); vocAudioRef.current.currentTime = 0 }
    lastSecRef.current = 0
    setCurrentTime(0)
    setIsPlaying(false)
    drawWaveform(0)
  }

  const handleWaveformClick = (e) => {
    if (loading || !durationRef.current || !waveformBoxRef.current) return
    const rect = waveformBoxRef.current.getBoundingClientRect()
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
    const newTime = ratio * durationRef.current
    if (instAudioRef.current) instAudioRef.current.currentTime = newTime
    if (vocAudioRef.current) vocAudioRef.current.currentTime = newTime
    lastSecRef.current = Math.floor(newTime)
    setCurrentTime(newTime)
    drawWaveform(newTime)
  }

  // Preset buttons
  const anySolo = instSolo || vocSolo
  const activePreset =
    (instSolo && !vocSolo) || (!anySolo && !instMuted && vocMuted)
      ? 'karaoke'
      : (!instSolo && vocSolo) || (!anySolo && instMuted && !vocMuted)
      ? 'acapella'
      : null

  const applyPreset = (preset) => {
    if (activePreset === preset) {
      // Clicking active preset again returns to normal mix
      setInstSolo(false)
      setVocSolo(false)
      setInstMuted(false)
      setVocMuted(false)
      return
    }
    if (preset === 'karaoke') {
      setInstSolo(true)
      setVocSolo(false)
      setInstMuted(false)
      setVocMuted(false)
    } else if (preset === 'acapella') {
      setInstSolo(false)
      setVocSolo(true)
      setInstMuted(false)
      setVocMuted(false)
    }
  }

  const handleSaveAll = async () => {
    if (savingAll || savedAll) return
    setSavingAll(true)
    try {
      if (onSaveInst) await onSaveInst()
      if (onSaveVoc) await onSaveVoc()
      setSavedAll(true)
      setTimeout(() => setSavedAll(false), 2000)
    } finally {
      setSavingAll(false)
    }
  }

  const handleSave = async (which) => {
    if (which === 'inst') {
      if (savingInst || savedInst || !onSaveInst) return
      setSavingInst(true)
      try {
        await onSaveInst()
        setSavedInst(true)
        setTimeout(() => setSavedInst(false), 2000)
      } finally { setSavingInst(false) }
    } else {
      if (savingVoc || savedVoc || !onSaveVoc) return
      setSavingVoc(true)
      try {
        await onSaveVoc()
        setSavedVoc(true)
        setTimeout(() => setSavedVoc(false), 2000)
      } finally { setSavingVoc(false) }
    }
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 text-red-700 rounded-xl p-3 text-[13px]">
        Failed to load audio preview: {error}
      </div>
    )
  }

  const makeUrl = (fp) => port && fp ? `http://127.0.0.1:${port}/${encodeURIComponent(fp.replace(/\\/g, '/'))}` : ''
  const instUrl = makeUrl(instPath)
  const vocUrl = makeUrl(vocPath)
  const { inst: effInst, voc: effVoc } = getEffectiveVolumes({ instVol, vocVol, instMuted, vocMuted, instSolo, vocSolo })
  const labels = getStemLabels(instPath, vocPath, t)

  return (
    <div className="flex flex-col gap-3">
      {/* Hidden synchronized streaming audio elements */}
      {instUrl && (
        <audio
          ref={instAudioRef}
          src={instUrl}
          crossOrigin="anonymous"
          preload="auto"
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={handleEnded}
        />
      )}
      {vocUrl && (
        <audio
          ref={vocAudioRef}
          src={vocUrl}
          crossOrigin="anonymous"
          preload="auto"
          onLoadedMetadata={handleLoadedMetadata}
          onEnded={!instUrl ? handleEnded : undefined}
        />
      )}

      {/* Preset Mode Bar */}
      <div className="flex items-center gap-2 flex-wrap">
        {[
          { id: 'karaoke', label: labels.preset1 },
          { id: 'acapella', label: labels.preset2 },
        ].map(p => (
          <button
            key={p.id}
            onClick={() => applyPreset(p.id)}
            className={`px-3.5 py-1.5 rounded-lg text-[12.5px] font-semibold transition-all outline-none focus:outline-none cursor-pointer ${
              activePreset === p.id
                ? 'bg-[#7C3AED] text-white shadow-sm shadow-[#7C3AED]/25'
                : 'bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[#4B5563] border border-[#E5E7EB]'
            }`}
          >
            {p.label}
          </button>
        ))}
      </div>

      {/* Unified Waveform Card */}
      <div className="bg-[#F9FAFB] border border-[#E5E7EB] rounded-xl p-3.5">
        <div
          ref={waveformBoxRef}
          onClick={handleWaveformClick}
          className="relative w-full h-[64px] cursor-pointer select-none"
        >
          {loading ? (
            <div className="absolute inset-0 flex items-center justify-center gap-2 text-[#6B7280] text-[12.5px]">
              <Loader2 size={16} className="animate-spin text-[#7C3AED]" />
              <span>Loading waveform…</span>
            </div>
          ) : (
            <canvas ref={canvasRef} className="w-full h-full block" />
          )}
        </div>

        {/* Transport Bar */}
        <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-[#E5E7EB]/80">
          <div className="flex items-center gap-3">
            <button
              onClick={togglePlay}
              disabled={loading || !port}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className={`w-9 h-9 rounded-full flex items-center justify-center border transition-all active:scale-95 disabled:opacity-50 outline-none focus:outline-none cursor-pointer ${
                isPlaying
                  ? 'bg-[#F5F3FF] border-[#C4B5FD] text-[#7C3AED]'
                  : 'bg-white hover:bg-[#F5F3FF] border-[#E5E7EB] hover:border-[#DDD6FE] text-[#7C3AED] shadow-sm'
              }`}
            >
              {loading ? <Loader2 size={15} className="animate-spin" /> :
               isPlaying ? <Pause size={15} className="fill-current" /> :
               <Play size={15} className="fill-current ml-0.5" />}
            </button>
            <div className="text-[12.5px] font-mono">
              <span className="font-semibold text-[#1F1547]">{fmtTime(currentTime)}</span>
              <span className="text-[#9CA3AF]"> / {fmtTime(duration)}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-[11.5px] font-medium">
            <span className={`flex items-center gap-1.5 ${effInst > 0 ? 'text-[#1F1547]' : 'text-[#9CA3AF]'}`}>
              <span className="w-2 h-2 rounded-sm" style={{ background: effInst > 0 ? '#10B981' : '#D1D5DB' }} />
              {labels.legend1}
            </span>
            <span className={`flex items-center gap-1.5 ${effVoc > 0 ? 'text-[#1F1547]' : 'text-[#9CA3AF]'}`}>
              <span className="w-2 h-2 rounded-sm" style={{ background: effVoc > 0 ? '#7C3AED' : '#D1D5DB' }} />
              {labels.legend2}
            </span>
          </div>
        </div>
      </div>

      {/* Stem Mixer Channels */}
      <div className="flex flex-col gap-2">
        {instPath && (
          <div className="flex items-center gap-3 bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2.5">
            <div className="min-w-[140px]">
              <div className="text-[13px] font-semibold text-[#1F1547]">{labels.title1}</div>
              <div className="text-[11px] text-[#6B7280]">{labels.sub1}</div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => { setInstSolo(false); setInstMuted(m => !m) }}
                title="Mute Musik"
                className={`w-7 h-7 rounded-md text-[11px] font-bold transition-colors outline-none focus:outline-none cursor-pointer ${
                  instMuted && !anySolo
                    ? 'bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA]'
                    : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] border border-transparent'
                }`}
              >
                M
              </button>
              <button
                onClick={() => { setInstMuted(false); setInstSolo(s => !s) }}
                title="Solo Musik"
                className={`w-7 h-7 rounded-md text-[11px] font-bold transition-colors outline-none focus:outline-none cursor-pointer ${
                  instSolo
                    ? 'bg-[#10B981] text-white border border-[#10B981]'
                    : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] border border-transparent'
                }`}
              >
                S
              </button>
            </div>

            <input
              type="range"
              min="0"
              max="100"
              value={instVol}
              onChange={e => setInstVol(Number(e.target.value))}
              aria-label="Volume Musik"
              style={{
                background: `linear-gradient(to right, #10B981 0%, #10B981 ${instVol}%, #E5E7EB ${instVol}%, #E5E7EB 100%)`
              }}
              className="flex-1 h-1.5 rounded-full appearance-none accent-[#10B981] cursor-pointer"
            />

            <span className="w-9 text-right text-[11.5px] font-mono text-[#6B7280]">{instVol}%</span>

            <button
              onClick={() => handleSave('inst')}
              disabled={savingInst || savedInst}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border transition-colors outline-none focus:outline-none cursor-pointer ${
                savedInst
                  ? 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]'
                  : 'bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[#374151] border-[#E5E7EB]'
              }`}
            >
              {savingInst ? <Loader2 size={12} className="animate-spin" /> :
               savedInst ? <CheckCircle2 size={12} /> :
               <Download size={12} />}
              {fmt}
            </button>
          </div>
        )}

        {vocPath && (
          <div className="flex items-center gap-3 bg-white border border-[#E5E7EB] rounded-xl px-3.5 py-2.5">
            <div className="min-w-[140px]">
              <div className="text-[13px] font-semibold text-[#1F1547]">{labels.title2}</div>
              <div className="text-[11px] text-[#6B7280]">{labels.sub2}</div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => { setVocSolo(false); setVocMuted(m => !m) }}
                title="Mute Vokal"
                className={`w-7 h-7 rounded-md text-[11px] font-bold transition-colors outline-none focus:outline-none cursor-pointer ${
                  vocMuted && !anySolo
                    ? 'bg-[#FEE2E2] text-[#DC2626] border border-[#FECACA]'
                    : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] border border-transparent'
                }`}
              >
                M
              </button>
              <button
                onClick={() => { setVocMuted(false); setVocSolo(s => !s) }}
                title="Solo Vokal"
                className={`w-7 h-7 rounded-md text-[11px] font-bold transition-colors outline-none focus:outline-none cursor-pointer ${
                  vocSolo
                    ? 'bg-[#7C3AED] text-white border border-[#7C3AED]'
                    : 'bg-[#F3F4F6] text-[#4B5563] hover:bg-[#E5E7EB] border border-transparent'
                }`}
              >
                S
              </button>
            </div>

            <input
              type="range"
              min="0"
              max="100"
              value={vocVol}
              onChange={e => setVocVol(Number(e.target.value))}
              aria-label="Volume Vokal"
              style={{
                background: `linear-gradient(to right, #7C3AED 0%, #7C3AED ${vocVol}%, #E5E7EB ${vocVol}%, #E5E7EB 100%)`
              }}
              className="flex-1 h-1.5 rounded-full appearance-none accent-[#7C3AED] cursor-pointer"
            />

            <span className="w-9 text-right text-[11.5px] font-mono text-[#6B7280]">{vocVol}%</span>

            <button
              onClick={() => handleSave('voc')}
              disabled={savingVoc || savedVoc}
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11.5px] font-semibold border transition-colors outline-none focus:outline-none cursor-pointer ${
                savedVoc
                  ? 'bg-[#ECFDF5] text-[#059669] border-[#A7F3D0]'
                  : 'bg-[#F9FAFB] hover:bg-[#F3F4F6] text-[#374151] border-[#E5E7EB]'
              }`}
            >
              {savingVoc ? <Loader2 size={12} className="animate-spin" /> :
               savedVoc ? <CheckCircle2 size={12} /> :
               <Download size={12} />}
              {fmt}
            </button>
          </div>
        )}
      </div>

      {/* Bottom Primary Actions */}
      <div className="flex items-center justify-end gap-2.5 pt-1">
        {onNewSong && (
          <button
            onClick={onNewSong}
            className="flex items-center justify-center gap-1.5 py-2 px-4 rounded-xl text-[13px] font-semibold bg-[#F3F4F6] hover:bg-[#E5E7EB] text-[#374151] transition-colors outline-none focus:outline-none cursor-pointer shrink-0"
          >
            <RotateCcw size={14} />
            {t('ai_new_song')}
          </button>
        )}

        {(instPath || vocPath) && (
          <button
            onClick={handleSaveAll}
            disabled={savingAll || savedAll}
            className={`flex items-center justify-center gap-2 py-2 px-5 rounded-xl text-[13px] font-semibold transition-all outline-none focus:outline-none cursor-pointer shrink-0 ${
              savedAll
                ? 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                : 'text-white bg-gradient-to-r from-[#8B5CF6] to-[#7C3AED] hover:from-[#7C3AED] hover:to-[#6D28D9] shadow-md shadow-[#7C3AED]/20 active:scale-[0.98]'
            }`}
          >
            {savingAll ? <Loader2 size={15} className="animate-spin" /> :
             savedAll ? <CheckCircle2 size={15} /> :
             <Download size={15} />}
            {savedAll ? t('ai_saved_all') : `${t('ai_download_all')} (${fmt})`}
          </button>
        )}
      </div>
    </div>
  )
}
