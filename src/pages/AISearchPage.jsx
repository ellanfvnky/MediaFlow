/**
 * AISearchPage.jsx
 * AI-powered search page for MediaFlow.
 * Matches existing iOS/premium MediaFlow aesthetic.
 * Additive only — does NOT touch existing systems.
 */
import { useRef, useState, useEffect } from "react";
import { Search, Download, Loader, Music, Video, X, Sparkles, AlertCircle, Play, Pause, SkipBack, SkipForward, Volume2, ExternalLink } from "lucide-react";
import { C } from "../constants/colors";
import { font } from "../constants/typography";
import { useAISearch } from "../hooks/useAISearch";

// ── Platform filters ──────────────────────────────────────────────────────────
const PLATFORMS = [
  { id: "all",        label: "All" },
  { id: "youtube",    label: "YouTube" },
  { id: "soundcloud", label: "SoundCloud" },
];

// ── Platform badge colors ─────────────────────────────────────────────────────
const PLATFORM_STYLE = {
  youtube:    { bg: "#FF0000", color: "var(--bg-white)", label: "YouTube" },
  soundcloud: { bg: "#FF5500", color: "var(--bg-white)", label: "SoundCloud" },
  all:        { bg: C.purple,  color: "var(--bg-white)", label: "Web" },
};

// ── Play icon SVG ─────────────────────────────────────────────────────────────
const IconPlay = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
    <polygon points="5,3 19,12 5,21" />
  </svg>
);

