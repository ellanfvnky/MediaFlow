/**
 * BugReportModal – Form laporan bug, dikirim via Telegram Bot (lewat IPC)
 */
import { useState, useEffect, useRef } from 'react'
import { version } from '../../package.json'

// Admin (window.devAPI tersedia) → cooldown tidak berlaku
const isAdmin = !!window.devAPI

function formatRemaining(ms) {
  const h = Math.floor(ms / (1000 * 60 * 60))
  const m = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60))
  if (h > 0) return `${h} hour ${m} minute`
  return `${m} minute`
}

function isValidEmail(val) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)
}

const CATEGORIES = [
  {
    value: 'Crash', label: 'Crash', color: '#dc2626',
    icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>
  },
  {
    value: 'UI Bug', label: 'UI Bug', color: '#7c3aed',
    icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/><path d="M9 21V9"/></svg>
  },
  {
    value: 'Performance', label: 'Performance', color: '#f59e0b',
    icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>
  },
  {
    value: 'Download Error', label: 'Download Error', color: '#2563eb',
    icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
  },
  {
    value: 'Other', label: 'Other', color: 'var(--text-6b7280)',
    icon: <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.07 4.93l-1.41 1.41M6.34 17.66l-1.41 1.41M2 12h2M20 12h2M6.34 6.34L4.93 4.93M17.66 17.66l1.41 1.41M12 2v2M12 20v2"/></svg>
  },
]

const inputClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-4 py-2.5 ' +
  'text-sm text-gray-700 outline-none focus:border-purple-400 ' +
  'focus:ring-2 focus:ring-purple-100 transition placeholder-gray-300'

const selectClass =
  'w-full rounded-xl border border-gray-200 bg-gray-50 px-3 py-2.5 ' +
  'text-sm text-gray-700 outline-none focus:border-purple-400 ' +
  'focus:ring-2 focus:ring-purple-100 transition'

const labelClass = 'text-[10px] font-semibold text-gray-500 uppercase tracking-widest'

