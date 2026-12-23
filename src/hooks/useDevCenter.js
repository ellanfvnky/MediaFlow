import { useState, useEffect, useCallback } from 'react';

const api = window.devAPI;

/**
 * useDevCenter — master hook for MediaFlowDevCenter.jsx.
 * Replaces all local state with IPC-backed state.
 * The UI layer stays untouched; only data + handlers change.
 */
export function useDevCenter() {
  // ── State ──────────────────────────────────────────────────────────────
  const [maintenanceMode, _setMaintenance]  = useState(false);
  const [globalAnn,       _setGlobalAnn]    = useState(false);
  const [mainMsg,         setMainMsg]        = useState('MediaFlow sedang dalam pemeliharaan sistem.\n\nTerima kasih atas pengertianmu! 💜');
  const [annMsg,          setAnnMsg]         = useState('Peningkatan kecepatan download, UI baru, dan perbaikan bug.');
  const [returnTime,      setReturnTime]     = useState('');
  const [flags,           _setFlags]         = useState({
    smartQueue: true, newUI: true, experimentalDownloader: false,
    aiSearch: false, betaPlayer: true, advancedLogs: true,
  });
  const [remoteConfig,    setRemoteConfigRaw]= useState('{}');
  const [forceUpdate,     _setForceUpdate]   = useState(false);
  const [updateChannel,   setUpdateChannel]  = useState('stable');
  const [minVersion,      setMinVersion]     = useState('1.0.0');
  const [isLoading,       setIsLoading]      = useState(false);
  const [toast,           setToast]          = useState(null);   // { msg, type }
  const [disabledPlatforms, setDisabledPlatforms] = useState({ youtube: false, tiktok: false, soundcloud: false });

  // ── Toast helper ───────────────────────────────────────────────────────
  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3000);
  }, []);

  // ── Helper: ekstrak state dari maintenance (bisa boolean atau object) ─
  const parseMaintenance = (m) => ({
    enabled:    typeof m === 'object' ? m?.enabled === true : m === true,
    message:    typeof m === 'object' ? m?.message    || '' : '',
    returnTime: typeof m === 'object' ? m?.returnTime || '' : '',
  });

  // ── Hydrate from remote config on mount ───────────────────────────────
  useEffect(() => {
    if (!api) return;
    api.fetchRemoteConfig().then(({ config }) => {
      if (!config) return;
      const maint = parseMaintenance(config.maintenance);
      _setMaintenance(maint.enabled);
      setMainMsg(maint.message   || config.message    || mainMsg);
      setReturnTime(maint.returnTime || config.returnTime || '');
      _setGlobalAnn(config.announcementEnabled   ?? false);
      setAnnMsg(config.announcement              ?? annMsg);
      _setFlags(prev => ({ ...prev, ...(config.featureFlags || {}) }));
      setMinVersion(config.minVersion            ?? '1.0.0');
      _setForceUpdate(config.forceUpdate         ?? false);
      setUpdateChannel(config.updateChannel      ?? 'stable');
      setRemoteConfigRaw(JSON.stringify(config, null, 2));
      if (config.disabledPlatforms) setDisabledPlatforms(config.disabledPlatforms);
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ── Listen for config pushes from main ────────────────────────────────
  useEffect(() => {
    if (!api?.onConfigUpdate) return;
    return api.onConfigUpdate((cfg) => {
      const maint = parseMaintenance(cfg.maintenance);
      _setMaintenance(maint.enabled);
      setMainMsg(maint.message   || cfg.message    || '');
      setReturnTime(maint.returnTime || cfg.returnTime || '');
      _setGlobalAnn(cfg.announcementEnabled   ?? false);
      setAnnMsg(cfg.announcement              ?? '');
      _setFlags(prev => ({ ...prev, ...(cfg.featureFlags || {}) }));
      setRemoteConfigRaw(JSON.stringify(cfg, null, 2));
      if (cfg.disabledPlatforms) setDisabledPlatforms(cfg.disabledPlatforms);
    });
  }, []);

  // ── Actions ───────────────────────────────────────────────────────────

  /** Toggle + IPC (used by DashboardPage toggle) */
  const setMaintenanceMode = useCallback(async (val) => {
    _setMaintenance(val);
    if (api) await api.toggleMaintenance(val, mainMsg, returnTime);
  }, [mainMsg, returnTime]);

  /** Save button in MaintenancePage */
  const saveMaintenance = useCallback(async () => {
    if (!api) return;
    setIsLoading(true);
    await api.toggleMaintenance(maintenanceMode, mainMsg, returnTime);
    showToast('Perubahan maintenance disimpan');
    setIsLoading(false);
  }, [maintenanceMode, mainMsg, returnTime, showToast]);

  /** Toggle global announcement */
  const setGlobalAnn = useCallback(async (val) => {
    _setGlobalAnn(val);
    if (api) await api.sendAnnouncement(annMsg, val);
  }, [annMsg]);

  /** Broadcast announcement */
  const sendAnnouncement = useCallback(async () => {
    if (!api) return;
    setIsLoading(true);
    await api.sendAnnouncement(annMsg, globalAnn);
    showToast('Pengumuman dikirim ke semua user 🎉');
    setIsLoading(false);
  }, [annMsg, globalAnn, showToast]);

  /** Feature flags toggle */
  const setFlags = useCallback(async (newFlags) => {
    _setFlags(newFlags);
    if (api) await api.saveFeatureFlags(newFlags);
  }, []);

  /** Save from JSON editor */
  const saveRemoteConfig = useCallback(async () => {
    if (!api) return;
    setIsLoading(true);
    const res = await api.saveRemoteConfig(remoteConfig);
    showToast(res.success ? 'Config disimpan ✓' : `Error: ${res.error}`, res.success ? 'success' : 'error');
    setIsLoading(false);
  }, [remoteConfig, showToast]);

  const fetchRemoteConfig = useCallback(async () => {
    if (!api) return;
    setIsLoading(true);
    const res = await api.fetchRemoteConfig();
    if (res.success) {
      setRemoteConfigRaw(JSON.stringify(res.config, null, 2));
      showToast('Config berhasil di-fetch dari remote');
    } else {
      showToast(`Fetch gagal: ${res.error}`, 'error');
    }
    setIsLoading(false);
  }, [showToast]);

  const refreshConfig = useCallback(async () => {
    if (!api) return;
    setIsLoading(true);
    const res = await api.refreshConfig();
    showToast(res.success ? 'Config di-refresh ✓' : 'Refresh gagal', res.success ? 'success' : 'error');
    setIsLoading(false);
  }, [showToast]);

  /** Save from UpdateControlPage */
  const saveUpdateControl = useCallback(async () => {
    if (!api) return;
    setIsLoading(true);
    await api.saveUpdateControl({ minVersion, updateChannel, forceUpdate });
    showToast('Update control disimpan ✓');
    setIsLoading(false);
  }, [minVersion, updateChannel, forceUpdate, showToast]);

  const setForceUpdate = useCallback((val) => { _setForceUpdate(val); }, []);

  // Quick actions (DashboardPage)
  const clearCache = useCallback(async () => {
    if (!api) return;
    setIsLoading(true);
    const res = await api.clearCache();
    showToast(res.success ? 'Cache berhasil dibersihkan ✓' : `Error: ${res.error}`, res.success ? 'success' : 'error');
    setIsLoading(false);
  }, [showToast]);

  const restartApp = useCallback(async () => {
    if (api) await api.restartApp();
  }, []);

  const disableDownloads = useCallback(async (platforms) => {
    if (!api) return;
    const anyDisabled = Object.values(platforms).some(Boolean);
    await api.disableDownloads(anyDisabled, platforms);
    setDisabledPlatforms(platforms);
    const disabledList = Object.entries(platforms).filter(([,v]) => v).map(([k]) => k);
    if (disabledList.length === 0) showToast('Semua platform download diaktifkan ✓');
    else if (disabledList.length === 3) showToast('Semua platform download dinonaktifkan');
    else showToast(`Download dinonaktifkan: ${disabledList.join(', ')}`);
  }, [showToast]);

  // ── Exposed API ────────────────────────────────────────────────────────
  return {
    // state
    maintenanceMode,  setMaintenanceMode,
    globalAnn,        setGlobalAnn,
    mainMsg,          setMainMsg,
    annMsg,           setAnnMsg,
    returnTime,       setReturnTime,
    flags,            setFlags,
    remoteConfig,     setRemoteConfig: setRemoteConfigRaw,
    forceUpdate,      setForceUpdate,
    updateChannel,    setUpdateChannel,
    minVersion,       setMinVersion,
    isLoading,
    toast,
    // actions
    saveMaintenance,
    sendAnnouncement,
    saveRemoteConfig,
    fetchRemoteConfig,
    refreshConfig,
    saveUpdateControl,
    clearCache,
    restartApp,
    disableDownloads,
    disabledPlatforms,
  };
}