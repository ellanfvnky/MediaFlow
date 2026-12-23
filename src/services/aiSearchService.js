/**
 * aiSearchService.js
 * Handles AI query enhancement (Gemini) + yt-dlp search.
 * Additive only — does NOT touch existing downloader system.
 */

// ── Gemini AI Enhancement ─────────────────────────────────────────────────────

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent";

/**
 * Enhance a user query using Gemini AI.
 * Falls back to original query if anything fails.
 * @param {string} query
 * @param {string} apiKey
 * @returns {Promise<{ enhanced: string, wasEnhanced: boolean }>}
 */
export async function enhanceQuery(query, apiKey) {
  if (!apiKey || !query.trim()) return { enhanced: query, wasEnhanced: false };

  try {
    const res = await fetch(`${GEMINI_API_URL}?key=${apiKey}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `You are a search query optimizer for a media converter app.
The user wants to find music or video content.
Enhance their search query to be more effective for yt-dlp search (YouTube, SoundCloud, etc).

Rules:
- Keep the same language intent
- If the user is searching for a song (and not explicitly asking for a live cover or music video), append the word "Topic" or "Official Audio" to prioritize the official YouTube Music topic channel release.
- Keep it concise (max 8 words)
- Return ONLY the enhanced query, nothing else, no explanation

User query: "${query}"`,
          }],
        }],
        generationConfig: { temperature: 0.3, maxOutputTokens: 50 },
      }),
    });

    if (!res.ok) throw new Error("Gemini API error");
    const data = await res.json();
    const enhanced = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();

    if (!enhanced || enhanced.length < 2) throw new Error("Empty response");
    return { enhanced, wasEnhanced: true };
  } catch {
    return { enhanced: query, wasEnhanced: false };
  }
}

// ── yt-dlp Search ─────────────────────────────────────────────────────────────

const PLATFORM_PREFIX = {
  youtube:    (q) => `ytsearch50:${q}`,
  soundcloud: (q) => `scsearch30:${q}`,
  all:        (q) => `ytsearch50:${q}`,
};

/**
 * Run yt-dlp search via existing Electron IPC bridge.
 * Uses window.electronAPI.ytdlpSearch (adjust to your actual IPC channel name).
 * @param {string} query  - already enhanced query
 * @param {string} platform - "youtube" | "soundcloud" | "all"
 * @returns {Promise<SearchResult[]>}
 */
export async function searchWithYtdlp(query, platform = "all") {
  const prefix = PLATFORM_PREFIX[platform] || PLATFORM_PREFIX.all;
  const searchQuery = prefix(query);

  // Use existing IPC bridge via window.api (defined in preload.js)
  const raw = await window.api.ytdlpSearch(searchQuery);

  return parseResults(raw, platform);
}

/**
 * Parse raw yt-dlp JSON entries into clean SearchResult objects.
 */
function parseResults(entries, platform) {
  if (!Array.isArray(entries)) return [];

  return entries
    .filter(e => e && e.id && e.title)
    .map(e => ({
      id:         e.id,
      title:      e.title || "Unknown Title",
      uploader:   e.uploader || e.channel || e.artist || "Unknown",
      duration:   e.duration ? formatDuration(e.duration) : null,
      durationSec: e.duration || 0,
      thumbnail:  e.thumbnail || e.thumbnails?.[0]?.url || null,
      url:        e.webpage_url || e.url,
      platform:   detectPlatform(e.webpage_url || "", platform),
      viewCount:  e.view_count || null,
      uploadDate: e.upload_date ? formatDate(e.upload_date) : null,
      isAudio:    e.ext === "mp3" || (e.acodec && e.vcodec === "none"),
    }));
}

function formatDuration(sec) {
  if (!sec) return null;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function formatDate(raw) {
  if (!raw || raw.length !== 8) return null;
  return `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}`;
}

function detectPlatform(url, fallback) {
  if (url.includes("youtube.com") || url.includes("youtu.be")) return "youtube";
  if (url.includes("soundcloud.com")) return "soundcloud";
  return fallback;
}

// ── Result cache ──────────────────────────────────────────────────────────────

const cache = new Map();
const CACHE_TTL = 5 * 60 * 1000; // 5 minutes

export function getCached(key) {
  const entry = cache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.ts > CACHE_TTL) { cache.delete(key); return null; }
  return entry.data;
}

export function setCache(key, data) {
  cache.set(key, { data, ts: Date.now() });
}

export function makeCacheKey(query, platform) {
  return `${platform}::${query.toLowerCase().trim()}`;
}