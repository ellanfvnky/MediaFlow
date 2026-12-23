import { useState, useRef, useEffect, useCallback } from 'react'
import { Search, Loader2, ArrowLeft, ExternalLink, Plus, Minus, ScrollText, Music, Disc3 } from 'lucide-react'

// ── Transpose Logic ──────────────────────────────────────────────────────────
const NOTES_SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B']
const NOTES_FLAT  = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B']
const CHORD_REGEX = /\b([A-G][#b]?)(m|min|maj|dim|aug|sus[24]?|add|[0-9]|\/[A-G][#b]?)*/g

function transposeChord(chord, semitones) {
  return chord.replace(/([A-G][#b]?)/g, (match) => {
    let idx = NOTES_SHARP.indexOf(match)
    if (idx === -1) idx = NOTES_FLAT.indexOf(match)
    if (idx === -1) return match
    const newIdx = ((idx + semitones) % 12 + 12) % 12
    return NOTES_SHARP[newIdx]
  })
}

function transposeLine(line, semitones) {
  if (semitones === 0) return line
  return line.replace(CHORD_REGEX, (match) => transposeChord(match, semitones))
}

function isChordLine(line) {
  const trimmed = line.trim()
  if (!trimmed) return false
  const withoutChords = trimmed.replace(CHORD_REGEX, '').replace(/[\s\|\/\(\)\-\.\,\:x0-9]/g, '')
  const chordRatio = 1 - (withoutChords.length / trimmed.replace(/\s/g, '').length)
  return chordRatio > 0.6
}

// ── Styles ───────────────────────────────────────────────────────────────────
const S = {
  wrap:    { padding: '56px 22px 20px', display: 'flex', flexDirection: 'column', gap: 16, flex: 1, minHeight: 0 },
  heading: { fontSize: 24, fontWeight: 800, color: 'var(--text-1f1547)', letterSpacing: '-0.02em' },
  sub:     { fontSize: 12.5, color: 'var(--text-9ca3af)', marginTop: 3 },
  label:   { fontSize: 11.5, fontWeight: 600, color: 'var(--text-6b7280)', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.06em' },
}

export default function ChordPage() {
  const [query, setQuery] = useState('')
  const [isSearching, setIsSearching] = useState(false)
  const [results, setResults] = useState([])
  const [hasSearched, setHasSearched] = useState(false)

  const [activeChord, setActiveChord] = useState(null)
  const [isLoadingChord, setIsLoadingChord] = useState(false)
  const [chordText, setChordText] = useState('')

  const [transpose, setTranspose] = useState(0)
  const [autoScroll, setAutoScroll] = useState(false)
  const [scrollSpeed, setScrollSpeed] = useState(1)
  const [modeLirik, setModeLirik] = useState(false)

  const chordRef = useRef(null)
  const scrollIntervalRef = useRef(null)

  useEffect(() => {
    setTranspose(0)
    setAutoScroll(false)
    setModeLirik(false)
  }, [activeChord])

  useEffect(() => {
    if (scrollIntervalRef.current) {
      clearInterval(scrollIntervalRef.current)
      scrollIntervalRef.current = null
    }
    if (autoScroll && chordRef.current) {
      let acc = 0
      scrollIntervalRef.current = setInterval(() => {
        if (!chordRef.current) return
        acc += 0.4 + scrollSpeed * 0.3  // 1x = 0.7px/tick, 5x = 1.9px/tick
        const px = Math.floor(acc)
        if (px >= 1) {
          chordRef.current.scrollTop += px
          acc -= px
        }
      }, 30)
    }
    return () => { if (scrollIntervalRef.current) clearInterval(scrollIntervalRef.current) }
  }, [autoScroll, scrollSpeed])

  const handleSearch = async (e) => {
    e.preventDefault()
    if (!query.trim()) return
    setIsSearching(true)
    setHasSearched(true)
    setActiveChord(null)
    try {
      const data = await window.api.searchChords(query)
      setResults(data || [])
    } catch (err) {
      console.error(err)
      setResults([])
    } finally {
      setIsSearching(false)
    }
  }

  const handleViewChord = async (item) => {
    setActiveChord(item)
    setIsLoadingChord(true)
    try {
      const detail = await window.api.getChordDetail(item.url)
      setChordText(detail || 'No chord text found.')
    } catch (err) {
      console.error(err)
      setChordText('Failed to load chord data.')
    } finally {
      setIsLoadingChord(false)
    }
  }

  const renderChordContent = useCallback(() => {
    const lines = chordText.split('\n')
    return lines.map((line, i) => {
      const isChord = isChordLine(line)
      if (modeLirik && isChord) return null
      if (isChord) {
        const transposed = transposeLine(line, transpose)
        const highlighted = transposed.replace(CHORD_REGEX, (match) =>
          `<span style="color:#7C3AED;font-weight:700">${match}</span>`
        )
        return <div key={i} dangerouslySetInnerHTML={{ __html: highlighted }} style={{ color: '#7C3AED', fontWeight: 700 }} />
      }
      return <div key={i}>{line || '\u00A0'}</div>
    })
  }, [chordText, transpose, modeLirik])

  return (
    <div style={S.wrap} className="fade-in">

      {/* ── Header ────────────────────────────────────────────────────── */}
      <div>
        <h1 style={S.heading}>Chord Finder</h1>
        <p style={S.sub}>Search your favorite chords from Chordtela — directly from the app</p>
      </div>

      {/* ── Search Bar ────────────────────────────────────────────────── */}
      <div className="section-card" style={{ padding: '14px 16px' }}>
        <form onSubmit={handleSearch} style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div className="url-input-wrap" style={{ flex: 1, padding: '8px 14px' }}>
            <Search size={16} style={{ color: 'var(--text-9ca3af)', flexShrink: 0 }} />
            <input
              type="text"
              placeholder="Type song title or artist name..."
              value={query}
              onChange={e => setQuery(e.target.value)}
              style={{
                flex: 1, border: 'none', background: 'transparent',
                fontSize: 13.5, color: 'var(--text-374151)', fontWeight: 500, outline: 'none',
              }}
            />
          </div>
          <button
            type="submit"
            disabled={isSearching || !query.trim()}
            className="btn-convert"
            style={{
              width: 'auto', padding: '10px 22px', fontSize: 13, borderRadius: 12,
              opacity: isSearching || !query.trim() ? 0.5 : 1,
              cursor: isSearching || !query.trim() ? 'not-allowed' : 'pointer',
            }}
          >
            {isSearching ? <Loader2 size={16} className="animate-spin" /> : 'Cari'}
          </button>
        </form>
      </div>

      {/* ── Main Content ──────────────────────────────────────────────── */}
      <div className="section-card" style={{
        flex: 1, overflow: 'hidden', display: 'flex', flexDirection: 'column', minHeight: 0,
        padding: 0,
      }}>

        {/* ── Detail View ── */}
        {activeChord ? (
          <div className="fade-in" style={{ display: 'flex', flexDirection: 'column', flex: 1, overflow: 'hidden', minHeight: 0 }}>

            {/* Song header */}
            <div style={{ padding: '16px 20px 0' }}>
              <button
                onClick={() => { setActiveChord(null); setAutoScroll(false) }}
                style={{
                  background: 'none', border: 'none', color: 'var(--text-9ca3af)',
                  display: 'flex', alignItems: 'center', gap: 5, fontSize: 12,
                  cursor: 'pointer', padding: 0, marginBottom: 10,
                }}
              >
                <ArrowLeft size={14} /> Back to results
              </button>
              <h2 style={{ fontSize: 17, fontWeight: 700, color: 'var(--text-1f1547)', marginBottom: 3 }}>
                {activeChord.title}
              </h2>
              <a
                href="#"
                onClick={(e) => { e.preventDefault(); window.api.openExternal(activeChord.url) }}
                style={{ fontSize: 11, color: '#7C3AED', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: 3 }}
              >
                Open in Chordtela <ExternalLink size={10} />
              </a>
            </div>

            {/* Toolbar */}
            {!isLoadingChord && (
              <div style={{
                display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center',
                padding: '10px 20px',
                margin: '12px 20px 0',
                background: 'var(--bg-f9fafb)',
                border: '1px solid #F3F4F6',
                borderRadius: 11,
              }}>
                {/* Mode Lirik */}
                <ToolbarBtn active={modeLirik} onClick={() => setModeLirik(!modeLirik)} green>
                  <Music size={12} />
                  {modeLirik ? 'Mode Chord' : 'Mode Lirik'}
                </ToolbarBtn>

                <div style={{ width: 1, height: 20, background: 'var(--bg-e5e7eb)', margin: '0 4px' }} />

                {/* Transpose */}
                <ToolbarBtn onClick={() => setTranspose(t => t - 1)}>
                  <Minus size={12} />
                </ToolbarBtn>
                <span style={{
                  color: transpose === 0 ? 'var(--text-9ca3af)' : '#7C3AED',
                  fontSize: 11, fontWeight: 700, fontFamily: 'monospace',
                  minWidth: 24, textAlign: 'center',
                }}>
                  {transpose > 0 ? `+${transpose}` : transpose}
                </span>
                <ToolbarBtn onClick={() => setTranspose(t => t + 1)}>
                  <Plus size={12} />
                </ToolbarBtn>

                {transpose !== 0 && (
                  <ToolbarBtn onClick={() => setTranspose(0)} style={{ color: '#EF4444', borderColor: '#FECACA', background: '#FEF2F2' }}>
                    Reset
                  </ToolbarBtn>
                )}

                <div style={{ width: 1, height: 20, background: 'var(--bg-e5e7eb)', margin: '0 4px' }} />

                {/* Auto Scroll */}
                <ToolbarBtn active={autoScroll} onClick={() => setAutoScroll(!autoScroll)} green>
                  <ScrollText size={12} />
                  Auto Scroll
                </ToolbarBtn>

                {autoScroll && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <input type="range" min="1" max="5" value={scrollSpeed}
                      onChange={e => setScrollSpeed(Number(e.target.value))}
                      style={{ width: 50, accentColor: '#7C3AED', height: 3 }}
                    />
                    <span style={{ color: 'var(--text-9ca3af)', fontSize: 10 }}>{scrollSpeed}x</span>
                  </div>
                )}
              </div>
            )}

            {/* Chord body */}
            <div
              style={{
                flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0,
                padding: '16px 20px 20px',
              }}
            >
              {isLoadingChord ? (
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: 40, color: 'var(--text-9ca3af)' }}>
                  <Loader2 size={28} className="animate-spin" color="#7C3AED" />
                  <p style={{ fontSize: 12.5 }}>Memuat chord…</p>
                </div>
              ) : (
                <div style={{
                  flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minHeight: 0,
                  borderRadius: 11,
                  border: '1px solid rgba(229,221,255,0.5)',
                  background: 'var(--rgba-249-250-251-0_6)',
                  margin: 0
                }}>
                  <pre 
                    ref={chordRef}
                    style={{
                    fontFamily: "'JetBrains Mono', Consolas, Monaco, monospace",
                    fontSize: 13,
                    lineHeight: 1.75,
                    color: 'var(--text-374151)',
                    whiteSpace: 'pre-wrap',
                    wordWrap: 'break-word',
                    padding: '16px 18px',
                    margin: 0,
                    flex: 1,
                    overflowY: (hasSearched || activeChord) ? 'auto' : 'hidden',
                    scrollBehavior: 'smooth',
                    background: 'transparent',
                    border: 'none',
                  }}>
                    {renderChordContent()}
                  </pre>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* ── Search Results ── */
          <div style={{ flex: 1, overflowY: (hasSearched || activeChord) ? 'auto' : 'hidden', padding: 20 }} className="fade-in">
            {isSearching ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10, padding: 40, color: 'var(--text-9ca3af)' }}>
                <Loader2 size={28} className="animate-spin" color="#7C3AED" />
                <p style={{ fontSize: 12.5 }}>Searching for song…</p>
              </div>
            ) : hasSearched && results.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 40, color: 'var(--text-9ca3af)' }}>
                <p style={{ fontSize: 13 }}>No songs found for "<b>{query}</b>"</p>
              </div>
            ) : results.length > 0 ? (
              <div>
                <p style={S.label}>Ditemukan {results.length} hasil</p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {results.map((r, i) => (
                    <button
                      key={i}
                      onClick={() => handleViewChord(r)}
                      className="history-item"
                      style={{
                        textAlign: 'left', width: '100%',
                        border: '1px solid rgba(229,221,255,0.5)',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                      }}
                    >
                      <div>
                        <span style={{ fontSize: 13.5, fontWeight: 600, color: 'var(--text-1f1547)', display: 'block', marginBottom: 2 }}>
                          {r.title}
                        </span>
                        <span style={{ fontSize: 11, color: 'var(--text-9ca3af)' }}>Click to view chords</span>
                      </div>
                      <Disc3 size={16} color="#A78BFA" style={{ opacity: 0.4, flexShrink: 0 }} />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div style={{ textAlign: 'center', padding: '50px 20px', color: 'var(--text-9ca3af)' }}>
                <div style={{
                  width: 56, height: 56, borderRadius: 16, margin: '0 auto 14px',
                  background: 'var(--rgba-124-58-237-0_06)', display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}>
                  <Disc3 size={24} color="#A78BFA" />
                </div>
                <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-1f1547)' }}>Search Chords</p>
                <p style={{ fontSize: 12, color: 'var(--text-9ca3af)', maxWidth: 280, margin: '6px auto 0' }}>
                  Type artist name or song title in the search box to find chords.
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

// ── Toolbar Button ───────────────────────────────────────────────────────────
function ToolbarBtn({ active, onClick, children, green, style: extra }) {
  return (
    <button
      onClick={onClick}
      style={{
        padding: '5px 10px',
        borderRadius: 7,
        border: '1px solid',
        borderColor: active ? '#7C3AED' : 'var(--bg-e5e7eb)',
        boxShadow: '0 1px 2px rgba(0,0,0,0.05)',
        background: active ? '#7C3AED' : 'var(--bg-white)',
        color: active ? 'var(--bg-white)' : 'var(--text-4b5563)',
        fontSize: 11,
        fontWeight: 600,
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        transition: 'all 0.15s',
        whiteSpace: 'nowrap',
        ...extra,
      }}
    >
      {children}
    </button>
  )
}



