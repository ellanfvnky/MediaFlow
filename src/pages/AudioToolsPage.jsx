/**
 * AudioToolsPage – Local file audio converter
 * Convert MP3/MP4/WAV/etc ke berbagai format menggunakan ffmpeg bundled
 */
import { useState, useEffect, useRef, useCallback } from 'react'
import MetadataTab from './MetadataTab'
import TrimmerTab from './TrimmerTab'
import AISeparatorPage from './AISeparatorPage'
import { useI18n } from '../i18n/I18nContext'

// ── Format & Quality Config ──────────────────────────────────────────────────
const FORMATS = {
  WAV:  {
    label: 'WAV', ext: 'wav', desc: 'Lossless, large size',
    qualities: [
      { label: '16-bit PCM', value: '16bit', desc: 'Standard · CD quality' },
      { label: '24-bit PCM', value: '24bit', desc: 'High quality · Studio' },
      { label: '32-bit Float', value: '32bit', desc: 'Professional · DAW' },
    ],
    defaultQ: '16bit',
  },
  FLAC: {
    label: 'FLAC', ext: 'flac', desc: 'Lossless terkompresi',
    qualities: [
      { label: 'Fast',    value: '0', desc: 'Proses cepat, file lebih besar' },
      { label: 'Balanced', value: '5', desc: 'Balanced between size & speed' },
      { label: 'Maximum', value: '8', desc: 'File terkecil, proses lambat' },
    ],
    defaultQ: '5',
  },
  MP3:  {
    label: 'MP3', ext: 'mp3', desc: 'Kompatibel universal',
    qualities: [
      { label: '128 kbps', value: '128k', desc: 'Small size' },
      { label: '192 kbps', value: '192k', desc: 'Kualitas baik' },
      { label: '256 kbps', value: '256k', desc: 'Kualitas tinggi' },
      { label: '320 kbps', value: '320k', desc: 'Kualitas maksimum' },
    ],
    defaultQ: '320k',
  },
  AAC:  {
    label: 'AAC', ext: 'm4a', desc: 'Efisien, iOS/Apple friendly',
    qualities: [
      { label: '128 kbps', value: '128k', desc: 'Small size' },
      { label: '192 kbps', value: '192k', desc: 'Kualitas baik' },
      { label: '256 kbps', value: '256k', desc: 'Kualitas tinggi' },
      { label: '320 kbps', value: '320k', desc: 'Kualitas maksimum' },
    ],
    defaultQ: '192k',
  },
  OGG:  {
    label: 'OGG', ext: 'ogg', desc: 'Open source, web-friendly',
    qualities: [
      { label: '128 kbps', value: '128k', desc: 'Small size' },
      { label: '192 kbps', value: '192k', desc: 'Kualitas baik' },
      { label: '256 kbps', value: '256k', desc: 'Kualitas tinggi' },
      { label: '320 kbps', value: '320k', desc: 'Kualitas maksimum' },
    ],
    defaultQ: '192k',
  },
  OPUS: {
    label: 'OPUS', ext: 'opus', desc: 'Modern, efficient at low bitrates',
    qualities: [
      { label: '64 kbps',  value: '64k',  desc: 'Sangat efisien' },
      { label: '96 kbps',  value: '96k',  desc: 'Kualitas baik' },
      { label: '128 kbps', value: '128k', desc: 'Kualitas tinggi' },
      { label: '192 kbps', value: '192k', desc: 'Kualitas maksimum' },
    ],
    defaultQ: '128k',
  },
}

const ACCEPT_EXT = ['mp3','wav','flac','m4a','aac','ogg','opus','mp4','mkv','avi','mov','webm']

function formatBytes(bytes) {
  if (!bytes) return ''
  const mb = bytes / (1024 * 1024)
  return mb >= 1 ? `${mb.toFixed(1)} MB` : `${(bytes / 1024).toFixed(0)} KB`
}