export function AISearchPage({ onDownloadDone }) {
  const inputRef = useRef(null);
  const [dlSettings, setDlSettings] = useState({ outputDir: "", defaultFormat: "MP3", defaultQuality: "320 kbps" });
  const [downloadingId, setDownloadingId] = useState(null);
  const [doneId, setDoneId] = useState(null);

  useEffect(() => {
    window.api.getSettings().then(s => {
      if (s) setDlSettings({ outputDir: s.outputDir || "", defaultFormat: s.defaultFormat || "MP3", defaultQuality: s.defaultQuality || "320 kbps" });
    }).catch(() => {});
  }, []);

  const { 
    query, platform, topicMode, results, status, error, isEmpty, isLoading, 
    handleQueryChange, handleSearch, handlePlatformChange, handleTopicModeChange, clearSearch 
  } = useAISearch({
    aiEnabled: false 
  });

  const onKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  const handleDownload = async (result) => {
    const id = result.id || result.url;
    if (downloadingId === id) return;
    setDownloadingId(id);
    try {
      let outputDir = dlSettings.outputDir;
      if (!outputDir) {
        outputDir = await window.api.getDownloadsDir?.() || '';
      }
      const res = await window.api.startDownload({
        url:       result.url,
        title:     result.title,
        format:    dlSettings.defaultFormat,
        quality:   dlSettings.defaultQuality,
        outputDir,
        duration:  result.durationSec || 0,
        thumbnail: result.thumbnail   || "",
      });
      if (res && res.error) throw new Error(res.error);
      
      onDownloadDone?.();
      setDoneId(id);
      setTimeout(() => setDoneId(null), 3000);
    } catch (err) {
      console.error('[Download] Error:', err);
      alert('Failed to download:\n' + (err.message || err));
    } finally {
      setDownloadingId(null);
    }
  };

  const [playingItem, setPlayingItem] = useState(null);
  const [playerProgress, setPlayerProgress] = useState(0);
  const [playerIsPlaying, setPlayerIsPlaying] = useState(false);
  const [playerSpeed, setPlayerSpeed] = useState(1);
  const [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const [displayLimit, setDisplayLimit] = useState(10);

  useEffect(() => {
    setDisplayLimit(10);
  }, [results]);

  const currentIndex = playingItem && results ? results.findIndex(r => r.url === playingItem.url) : -1;
  const hasPrev = currentIndex > 0;
  const hasNext = currentIndex !== -1 && currentIndex < results.length - 1;

  const [isExtracting, setIsExtracting] = useState(false);

  const sendPlayerCommand = (method, args = []) => {
    if (!playingItem) return;
    
    if (playingItem.embedUrl?.includes('youtube')) {
      const iframe = document.getElementById("yt-player");
      if (!iframe || !iframe.contentWindow) return;
      const ytFunc = method === 'play' ? 'playVideo' : 
                     method === 'pause' ? 'pauseVideo' : 
                     method === 'seek' ? 'seekTo' : 
                     method === 'volume' ? 'setVolume' : 
                     method === 'speed' ? 'setPlaybackRate' : null;
      if (ytFunc) {
        iframe.contentWindow.postMessage(JSON.stringify({ event: 'command', func: ytFunc, args: args }), '*');
      }
    } else if (playingItem.streamUrl || playingItem.platform === 'SoundCloud') {
      const audio = document.getElementById("sc-audio");
      if (!audio) return;
      
      if (method === 'play') audio.play();
      if (method === 'pause') audio.pause();
      if (method === 'seek') audio.currentTime = args[0];
      if (method === 'volume') audio.volume = args[0] / 100;
      if (method === 'speed') audio.playbackRate = args[0];
    }
  };

  useEffect(() => {
    let intv;
    if (playerIsPlaying && playingItem && playingItem.embedUrl?.includes('youtube')) {
      const duration = playingItem.durationSec || 240;
      intv = setInterval(() => {
        setPlayerProgress(p => {
          if (p >= 100) {
            setPlayerIsPlaying(false);
            return 100;
          }
          return p + ((100 / duration) / 10) * playerSpeed;
        });
      }, 100);
    }
    return () => clearInterval(intv);
  }, [playerIsPlaying, playingItem, playerSpeed]);

  const handlePlay = async (result) => {
    if (playingItem?.url === result.url) return;
    
    setPlayerProgress(0);
    setPlayerIsPlaying(false);

    if (result.platform === 'YouTube' || result.url.includes('youtube.com') || result.url.includes('youtu.be')) {
      const match = result.url.match(/(?:v=|youtu\.be\/)([^&]+)/);
      if (match) {
        setPlayingItem({ ...result, embedUrl: `https://www.youtube.com/embed/${match[1]}?autoplay=1&enablejsapi=1` });
      } else {
        window.api.openExternal(result.url);
      }
    } else if (result.platform === 'SoundCloud' || result.url.includes('soundcloud.com')) {
      setPlayingItem({ ...result, streamUrl: null });
      setIsExtracting(true);
      const port = await window.api.ytdlpStreamPort();
      if (port) {
        const streamUrl = `http://127.0.0.1:${port}/stream?url=${encodeURIComponent(result.url)}`;
        setPlayingItem(prev => (prev?.url === result.url ? { ...prev, streamUrl } : prev));
        // isExtracting stays true until onPlay fires in the audio element
      } else {
        setIsExtracting(false);
        window.api.openExternal(result.url);
      }
    } else {
      window.api.openExternal(result.url);
    }
  };

  return (
    <div style={{ height: "100%", display: "flex", flexDirection: "column", background: "transparent" }}>
      {/* ── Top Bar / Search Input ── */}
      <div style={{
        padding: "50px 22px 16px",
        background: C.bg,
        borderBottom: `1px solid ${C.borderLight}`,
        flexShrink: 0,
      }}>
        <div style={{ position: "relative", display: "flex", gap: 10 }}>
          <div style={{ position: "relative", flex: 1 }}>
            <Search size={16} color={C.textMuted} style={{ position: "absolute", left: 16, top: "50%", transform: "translateY(-50%)" }} />
            <input
              ref={inputRef}
              type="text"
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder="Search artist, music, video, playlist..."
              style={{
                width: "100%", height: 46, padding: "0 40px",
                background: C.bgAlt, border: `1px solid ${C.borderLight}`, borderRadius: 12,
                fontSize: 14, fontFamily: font, color: C.text, outline: "none",
                transition: "all 0.2s",
              }}
              onFocus={e => { e.currentTarget.style.borderColor = C.purple; e.currentTarget.style.boxShadow = "0 0 0 3px rgba(124,58,237,0.1)"; }}
              onBlur={e => { e.currentTarget.style.borderColor = C.borderLight; e.currentTarget.style.boxShadow = "none"; }}
            />
            {query.trim().length > 0 && (
              <button onClick={() => { clearSearch(); inputRef.current?.focus(); }}
                      style={{ position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
                               background: "none", border: "none", cursor: "pointer", color: C.textMuted,
                               display: "flex", padding: 4 }}>
                <X size={16} />
              </button>
            )}
          </div>
          <button onClick={handleSearch} disabled={isLoading || !query.trim()} style={{
            height: 46, padding: "0 20px", borderRadius: 12,
            background: isLoading || !query.trim() ? "var(--rgba-124-58-237-0_5)" : C.purple,
            color: "var(--bg-white)", border: "none", fontSize: 13, fontWeight: 600, fontFamily: font,
            cursor: isLoading || !query.trim() ? "not-allowed" : "pointer",
            display: "flex", alignItems: "center", gap: 8, transition: "background 0.2s",
          }}>
            {isLoading ? <Loader size={16} className="animate-spin" /> : <Search size={16} />}
            Search
          </button>
        </div>

        <div style={{ display: "flex", gap: 8, marginTop: 14, alignItems: "center" }}>
          <span style={{ fontSize: 11, color: C.textMuted, fontWeight: 500, marginRight: 4 }}>Platform:</span>
          {PLATFORMS.map(p => (
            <button key={p.id} onClick={() => handlePlatformChange(p.id)} style={{
              padding: "4px 12px", borderRadius: 20,
              border: `1px solid ${platform === p.id ? C.purple : C.borderLight}`,
              background: platform === p.id ? "var(--rgba-124-58-237-0_08)" : "transparent",
              color: platform === p.id ? C.purple : C.textSec,
              fontSize: 12, fontWeight: platform === p.id ? 600 : 500, fontFamily: font,
              cursor: "pointer", transition: "all 0.2s",
            }}>
              {p.label}
            </button>
          ))}
          
          {/* New Checkbox for Topic Mode */}
          {(platform === "youtube" || platform === "all") && (
            <div 
              style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }}
              onClick={() => handleTopicModeChange(!topicMode)}
              title="Prioritize official YouTube Music releases"
            >
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 12, fontWeight: 500, color: topicMode ? C.text : C.textMuted, transition: "0.2s" }}>
                  Official Audio
                </span>
              </div>
              
              {/* Toggle Switch */}
              <div style={{
                width: 36, height: 20, borderRadius: 12,
                background: topicMode ? C.purple : C.borderLight,
                position: "relative", transition: "all 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)",
                boxShadow: topicMode ? "0 2px 8px rgba(124,58,237,0.3)" : "none"
              }}>
                <div style={{
                  width: 16, height: 16, borderRadius: "50%", background: "var(--bg-white)",
                  position: "absolute", top: 2, left: topicMode ? 18 : 2,
                  transition: "all 0.3s cubic-bezier(0.4, 0.0, 0.2, 1)", 
                  boxShadow: "0 1px 3px rgba(0,0,0,0.2)"
                }} />
              </div>
            </div>
          )}
        </div>
      </div>

      <div style={{ flex: 1, overflowY: "auto", padding: "16px 24px 24px" }}>
      {/* ── Loading skeleton ─────────────────────────────────────────────────── */}
      {isLoading && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {[1, 2, 3, 4].map(i => (
            <div key={i} style={{
              background: "var(--bg-white)",
              borderRadius: 14,
              border: `1px solid ${C.borderLight}`,
              padding: "14px 16px",
              display: "flex",
              gap: 14,
              alignItems: "center",
              opacity: 1 - i * 0.15,
            }}>
              <div style={{ width: 64, height: 64, borderRadius: 10, background: "var(--bg-f3f0ff)", flexShrink: 0 }} />
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 8 }}>
                <div style={{ height: 13, borderRadius: 6, background: "var(--bg-f3f0ff)", width: "70%" }} />
                <div style={{ height: 11, borderRadius: 6, background: "var(--bg-f3f0ff)", width: "45%" }} />
              </div>
            </div>
          ))}
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )}

      {/* ── Error state ──────────────────────────────────────────────────────── */}
      {!isLoading && error && (
        <div style={{
          background: "var(--bg-white)", borderRadius: 14,
          border: `1px solid #FEE2E2`, padding: "20px 24px",
          display: "flex", alignItems: "center", gap: 12,
        }}>
          <AlertCircle size={20} color="#EF4444" />
          <span style={{ fontSize: 14, color: "#EF4444" }}>{error}</span>
        </div>
      )}

      {/* ── Empty state ───────────────────────────────────────────────────────── */}
      {!isLoading && !error && isEmpty && (
        <div style={{
          background: "var(--bg-white)", borderRadius: 14,
          border: `1px solid ${C.borderLight}`,
          padding: "48px 24px",
          display: "flex", flexDirection: "column",
          alignItems: "center", gap: 10, textAlign: "center",
        }}>
          <Search size={32} color={C.textMuted} style={{ opacity: 0.5 }} />
          <div style={{ fontSize: 15, fontWeight: 600, color: C.text }}>No results found</div>
          <div style={{ fontSize: 13, color: C.textMuted }}>Try a different keyword</div>
        </div>
      )}

      {/* ── Idle / initial state ── */}
      {!isLoading && !error && status === "idle" && (
        <div style={{
          background: "var(--bg-white)", borderRadius: 14,
          border: `1px solid ${C.borderLight}`,
          padding: "48px 24px",
          display: "flex", flexDirection: "column",
          alignItems: "center", gap: 10, textAlign: "center",
        }}>
          <div style={{
            width: 52, height: 52, borderRadius: 16,
            background: C.purpleLight,
            display: "flex", alignItems: "center", justifyContent: "center",
            marginBottom: 4,
          }}>
            <Search size={24} color={C.purple} />
          </div>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Universal Search</div>
          <div style={{ fontSize: 13, color: C.textMuted, maxWidth: 300, lineHeight: 1.6 }}>
            Search your favorite songs, videos, or playlists from YouTube & SoundCloud.
          </div>
          <div style={{
            marginTop: 8, display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center",
          }}>
            {["DJ Viral Tiktok", "DJ Jedag Jedug", "Justin Bieber", "Remix Viral"].map(ex => (
              <button key={ex} onClick={() => { handleQueryChange(ex); handleSearch(); }} style={{
                padding: "6px 14px", borderRadius: 20,
                border: `1px solid ${C.borderLight}`,
                background: C.purpleFaint, color: C.purple,
                fontSize: 12, fontWeight: 500, fontFamily: font,
                cursor: "pointer",
              }}>
                {ex}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ── Results list ─────────────────────────────────────────────────────── */}
      {!isLoading && !error && results.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, paddingBottom: 24 }}>
          <div style={{
            fontSize: 13, color: C.textMuted, fontWeight: 600,
            marginBottom: 4, display: "flex", alignItems: "center", gap: 12, paddingLeft: 4
          }}>
            <span>Showing {results.length > 50 ? '50+' : results.length} results</span>
            <div style={{ flex: 1, height: 1, background: C.borderLight }} />
          </div>
          {results.slice(0, displayLimit).map((r, i) => (
            <ResultCard
              key={r.id || i}
              result={r}
              isDownloading={downloadingId === (r.id || r.url)}
              isDone={doneId === (r.id || r.url)}
              onDownload={() => handleDownload(r)}
              onPlay={() => handlePlay(r)}
            />
          ))}
          
          {displayLimit < results.length && (
            <div style={{ display: "flex", justifyContent: "center", marginTop: 16 }}>
              <button 
                onClick={() => setDisplayLimit(d => d + 10)}
                style={{
                  padding: "10px 24px", background: "var(--bg-white)", border: `1px solid ${C.borderLight}`, 
                  borderRadius: 24, color: C.text, fontSize: 13, fontWeight: 600, cursor: "pointer", transition: "all 0.2s",
                  display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
                  boxShadow: "0 2px 8px rgba(0,0,0,0.04)", outline: "none"
                }}
                onMouseOver={e => { e.currentTarget.style.borderColor = C.purple; e.currentTarget.style.color = C.purple; e.currentTarget.style.boxShadow = "0 4px 12px rgba(124,58,237,0.1)"; }}
                onMouseOut={e => { e.currentTarget.style.borderColor = C.borderLight; e.currentTarget.style.color = C.text; e.currentTarget.style.boxShadow = "0 2px 8px rgba(0,0,0,0.04)"; }}
                onMouseDown={e => { e.currentTarget.style.transform = "scale(0.96)"; }}
                onMouseUp={e => { e.currentTarget.style.transform = "scale(1)"; }}
              >
                Tampilkan Lebih Banyak
              </button>
            </div>
          )}
        </div>
      )}
      </div>

      {/* ── Mini Audio Player ── */}
      {playingItem && (
        <div style={{
          position: "sticky", bottom: 0, left: 0, right: 0,
          background: "var(--bg-white)",
          borderTop: `1px solid ${C.borderLight}`,
          padding: "12px 24px",
          display: "flex", alignItems: "center", gap: 16,
          boxShadow: "0 -4px 20px rgba(0,0,0,0.05)",
          zIndex: 10,
        }}>
          <div style={{ flex: "1 1 0%", display: "flex", alignItems: "center", gap: 16, minWidth: 0, overflow: "hidden", paddingRight: 20 }}>
            <div style={{ width: 44, height: 44, borderRadius: 8, background: C.purpleFaint, overflow: "hidden", flexShrink: 0 }}>
            {playingItem.thumbnail ? (
              <img src={playingItem.thumbnail} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            ) : (
              <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Music size={18} color={C.purple} />
              </div>
            )}
          </div>
            <div style={{ flex: 1, minWidth: 0, overflow: "hidden" }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: C.text, overflow: "hidden", whiteSpace: "nowrap", position: "relative", width: "100%" }}>
                {playingItem.title.length > 35 ? (
                  <div style={{ display: "inline-block", whiteSpace: "nowrap", animation: "marquee 25s linear infinite" }}>
                    <span style={{ paddingRight: 40 }}>{playingItem.title}</span>
                    <span style={{ paddingRight: 40 }}>{playingItem.title}</span>
                  </div>
                ) : (
                  <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {playingItem.title}
                  </div>
                )}
              </div>
              <div style={{ fontSize: 11, color: C.textMuted, marginTop: 4, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                {playingItem.uploader || playingItem.platform}
              </div>
          </div>
            </div>
          
          <div style={{ flex: "1 1 0%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, minWidth: 0 }}>
              <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10, width: "100%" }}>
                {/* YouTube Iframe */}
                {playingItem.embedUrl?.includes('youtube') && (
                  <iframe 
                    id="yt-player"
                    src={playingItem.embedUrl} 
                    style={{ width: 1, height: 1, position: "absolute", opacity: 0.01, pointerEvents: "none", top: 0, left: 0 }}
                    allow="autoplay" 
                    onLoad={() => {
                      sendPlayerCommand('play');
                      setPlayerIsPlaying(true);
                    }}
                  />
                )}

                {/* SoundCloud Native Audio */}
                {playingItem.streamUrl && (
                  <audio 
                    id="sc-audio"
                    src={playingItem.streamUrl}
                    autoPlay
                    onPlay={() => { setIsExtracting(false); setPlayerIsPlaying(true); }}
                    onPause={() => setPlayerIsPlaying(false)}
                    onTimeUpdate={(e) => {
                      const dur = playingItem.durationSec || e.target.duration || 240;
                      setPlayerProgress((e.target.currentTime / dur) * 100);
                    }}
                    onEnded={() => {
                      setPlayerIsPlaying(false);
                      setPlayerProgress(100);
                    }}
                  />
                )}
                
                {/* Universal Custom UI */}
                <div style={{ display: "flex", alignItems: "center", gap: 24 }}>
                  <SkipBack 
                    size={18} 
                    color={hasPrev ? C.text : C.textMuted} 
                    style={{ cursor: hasPrev ? "pointer" : "not-allowed", opacity: hasPrev ? 1 : 0.5, transition: "0.2s" }} 
                    onClick={() => {
                      if (hasPrev) handlePlay(results[currentIndex - 1]);
                    }}
                  />
                  <button 
                    disabled={isExtracting}
                    onClick={() => {
                      const newIsPlaying = !playerIsPlaying;
                      setPlayerIsPlaying(newIsPlaying);
                      sendPlayerCommand(newIsPlaying ? 'play' : 'pause');
                    }}
                    style={{
                      width: 40, height: 40, borderRadius: 20, background: C.purple, color: "var(--bg-white)",
                      display: "flex", alignItems: "center", justifyContent: "center", border: "none", cursor: isExtracting ? "not-allowed" : "pointer",
                      boxShadow: "0 2px 8px rgba(139, 92, 246, 0.4)", flexShrink: 0
                    }}
                  >
                    {isExtracting ? (
                      <Loader size={18} className="animate-spin" />
                    ) : playerIsPlaying ? (
                      <Pause size={20} fill="currentColor" />
                    ) : (
                      <Play size={20} fill="currentColor" style={{ marginLeft: 3 }} />
                    )}
                  </button>
                  <SkipForward 
                    size={18} 
                    color={hasNext ? C.text : C.textMuted} 
                    style={{ cursor: hasNext ? "pointer" : "not-allowed", opacity: hasNext ? 1 : 0.5, transition: "0.2s" }} 
                    onClick={() => {
                      if (hasNext) handlePlay(results[currentIndex + 1]);
                    }}
                  />
                </div>
                
                <div style={{ display: "flex", alignItems: "center", gap: 12, width: "100%", maxWidth: 360 }}>
                  <span style={{ fontSize: 11, color: C.textMuted, width: 35, textAlign: 'right', fontWeight: 500 }}>
                    {Math.floor((playerProgress / 100 * (playingItem.durationSec || 240)) / 60)}:
                    {Math.floor((playerProgress / 100 * (playingItem.durationSec || 240)) % 60).toString().padStart(2, '0')}
                  </span>
                  <input 
                    type="range"
                    min="0" max="100" step="0.1"
                    value={playerProgress}
                    onChange={(e) => {
                      const p = parseFloat(e.target.value);
                      setPlayerProgress(p);
                    }}
                    onMouseUp={(e) => {
                      const p = parseFloat(e.target.value);
                      const targetSeconds = (playingItem.durationSec || 240) * (p / 100);
                      sendPlayerCommand('seek', [targetSeconds, true]);
                    }}
                    style={{ 
                      flex: 1, height: 4, appearance: "none", outline: "none", cursor: "pointer", borderRadius: 2,
                      background: `linear-gradient(to right, ${C.purple} ${playerProgress}%, ${C.borderLight} ${playerProgress}%)`
                    }}
                  />
                  <style>{`
                      input[type=range]::-webkit-slider-thumb {
                        -webkit-appearance: none;
                        height: 12px; width: 12px; border-radius: 50%;
                        background: ${C.purple};
                        margin-top: -4px;
                        box-shadow: 0 1px 4px rgba(0,0,0,0.2);
                      }
                      input[type=range]::-webkit-slider-runnable-track {
                        width: 100%; height: 4px; border-radius: 2px;
                      }
                      @keyframes marquee {
                        0% { transform: translateX(0); }
                        100% { transform: translateX(-50%); }
                      }
                    `}</style>
                  <span style={{ fontSize: 11, color: C.textMuted, width: 35, fontWeight: 500 }}>
                    {playingItem.duration || "Live"}
                  </span>
                </div>
              </div>
          </div>

          <div style={{ flex: "1 1 0%", display: "flex", alignItems: "center", justifyContent: "flex-end", gap: 16, minWidth: 0 }}>
              {/* Speed Control */}
            <div style={{ position: "relative" }}>
                <button 
                  onClick={() => setSpeedMenuOpen(!speedMenuOpen)}
                  style={{
                    background: speedMenuOpen ? C.purpleFaint : "transparent", border: "none", fontSize: 12, fontWeight: 600, color: speedMenuOpen ? C.purple : C.textMuted, cursor: "pointer", outline: "none",
                    padding: "4px 8px", borderRadius: 4, transition: "0.2s"
                  }}
                >
                  {playerSpeed}x
                </button>
                {speedMenuOpen && (
                  <div style={{
                    position: "absolute", bottom: "100%", right: "50%", transform: "translateX(50%)", marginBottom: 8,
                    background: "var(--bg-white)", borderRadius: 8, boxShadow: "0 4px 16px rgba(0,0,0,0.15)", border: `1px solid ${C.borderLight}`,
                    padding: "4px 0", display: "flex", flexDirection: "column", zIndex: 100, minWidth: 60
                  }}>
                    {[0.5, 0.75, 1, 1.25, 1.5, 2].map(rate => (
                      <button
                        key={rate}
                        onClick={() => {
                          setPlayerSpeed(rate);
                          setSpeedMenuOpen(false);
                          sendPlayerCommand('speed', [rate]);
                        }}
                        style={{
                          background: playerSpeed === rate ? C.purpleFaint : "transparent",
                          color: playerSpeed === rate ? C.purple : C.text,
                          border: "none", padding: "6px 12px", fontSize: 12, fontWeight: 500, cursor: "pointer", textAlign: "center"
                        }}
                      >
                        {rate}x
                      </button>
                    ))}
                  </div>
                )}
              </div>

            {/* Volume Control */}
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <Volume2 size={16} color={C.textMuted} />
              <input 
                type="range"
                min="0" max="100" defaultValue="100"
                onChange={(e) => {
                   const vol = parseInt(e.target.value);
                   e.target.style.background = `linear-gradient(to right, ${C.textMuted} ${vol}%, ${C.borderLight} ${vol}%)`;
                   sendPlayerCommand('volume', [vol]);
                }}
                style={{ 
                  width: 60, height: 4, appearance: "none", outline: "none", borderRadius: 2, cursor: "pointer",
                  background: `linear-gradient(to right, ${C.textMuted} 100%, ${C.borderLight} 100%)`
                }}
              />
            </div>

            <button onClick={() => setPlayingItem(null)} style={{
              background: "none", border: "none", cursor: "pointer",
              padding: 8, color: C.textMuted, display: "flex", alignItems: "center", justifyContent: "center",
              marginLeft: 4
            }}>
              <X size={18} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Result Card ───────────────────────────────────────────────────────────────

function ResultCard({ result, onDownload, onPlay, isDownloading, isDone }) {
  const ps = PLATFORM_STYLE[result.platform] || PLATFORM_STYLE.all;

  const btnBg    = isDone ? "#10B981" : isDownloading ? C.purpleLight : C.purple;
  const btnColor = isDone ? "var(--bg-white)"   : isDownloading ? C.purple      : "var(--bg-white)";

  return (
    <div style={{
      background: isDone ? "var(--rgba-16-185-129-0_04)" : "var(--bg-white)",
      borderRadius: 14,
      border: `1px solid ${isDone ? "#10B981" : isDownloading ? C.purple : C.borderLight}`,
      padding: "14px 16px",
      display: "flex",
      gap: 14,
      alignItems: "center",
      marginBottom: 8,
      transition: "box-shadow 0.15s, border-color 0.3s, background 0.3s",
    }}
      onMouseEnter={e => { if (!isDownloading && !isDone) e.currentTarget.style.boxShadow = "0 4px 16px rgba(124,58,237,0.08)" }}
      onMouseLeave={e => e.currentTarget.style.boxShadow = "none"}
    >
      {/* Thumbnail */}
      <div style={{
        width: 64, height: 64, borderRadius: 10,
        background: C.purpleLight, flexShrink: 0,
        overflow: "hidden", position: "relative",
      }}>
        {result.thumbnail
          ? <img src={result.thumbnail} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} onError={e => { e.target.style.display = "none"; }} />
          : <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {result.isAudio ? <Music size={22} color={C.purple} /> : <Video size={22} color={C.purple} />}
            </div>
        }
      </div>

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 13, fontWeight: 600, color: C.text,
          whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
          marginBottom: 3,
        }}>{result.title}</div>
        <div style={{ fontSize: 12, color: C.textMuted, marginBottom: 6 }}>
          {result.uploader}
          {result.duration && <span style={{ marginLeft: 8, color: C.textSec }}>• {result.duration}</span>}
          {result.uploadDate && <span style={{ marginLeft: 8, color: C.textSec }}>• {result.uploadDate}</span>}
        </div>
        <span style={{
          fontSize: 10, fontWeight: 700,
          background: ps.bg, color: ps.color,
          padding: "2px 8px", borderRadius: 5,
        }}>{ps.label}</span>
      </div>

      {/* Actions */}
      <div style={{ display: "flex", gap: 10, flexShrink: 0, alignItems: "center" }}>
        
        {/* External Link button */}
        <button
          onClick={() => window.api.openExternal(result.url)}
          title="Open original source in browser"
          style={{
            width: 36, height: 36, borderRadius: 18,
            border: "1px solid " + C.borderLight,
            background: "var(--bg-white)", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            color: C.textMuted,
            transition: "all 0.2s",
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = "var(--bg-f9fafb)";
            e.currentTarget.style.color = C.text;
            e.currentTarget.style.transform = "scale(1.05)";
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = "var(--bg-white)";
            e.currentTarget.style.color = C.textMuted;
            e.currentTarget.style.transform = "scale(1)";
          }}
        >
          <ExternalLink size={15} strokeWidth={2.2} />
        </button>

        {/* Play button */}
        <button
          onClick={onPlay}
          title="Play in Mini Player"
          style={{
            width: 36, height: 36, borderRadius: 18,
            background: ps.bg + "1A",
            color: ps.bg,
            border: "none", cursor: "pointer",
            display: "flex", alignItems: "center", justifyContent: "center",
            transition: "all 0.2s",
          }}
          onMouseEnter={e => {
            e.currentTarget.style.background = ps.bg;
            e.currentTarget.style.color = "var(--bg-white)";
            e.currentTarget.style.transform = "scale(1.05)";
            e.currentTarget.style.boxShadow = "0 4px 12px " + ps.bg + "60";
          }}
          onMouseLeave={e => {
            e.currentTarget.style.background = ps.bg + "1A";
            e.currentTarget.style.color = ps.bg;
            e.currentTarget.style.transform = "scale(1)";
            e.currentTarget.style.boxShadow = "none";
          }}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style={{ marginLeft: 2 }}>
            <polygon points="5,3 19,12 5,21" />
          </svg>
        </button>

        {/* Download button */}
        <button
          onClick={onDownload}
          disabled={isDownloading || isDone}
          title="Download"
          style={{
            padding: "0 20px", height: 36, borderRadius: 18,
            background: btnBg, color: btnColor,
            border: "none",
            cursor: isDownloading || isDone ? "default" : "pointer",
            fontSize: 13, fontWeight: 700,
            display: "flex", alignItems: "center", gap: 8,
            fontFamily: font,
            transition: "all 0.3s",
            minWidth: 130,
            justifyContent: "center",
            boxShadow: isDownloading || isDone ? "none" : "0 4px 14px " + C.purple + "40",
          }}
          onMouseEnter={e => { 
            if (!isDownloading && !isDone) {
              e.currentTarget.style.transform = "translateY(-1px)";
              e.currentTarget.style.boxShadow = "0 6px 16px " + C.purple + "60";
            }
          }}
          onMouseLeave={e => {
            if (!isDownloading && !isDone) {
              e.currentTarget.style.transform = "translateY(0)";
              e.currentTarget.style.boxShadow = "0 4px 14px " + C.purple + "40";
            }
          }}
        >
          {isDone ? (
            <>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                   stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12"/>
              </svg>
              Done!
            </>
          ) : isDownloading ? (
            <>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none"
                   stroke="currentColor" strokeWidth="2.5"
                   style={{ animation: "spin 0.8s linear infinite", flexShrink: 0 }}>
                <path d="M21 12a9 9 0 1 1-6.219-8.56"/>
              </svg>
              Mendownload...
            </>
          ) : (
            <><Download size={15} strokeWidth={2.5} /> Download</>
          )}
        </button>
      </div>
    </div>
  );
}