export default function BugReportModal({ onClose }) {
  const [title,      setTitle]      = useState('')
  const [desc,       setDesc]       = useState('')
  const [category,   setCategory]   = useState('')
  const [severity,   setSeverity]   = useState('')
  const [steps,      setSteps]      = useState('')
  const [logError,   setLogError]   = useState('')
  const [name,       setName]       = useState('')
  const [email,      setEmail]      = useState('')
  const [screenshot, setScreenshot] = useState(null) // { file, dataUrl }
  const [status,     setStatus]     = useState('idle') // idle | sending | success | error
  const [cooldown,   setCooldown]   = useState({ onCooldown: false, remainingMs: 0 })
  const [screenshotError, setScreenshotError] = useState(false)
  const [emailError, setEmailError] = useState(false)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [severityOpen, setSeverityOpen] = useState(false)

  const fileInputRef  = useRef(null)
  const categoryRef   = useRef(null)
  const severityRef   = useRef(null)

  const [sysInfo, setSysInfo] = useState({ os: 'Detecting...', cpuModel: '', cpuCount: 0, ramGB: 0 })

  // Ambil info sistem akurat dari main process
  useEffect(() => {
    window.api.getSystemInfo().then(info => setSysInfo(info)).catch(() => {})
  }, [])

  // Cek cooldown dari main process saat modal dibuka (skip kalau admin)
  useEffect(() => {
    if (isAdmin) return
    window.api.checkBugCooldown().then(info => setCooldown(info)).catch(() => {})
  }, [])

  // Update sisa cooldown setiap minute
  useEffect(() => {
    if (!cooldown.onCooldown) return
    const interval = setInterval(async () => {
      const info = await window.api.checkBugCooldown().catch(() => ({ onCooldown: false, remainingMs: 0 }))
      setCooldown(info)
      if (!info.onCooldown) clearInterval(interval)
    }, 60000)
    return () => clearInterval(interval)
  }, [cooldown.onCooldown])

  useEffect(() => {
    if (!severityOpen) return
    const handleClick = (e) => {
      if (severityRef.current && !severityRef.current.contains(e.target))
        setSeverityOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [severityOpen])

  // Tutup dropdown kategori saat klik di luar
  useEffect(() => {
    if (!categoryOpen) return
    const handleClick = (e) => {
      if (categoryRef.current && !categoryRef.current.contains(e.target))
        setCategoryOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [categoryOpen])

  const handleScreenshot = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = (ev) => setScreenshot({ file, dataUrl: ev.target.result })
    reader.readAsDataURL(file)
  }

  const handleSend = async () => {
    if (!title.trim() || !desc.trim()) return

    // Cek cooldown dari main process (admin selalu lolos)
    if (!isAdmin) {
      const info = await window.api.checkBugCooldown().catch(() => ({ onCooldown: false, remainingMs: 0 }))
      if (info.onCooldown) { setCooldown(info); return }
    }

    setStatus('sending')

    const categoryLabel = category  || 'Not specified'
    const severityLabel = severity  || 'Not specified'
    const stepsLabel    = steps.trim()    || 'Not specified'
    const logLabel      = logError.trim() || 'None'

    const issueTitle = `[Bug] ${title.trim()}`
    const issueBody = [
      '### Description',
      desc.trim(),
      '',
      '### Steps to Reproduce',
      stepsLabel,
      '',
      '### Error Log',
      '```',
      logLabel,
      '```',
      '',
      '### Environment',
      `- **MediaFlow Version:** v${version}`,
      `- **Category:** ${categoryLabel}`,
      `- **Severity:** ${severityLabel}`,
      `- **OS:** ${sysInfo.os}`,
      `- **CPU:** ${sysInfo.cpuModel || 'Unknown'} (${sysInfo.cpuCount} cores)`,
      `- **RAM:** ${sysInfo.ramGB} GB`,
    ].join('\n')

    const githubUrl =
      `https://github.com/ellanfvnky/MediaFlow/issues/new?labels=bug` +
      `&title=${encodeURIComponent(issueTitle)}` +
      `&body=${encodeURIComponent(issueBody)}`

    try {
      await window.api.openExternal(githubUrl)
      setStatus('success')
      setTimeout(onClose, 1400)
    } catch {
      setStatus('error')
    }
  }

  const emailOk = !email.trim() || isValidEmail(email.trim())
  const isValid = title.trim() && desc.trim() && emailOk

  return (
    <div
      className="fixed inset-0 z-[999] flex items-center justify-center"
      style={{ background: 'var(--rgba-0-0-0-0_35)', backdropFilter: 'blur(4px)' }}
    >
      <div
        className="relative w-[460px] max-h-[88vh] rounded-2xl shadow-2xl flex flex-col"
        style={{ background: 'var(--rgba-255-255-255-0_97)' }}
      >
        {/* ── Header (fixed) ── */}
        <div className="flex items-center justify-between px-6 pt-5 pb-4 flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-orange-100 flex items-center justify-center">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                <line x1="12" y1="9" x2="12" y2="13"/>
                <line x1="12" y1="17" x2="12.01" y2="17"/>
              </svg>
            </div>
            <div>
              <p className="font-bold text-gray-800 text-sm leading-tight">Report a Bug</p>
              <p className="text-[10px] text-gray-400 leading-tight">MediaFlow v{version}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-7 h-7 rounded-full flex items-center justify-center text-gray-400
                       hover:bg-gray-100 hover:text-gray-600 transition"
          >
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
              <line x1="18" y1="6" x2="6" y2="18"/>
              <line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        <div className="h-px bg-gray-100 flex-shrink-0" />

        {/* ── Scrollable Body ── */}
        <div className="overflow-y-auto flex-1 px-6 py-4 flex flex-col gap-4">

          {/* ── COOLDOWN STATE ── */}
          {cooldown.onCooldown ? (
            <div className="flex flex-col items-center gap-3 py-6">
              <div className="w-12 h-12 rounded-full bg-orange-100 flex items-center justify-center">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 16 14"/>
                </svg>
              </div>
              <p className="font-semibold text-gray-700 text-sm">Report already sent today</p>
              <p className="text-xs text-gray-400 text-center">
                You can send another report in<br/>
                <span className="font-semibold text-orange-500">{formatRemaining(cooldown.remainingMs)}</span>
              </p>
              <button
                onClick={onClose}
                className="mt-1 px-6 py-2 rounded-xl border border-gray-200 text-sm text-gray-500
                           hover:bg-gray-50 transition font-medium"
              >
                Tutup
              </button>
            </div>

          /* ── SUCCESS STATE ── */
          ) : status === 'success' ? (
            <div className="flex flex-col items-center gap-3 py-6">
              <div className="w-12 h-12 rounded-full bg-green-100 flex items-center justify-center">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="20 6 9 17 4 12"/>
                </svg>
              </div>
              <p className="font-semibold text-gray-700 text-sm">Report sent successfully</p>
              <p className="text-xs text-gray-400 text-center">Our team will review this report shortly.</p>
            </div>

          /* ── FORM ── */
          ) : (
            <>
              {/* OS auto-detect chip */}
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-blue-50 border border-blue-100">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#3b82f6" strokeWidth="2" strokeLinecap="round">
                  <rect x="2" y="3" width="20" height="14" rx="2"/>
                  <line x1="8" y1="21" x2="16" y2="21"/>
                  <line x1="12" y1="17" x2="12" y2="21"/>
                </svg>
                <p className="text-xs text-blue-600">
                  OS detected: <span className="font-semibold">{sysInfo.os}</span>
                  <span className="text-blue-400"> · will be attached automatically</span>
                </p>
              </div>

              {/* CPU/RAM auto-detect chip */}
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-violet-50 border border-violet-100">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#7c3aed" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="4" width="16" height="16" rx="2"/>
                  <rect x="9" y="9" width="6" height="6"/>
                  <line x1="9" y1="1" x2="9" y2="4"/>
                  <line x1="15" y1="1" x2="15" y2="4"/>
                  <line x1="9" y1="20" x2="9" y2="23"/>
                  <line x1="15" y1="20" x2="15" y2="23"/>
                  <line x1="20" y1="9" x2="23" y2="9"/>
                  <line x1="20" y1="14" x2="23" y2="14"/>
                  <line x1="1" y1="9" x2="4" y2="9"/>
                  <line x1="1" y1="14" x2="4" y2="14"/>
                </svg>
                <p className="text-xs text-violet-600">
                  CPU: <span className="font-semibold">{sysInfo.cpuCount} core</span>
                  <span className="text-violet-300"> · </span>
                  RAM: <span className="font-semibold">{sysInfo.ramGB} GB</span>
                  <span className="text-violet-400"> · will be attached automatically</span>
                </p>
              </div>

              {/* Category + Severity */}
              <div className="grid grid-cols-2 gap-3">
                {/* Custom Category Dropdown dengan SVG icon */}
                <div className="flex flex-col gap-1.5" ref={categoryRef}>
                  <label className={labelClass}>Category</label>
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setCategoryOpen(o => !o)}
                      className={`${selectClass} flex items-center justify-between text-left w-full`}
                      style={{ color: category ? 'var(--text-374151)' : 'var(--text-9ca3af)' }}
                    >
                      <span className="flex items-center gap-2">
                        {category ? (
                          <>
                            <span style={{ color: CATEGORIES.find(c => c.value === category)?.color }}>
                              {CATEGORIES.find(c => c.value === category)?.icon}
                            </span>
                            {CATEGORIES.find(c => c.value === category)?.label}
                          </>
                        ) : 'Select...'}
                      </span>
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                        style={{ transform: categoryOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.15s' }}>
                        <polyline points="6 9 12 15 18 9"/>
                      </svg>
                    </button>
                    {categoryOpen && (
                      <div className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-gray-200 bg-white shadow-lg z-50 overflow-hidden">
                        {CATEGORIES.map(cat => (
                          <button
                            key={cat.value}
                            type="button"
                            onClick={() => { setCategory(cat.value); setCategoryOpen(false) }}
                            className="w-full flex items-center gap-2.5 px-3 py-2.5 text-sm text-gray-700 hover:bg-purple-50 hover:text-purple-700 transition text-left"
                            style={{ background: category === cat.value ? 'var(--bg-f5f3ff)' : '' }}
                          >
                            <span style={{ color: cat.color }}>{cat.icon}</span>
                            {cat.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex flex-col gap-1.5" ref={severityRef}>
                    <label className={labelClass}>Severity</label>
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setSeverityOpen(o => !o)}
                        className={`${selectClass} flex items-center justify-between text-left w-full`}
                        style={{ color: severity ? 'var(--text-374151)' : 'var(--text-9ca3af)' }}
                      >
                        <span className="flex items-center gap-2">
                          {severity || 'Select...'}
                        </span>
                        <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"
                          style={{ transform: severityOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.15s' }}>
                          <polyline points="6 9 12 15 18 9"/>
                        </svg>
                      </button>
                      {severityOpen && (
                        <div className="absolute top-full left-0 right-0 mt-1 rounded-xl border border-gray-200 bg-white shadow-lg z-50 overflow-hidden">
                          {[
                            { value: '🔴 Critical', label: '🔴 Critical', color: '#ef4444' },
                            { value: '🟡 Medium', label: '🟡 Medium', color: '#eab308' },
                            { value: '🟢 Low', label: '🟢 Low', color: '#22c55e' }
                          ].map(sev => (
                            <button
                              key={sev.value}
                              type="button"
                              onClick={() => { setSeverity(sev.value); setSeverityOpen(false) }}
                              className="w-full flex items-center gap-2 px-3 py-2 text-sm text-gray-700 hover:bg-purple-50 hover:text-purple-700 transition text-left"
                              style={{ background: severity === sev.value ? 'var(--bg-f5f3ff)' : '' }}
                            >
                              {sev.label}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
              </div>

              {/* Issue Summary */}
              <div className="flex flex-col gap-1.5">
                <label className={labelClass}>
                  Issue Summary <span className="text-red-400 normal-case">*</span>
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={e => setTitle(e.target.value)}
                  placeholder="Example: Failed to download MP3 from YouTube"
                  className={inputClass}
                />
              </div>

              {/* Issue Details */}
              <div className="flex flex-col gap-1.5">
                <label className={labelClass}>
                  Issue Details <span className="text-red-400 normal-case">*</span>
                </label>
                <textarea
                  value={desc}
                  onChange={e => setDesc(e.target.value)}
                  placeholder="What happened? When did it occur?"
                  rows={3}
                  className={inputClass + ' resize-none'}
                />
              </div>

              {/* Steps to Reproduce */}
              <div className="flex flex-col gap-1.5">
                <label className={labelClass}>Steps to Reproduce</label>
                <textarea
                  value={steps}
                  onChange={e => setSteps(e.target.value)}
                  placeholder={"1. Open app\n2. Click button X\n3. Bug appears"}
                  rows={3}
                  className={inputClass + ' resize-none'}
                />
              </div>

              {/* Log Error */}
              <div className="flex flex-col gap-1.5">
                <label className={labelClass}>Log Error <span className="text-gray-300 normal-case font-normal">(optional)</span></label>
                <textarea
                  value={logError}
                  onChange={e => setLogError(e.target.value)}
                  placeholder="Paste error message from console if any..."
                  rows={2}
                  className={inputClass + ' resize-none font-mono text-xs'}
                />
              </div>

              {/* Screenshot upload */}
              <div className="flex flex-col gap-1.5">
                <label className={labelClass}>Screenshot <span className="text-gray-300 normal-case font-normal">(optional)</span></label>
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full rounded-xl border-2 border-dashed border-gray-200 bg-gray-50
                             px-4 py-3 flex items-center gap-3 cursor-pointer
                             hover:border-purple-300 hover:bg-purple-50 transition"
                >
                  {screenshot ? (
                    <>
                      <img src={screenshot.dataUrl} className="w-10 h-10 rounded-lg object-cover flex-shrink-0" alt="preview" />
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-medium text-gray-700 truncate">{screenshot.file.name}</p>
                        <p className="text-[10px] text-gray-400">Click to change</p>
                      </div>
                      <button
                        onClick={e => { e.stopPropagation(); setScreenshot(null) }}
                        className="text-gray-400 hover:text-red-400 transition flex-shrink-0"
                      >
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                          <line x1="18" y1="6" x2="6" y2="18"/>
                          <line x1="6" y1="6" x2="18" y2="18"/>
                        </svg>
                      </button>
                    </>
                  ) : (
                    <>
                      <div className="w-8 h-8 rounded-lg bg-gray-100 flex items-center justify-center flex-shrink-0">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="var(--text-9ca3af)" strokeWidth="2" strokeLinecap="round">
                          <rect x="3" y="3" width="18" height="18" rx="2"/>
                          <circle cx="8.5" cy="8.5" r="1.5"/>
                          <polyline points="21 15 16 10 5 21"/>
                        </svg>
                      </div>
                      <div>
                        <p className="text-xs text-gray-500 font-medium">Upload screenshot</p>
                        <p className="text-[10px] text-gray-400">PNG, JPG, or GIF</p>
                      </div>
                    </>
                  )}
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleScreenshot}
                />
              </div>

              {/* Nama + Email */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className={labelClass}>Name <span className="text-gray-300 normal-case font-normal">(optional)</span></label>
                  <input
                    type="text"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Nama kamu"
                    className={inputClass.replace('px-4', 'px-3')}
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className={labelClass}>Email <span className="text-gray-300 normal-case font-normal">(optional)</span></label>
                  <input
                    type="email"
                    value={email}
                    onChange={e => { setEmail(e.target.value); setEmailError(false) }}
                    onBlur={() => { if (email.trim() && !isValidEmail(email.trim())) setEmailError(true) }}
                    placeholder="email@kamu.com"
                    className={`${inputClass.replace('px-4', 'px-3')} ${emailError ? 'border-red-300 focus:border-red-400 focus:ring-red-100' : ''}`}
                  />
                  {emailError && (
                    <p className="text-[10px] text-red-400 mt-0.5">Invalid email format</p>
                  )}
                </div>
              </div>

              {/* Error banner */}
              {status === 'error' && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-red-50 border border-red-100">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2" strokeLinecap="round">
                    <circle cx="12" cy="12" r="10"/>
                    <line x1="12" y1="8" x2="12" y2="12"/>
                    <line x1="12" y1="16" x2="12.01" y2="16"/>
                  </svg>
                  <p className="text-xs text-red-600">Failed to send report. Check internet connection.</p>
                </div>
              )}

              {/* Screenshot error banner */}
              {screenshotError && (
                <div className="flex items-center gap-2 px-3 py-2 rounded-xl bg-yellow-50 border border-yellow-100">
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" strokeLinecap="round">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/>
                    <line x1="12" y1="9" x2="12" y2="13"/>
                    <line x1="12" y1="17" x2="12.01" y2="17"/>
                  </svg>
                  <p className="text-xs text-yellow-700">Report sent, but screenshot failed to attach.</p>
                </div>
              )}
            </>
          )}
        </div>

        {/* ── Footer Buttons (fixed, hanya saat form aktif) ── */}
        {!cooldown.onCooldown && status !== 'success' && (
          <>
            <div className="h-px bg-gray-100 flex-shrink-0" />
            <div className="flex gap-2 px-6 py-4 flex-shrink-0">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-gray-200 text-sm text-gray-500
                           hover:bg-gray-50 transition font-medium"
              >
                Cancel
              </button>
              <button
                onClick={handleSend}
                disabled={!isValid || status === 'sending'}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold text-white transition
                           disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                style={{ background: 'linear-gradient(135deg, #a855f7, #7c3aed)' }}
              >
                {status === 'sending' ? (
                  <>
                    <svg className="animate-spin" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
                    </svg>
                    Sending...
                  </>
                ) : (
                  <>
                    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="22" y1="2" x2="11" y2="13"/>
                      <polygon points="22 2 15 22 11 13 2 9 22 2"/>
                    </svg>
                    Submit Report
                  </>
                )}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}