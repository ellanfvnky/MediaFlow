/**
 * StatsBar – integrated bottom of right panel
 */
import { useI18n } from '../i18n/I18nContext'

export default function StatsBar({ stats }) {
  const { t } = useI18n()
  const items = [
    {
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#7C3AED" strokeWidth="2"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>,
      value: stats?.totalDownloads ?? 0,
      label: t('stat_downloads'),
      bg: 'var(--rgba-124-58-237-0_08)',
    },
    {
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#3B82F6" strokeWidth="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>,
      value: stats?.timeSaved ?? '0m',
      label: t('stat_time_saved'),
      bg: 'var(--rgba-59-130-246-0_08)',
    },
    {
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#6366F1" strokeWidth="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4.03 3 9 3s9-1.34 9-3V5"/><line x1="3" y1="12" x2="21" y2="12"/></svg>,
      value: stats?.totalSize ?? '0 MB',
      label: t('stat_total_size'),
      bg: 'var(--rgba-99-102-241-0_08)',
    },
    {
      icon: <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#10B981" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1" fill="#10B981"/></svg>,
      value: stats?.ping ?? '…',
      label: t('stat_ping'),
      bg: 'var(--rgba-16-185-129-0_08)',
    },
  ]

  return (
    <div className="stats-bar">
      {items.map((item, i) => (
        <div key={i} className="stats-bar-item">
          <div style={{
            width: 34, height: 34, borderRadius: 10,
            background: item.bg,
            display: 'flex', alignItems: 'center', justifyContent: 'center',
            flexShrink: 0,
          }}>
            {item.icon}
          </div>
          <div>
            <p style={{ fontSize: 16, fontWeight: 700, color: '#111827', lineHeight: 1.2, letterSpacing: '-0.01em' }}>
              {item.value}
            </p>
            <p style={{ fontSize: 10.5, color: 'var(--text-9ca3af)', marginTop: 1 }}>{item.label}</p>
          </div>
        </div>
      ))}
    </div>
  )
}