// ── Drag & Drop zone ─────────────────────────────────────────────────────────
function DropZone({ file, onFile }) {
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef(null)

  const handleDrop = (e) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files?.[0]
    if (f) onFile(f.path, f.name, f.size)
  }

  const handleBrowse = async () => {
    const p = await window.api.chooseInputFile()
    if (p) {
      const name = p.split(/[\\/]/).pop()
      onFile(p, name, null)
    }
  }

  return (
    <div
      onDragOver={e => { e.preventDefault(); setDragging(true) }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      style={{
        border: `2px dashed ${dragging ? '#7C3AED' : file ? '#A78BFA' : 'var(--rgba-167-139-250-0_4)'}`,
        borderRadius: 14,
        background: dragging
          ? 'var(--rgba-124-58-237-0_06)'
          : file
          ? 'var(--rgba-167-139-250-0_06)'
          : 'var(--rgba-255-255-255-0_6)',
        padding: '22px 20px',
        display: 'flex', alignItems: 'center', gap: 14,
        cursor: 'pointer',
        transition: 'all 0.18s',
      }}
      onClick={() => !file && handleBrowse()}
    >
      {file ? (
        <>
          {/* File icon */}
          <div style={{
            width: 44, height: 44, borderRadius: 12, flexShrink: 0,
            background: 'var(--rgba-124-58-237-0_1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2">
              <path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>
            </svg>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-1f1547)',
                        overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {file.name}
            </p>
            <p style={{ fontSize: 11, color: 'var(--text-9ca3af)', marginTop: 2 }}>
              {file.ext?.toUpperCase()} {file.size ? `· ${formatBytes(file.size)}` : ''}
            </p>
          </div>
          {/* Change button */}
          <button
            onClick={e => { e.stopPropagation(); handleBrowse() }}
            className="no-drag"
            style={{
              fontSize: 11, color: '#7C3AED', fontWeight: 600,
              background: 'var(--rgba-124-58-237-0_08)', border: 'none',
              borderRadius: 8, padding: '5px 10px', cursor: 'pointer', flexShrink: 0,
            }}
          >
            Change
          </button>
        </>
      ) : (
        <>
          <div style={{
            width: 44, height: 44, borderRadius: 12, flexShrink: 0,
            background: 'var(--rgba-167-139-250-0_1)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#A78BFA" strokeWidth="2">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
              <polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>
            </svg>
          </div>
          <div>
            <p style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-6b7280)' }}>
              Drop file here
            </p>
            <p style={{ fontSize: 11, color: 'var(--text-9ca3af)', marginTop: 2 }}>
              or <span style={{ color: '#7C3AED', fontWeight: 600 }}>Browse</span>
              {' '}· MP3, MP4, WAV, FLAC, M4A, OGG, etc
            </p>
          </div>
        </>
      )}
    </div>
  )
}

// ── Main Page ────────────────────────────────────────────────────────────────
export default function AudioToolsPage() {
  const { t } = useI18n()
  const [activeTab, setActiveTab] = useState('converter')
  const [file,      setFile]      = useState(null)       // { path, name, ext, size }
  const [format,    setFormat]    = useState('WAV')
  const [quality,   setQuality]   = useState(FORMATS.WAV.defaultQ)
  const [outputDir, setOutputDir] = useState('')
  const [converting, setConverting] = useState(false)
  const [pct,       setPct]       = useState(0)
  const [statusMsg, setStatusMsg] = useState('')
  const [done,      setDone]      = useState(false)
  const [error,     setError]     = useState('')
  const unsubRef                  = useRef(null)

  // Load saved custom folder or default output dir
  useEffect(() => {
    const saved = window.localStorage.getItem('mf_dir_converter')
    if (saved) {
      setOutputDir(saved)
      return
    }
    window.api.getDownloadsDir().then(d => {
      if (d) {
        const slash = d.includes('\\') ? '\\' : '/'
        setOutputDir(`${d}${slash}Audio Converter`)
      }
    })
  }, [])

  // Cleanup progress listener on unmount
  useEffect(() => () => { unsubRef.current?.() }, [])

  const handleFile = (path, name, size) => {
    const ext = name.split('.').pop()?.toLowerCase() || ''
    setFile({ path, name, ext, size })
    setDone(false)
    setError('')
    setPct(0)
    setStatusMsg('')
  }

  // Reset quality ke default kalau format berubah
  const handleFormatChange = (fmt) => {
    setFormat(fmt)
    setQuality(FORMATS[fmt].defaultQ)
    setDone(false)
    setError('')
  }

  const handleChooseDir = async () => {
    const d = await window.api.chooseFolder()
    if (d) {
      setOutputDir(d)
      window.localStorage.setItem('mf_dir_converter', d)
    }
  }

  const handleConvert = async () => {
    if (!file || converting) return
    setConverting(true)
    setDone(false)
    setError('')
    setPct(0)
    setStatusMsg('Memulai konversi…')

    // Subscribe progress
    unsubRef.current?.()
    unsubRef.current = window.api.onConvertProgress(({ pct, status }) => {
      setPct(pct)
      setStatusMsg(status)
      if (pct === 100) setDone(true)
    })

    const result = await window.api.convertFile({
      inputPath: file.path,
      outputDir,
      format,
      quality,
    })

    unsubRef.current?.()
    setConverting(false)

    if (result?.error) {
      setError(result.error)
      setStatusMsg('')
      setPct(0)
    } else {
      setDone(true)
      setPct(100)
    }
  }

  const handleReset = () => {
    setFile(null)
    setDone(false)
    setError('')
    setPct(0)
    setStatusMsg('')
    setFormat('WAV')
    setQuality(FORMATS.WAV.defaultQ)
  }

  const currentFormat = FORMATS[format]
  const canConvert    = !!file && !!outputDir && !converting

  return (
    <div className="page-transition" style={{ height: '100%', overflowY: 'auto', padding: '56px 22px 20px' }}>
      {/* Header and Tabs */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ fontSize: 24, fontWeight: 700, color: 'var(--text-1f1547)', margin: '0 0 4px', letterSpacing: '-0.02em' }}>
          {t('tools_title')}
        </h1>
        <p style={{ fontSize: 14, color: 'var(--text-9ca3af)', margin: '0 0 24px', lineHeight: 1.5 }}>
          {t('tools_subtitle')}
        </p>

        <div style={{ display: 'flex', gap: 4, background: 'var(--bg-f3f4f6)', padding: 4, borderRadius: 12, width: 'fit-content' }}>
          {[
            ['converter', t('tools_tab_converter')],
            ['separator', t('tools_tab_separator')],
            ['metadata', t('tools_tab_metadata')],
            ['trimmer', t('tools_tab_trimmer')]
          ].map(([tab, label]) => (
            <button key={tab} onClick={() => setActiveTab(tab)} className="no-drag" style={{
              padding: '8px 16px', borderRadius: 8, fontSize: 13, fontWeight: 600, border: 'none', cursor: 'pointer',
              background: activeTab === tab ? 'var(--bg-white)' : 'transparent',
              color: activeTab === tab ? '#7C3AED' : 'var(--text-6b7280)',
              boxShadow: activeTab === tab ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              transition: 'all 0.2s'
            }}>{label}</button>
          ))}
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, paddingBottom: 60 }}>
        <div style={{ display: activeTab === 'metadata' ? 'block' : 'none' }}>
          <MetadataTab />
        </div>
        <div style={{ display: activeTab === 'trimmer' ? 'block' : 'none' }}>
          <TrimmerTab />
        </div>
        <div style={{ display: activeTab === 'separator' ? 'block' : 'none' }}>
          <AISeparatorPage isTab={true} />
        </div>
        <div style={{ display: activeTab === 'converter' ? 'flex' : 'none', flexDirection: 'column', gap: 16 }}>
            <div style={{ background: 'var(--rgba-255-255-255-0_86)', border: '1px solid rgba(229,221,255,0.55)', borderRadius: 16, boxShadow: '0 1px 0 rgba(255,255,255,1) inset, 0 2px 10px rgba(124,58,237,0.05)', padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }}>
        {/* Input File */}
        <div>
          <p style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-6b7280)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {t('tools_input_file')}
          </p>
          <DropZone file={file} onFile={handleFile} />
        </div>

        {/* Output Format */}
        <div>
          <p style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-6b7280)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {t('tools_output_format')}
          </p>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', background: 'var(--bg-f3f4f6)', padding: 4, borderRadius: 12, width: 'fit-content' }}>
            {Object.entries(FORMATS).map(([key, cfg]) => (
              <button
                key={key}
                onClick={() => handleFormatChange(key)}
                className="no-drag"
                style={{
                  padding: '6px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                  cursor: 'pointer', transition: 'all 0.2s', border: 'none',
                  background: format === key ? 'var(--bg-white)' : 'transparent',
                  color: format === key ? '#7C3AED' : 'var(--text-6b7280)',
                  boxShadow: format === key ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                }}
              >
                {cfg.label}
              </button>
            ))}
          </div>
          <p style={{ fontSize: 11, color: 'var(--text-9ca3af)', marginTop: 7 }}>{currentFormat.desc}</p>
        </div>

        {/* Quality */}
        <div>
          <p style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-6b7280)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {t('tools_quality')}
          </p>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', background: 'var(--bg-f3f4f6)', padding: 4, borderRadius: 12, width: 'fit-content' }}>
            {currentFormat.qualities.map(q => (
              <button
                key={q.value}
                onClick={() => setQuality(q.value)}
                className="no-drag"
                title={q.desc}
                style={{
                  padding: '6px 14px', borderRadius: 8, fontSize: 12, fontWeight: 600,
                  cursor: 'pointer', transition: 'all 0.2s', border: 'none',
                  background: quality === q.value ? 'var(--bg-white)' : 'transparent',
                  color: quality === q.value ? '#7C3AED' : 'var(--text-6b7280)',
                  boxShadow: quality === q.value ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
                }}
              >
                {q.label}
              </button>
            ))}
          </div>
          {currentFormat.qualities.find(q => q.value === quality) && (
            <p style={{ fontSize: 11, color: 'var(--text-9ca3af)', marginTop: 6 }}>
              {currentFormat.qualities.find(q => q.value === quality).desc}
            </p>
          )}
        </div>

        {/* Save to */}
        <div>
          <p style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--text-6b7280)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {t('tools_save_to')}
          </p>
          <div style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '10px 14px', borderRadius: 12,
            background: 'var(--rgba-249-247-255-0_8)',
            border: '1px solid rgba(167,139,250,0.2)',
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2" style={{ flexShrink: 0 }}>
                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/>
              </svg>
              <span title={outputDir} style={{ fontSize: 12, color: 'var(--text-374151)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {outputDir || 'Default folder'}
              </span>
            </div>
            <button
              onClick={handleChooseDir}
              className="no-drag"
              style={{
                fontSize: 11.5, color: '#7C3AED', fontWeight: 600,
                background: 'none', border: 'none', cursor: 'pointer', flexShrink: 0,
              }}
            >
              Change
            </button>
          </div>
        </div>

        {/* Progress */}
        {(converting || done || error) && (
          <div style={{
            padding: '14px 16px', borderRadius: 12,
            background: error
              ? 'var(--rgba-239-68-68-0_05)'
              : done
              ? 'var(--rgba-16-185-129-0_06)'
              : 'var(--rgba-124-58-237-0_05)',
            border: `1px solid ${error ? 'var(--rgba-239-68-68-0_2)' : done ? 'var(--rgba-16-185-129-0_2)' : 'var(--rgba-167-139-250-0_2)'}`,
          }}>
            {error ? (
              <p style={{ fontSize: 12, color: '#EF4444', fontWeight: 500 }}>⚠ {error}</p>
            ) : (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                  <span style={{ fontSize: 12, color: done ? '#10B981' : '#7C3AED', fontWeight: 600 }}>
                    {statusMsg}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--text-9ca3af)', fontWeight: 600 }}>{pct}%</span>
                </div>
                <div style={{ height: 5, borderRadius: 9999, background: 'var(--rgba-167-139-250-0_15)', overflow: 'hidden' }}>
                  <div style={{
                    height: '100%', borderRadius: 9999,
                    background: done
                      ? 'linear-gradient(90deg, #10B981, #34D399)'
                      : 'linear-gradient(90deg, #a855f7, #7c3aed)',
                    width: `${pct}%`,
                    transition: 'width 0.3s ease',
                  }} />
                </div>
              </>
            )}
          </div>
        )}

        {/* Buttons */}
        <div style={{ display: 'flex', gap: 10 }}>
          {done ? (
            <button
              onClick={handleReset}
              className="no-drag"
              style={{
                flex: 1, padding: '13px 0', borderRadius: 100,
                background: 'linear-gradient(135deg, #10B981, #059669)',
                border: 'none', color: 'var(--bg-white)', fontSize: 14,
                fontWeight: 700, cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--bg-white)" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              Done! Convert again?
            </button>
          ) : (
            <button
              onClick={handleConvert}
              disabled={!canConvert}
              className="no-drag"
              style={{
                flex: 1, padding: '13px 0', borderRadius: 100,
                background: canConvert
                  ? 'linear-gradient(135deg, #a855f7, #7c3aed)'
                  : 'var(--rgba-167-139-250-0_3)',
                border: 'none', color: 'var(--bg-white)', fontSize: 14,
                fontWeight: 700, cursor: canConvert ? 'pointer' : 'not-allowed',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                transition: 'all 0.18s',
              }}
            >
              {converting ? (
                <>
                  <svg className="animate-spin" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--bg-white)" strokeWidth="2.5">
                    <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                  </svg>
                  Converting…
                </>
              ) : (
                <>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--bg-white)" strokeWidth="2.5">
                    <polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/>
                    <polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>
                  </svg>
                  Convert File
                </>
              )}
            </button>
          )}
        </div>

      </div>

      {!file && (
        <p style={{ textAlign: 'center', fontSize: 11, color: '#D1C4F7' }}>
          Supported: MP3, MP4, WAV, FLAC, M4A, AAC, OGG, OPUS, MKV, AVI, MOV, WEBM
        </p>
      )}
        </div>
      </div>
    </div>
  )
}