/**
 * useAISearch.js
 * Custom hook for AI Search feature.
 * Handles: debounce, AI enhancement, yt-dlp search, caching, state.
 */
import { useState, useRef, useCallback } from "react";
import {
  enhanceQuery,
  searchWithYtdlp,
  getCached,
  setCache,
  makeCacheKey,
} from "../services/aiSearchService";

const DEBOUNCE_MS = 400;

/**
 * @param {object} opts
 * @param {string} opts.geminiApiKey  - Gemini API key (from settings/config)
 * @param {boolean} opts.aiEnabled   - whether AI enhancement is on
 */
export function useAISearch({ geminiApiKey = "", aiEnabled = true } = {}) {
  const [query,        setQuery]        = useState("");
  const [platform,     setPlatform]     = useState("all");
  const [topicMode,    setTopicMode]    = useState(localStorage.getItem('mf_topic_mode') === 'false' ? false : true);
  const [results,      setResults]      = useState([]);
  const [status,       setStatus]       = useState("idle"); // idle | enhancing | searching | done | error
  const [enhancedQuery, setEnhancedQuery] = useState("");
  const [wasEnhanced,  setWasEnhanced]  = useState(false);
  const [error,        setError]        = useState(null);

  const debounceRef  = useRef(null);
  const lastSearchRef = useRef("");

  const runSearch = useCallback(async (rawQuery, activePlatform, isTopicMode) => {
    const trimmed = rawQuery.trim();
    if (!trimmed) { setResults([]); setStatus("idle"); return; }

    // Deduplication key
    const dedupKey = `${activePlatform}::${isTopicMode}::${trimmed}`;
    if (dedupKey === lastSearchRef.current && status === "done") return;
    lastSearchRef.current = dedupKey;

    setError(null);

    // ── Step 1: AI Enhancement ──────────────────────────────────────────────
    let finalQuery = trimmed;
    if (aiEnabled && geminiApiKey) {
      setStatus("enhancing");
      const { enhanced, wasEnhanced: didEnhance } = await enhanceQuery(trimmed, geminiApiKey);
      finalQuery = enhanced;
      setEnhancedQuery(enhanced);
      setWasEnhanced(didEnhance);
    } else {
      setEnhancedQuery("");
      setWasEnhanced(false);
    }

    // Step 2: Append Topic if enabled
    let searchString = finalQuery;
    if (isTopicMode && (activePlatform === "youtube" || activePlatform === "all")) {
      searchString = `${finalQuery} Topic`;
    }

    // ── Step 3: Check cache ─────────────────────────────────────────────────
    const cacheKey = makeCacheKey(searchString, activePlatform);
    const cached = getCached(cacheKey);
    if (cached) {
      setResults(cached);
      setStatus("done");
      return;
    }

    // ── Step 4: yt-dlp search ───────────────────────────────────────────────
    setStatus("searching");
    try {
      const data = await searchWithYtdlp(searchString, activePlatform);
      setCache(cacheKey, data);
      setResults(data);
      setStatus("done");
    } catch (err) {
      console.error("[AISearch] yt-dlp error:", err);
      setError("Search failed. Try again.");
      setResults([]);
      setStatus("error");
    }
  }, [aiEnabled, geminiApiKey, status]);

  /** Called when user types — debounced */
  const handleQueryChange = useCallback((val) => {
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!val.trim()) { setResults([]); setStatus("idle"); return; }
    debounceRef.current = setTimeout(() => runSearch(val, platform, topicMode), DEBOUNCE_MS);
  }, [platform, topicMode, runSearch]);

  /** Called when user presses Search button or Enter */
  const handleSearch = useCallback(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    runSearch(query, platform, topicMode);
  }, [query, platform, topicMode, runSearch]);

  /** Called when platform filter changes */
  const handlePlatformChange = useCallback((p) => {
    setPlatform(p);
    lastSearchRef.current = ""; // reset dedup so search re-runs
    if (query.trim()) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      runSearch(query, p, topicMode);
    }
  }, [query, topicMode, runSearch]);
  
  /** Called when Topic mode toggled */
  const handleTopicModeChange = useCallback((enabled) => {
    setTopicMode(enabled);
    localStorage.setItem('mf_topic_mode', enabled);
    lastSearchRef.current = ""; // reset dedup so search re-runs
    if (query.trim()) {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      runSearch(query, platform, enabled);
    }
  }, [query, platform, runSearch]);

  const clearSearch = useCallback(() => {
    setQuery("");
    setResults([]);
    setStatus("idle");
    setEnhancedQuery("");
    setWasEnhanced(false);
    setError(null);
    lastSearchRef.current = "";
  }, []);

  return {
    // state
    query, platform, topicMode, results, status, enhancedQuery, wasEnhanced, error,
    isLoading: status === "enhancing" || status === "searching",
    isEmpty: status === "done" && results.length === 0,
    // actions
    handleQueryChange,
    handleSearch,
    handlePlatformChange,
    handleTopicModeChange,
    clearSearch,
  };
}