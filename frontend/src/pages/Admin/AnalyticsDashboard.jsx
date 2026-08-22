import { useState, useEffect } from 'react';
import client from '@/api/client';
import PropTypes from 'prop-types';

function MetricCard({ title, value, subtitle }) {
  return (
    <div
      style={{
        background: '#1a1a1a',
        border: '1px solid #333',
        borderRadius: 8,
        padding: 20,
        minWidth: 'min(100%, 160px)',
        flex: '1 1 160px',
      }}
    >
      <div style={{ color: '#888', fontSize: 12 }}>{title}</div>
      <div style={{ color: '#fff', fontSize: 32, fontWeight: 700 }}>{value}</div>
      {subtitle && <div style={{ color: '#555', fontSize: 11 }}>{subtitle}</div>}
    </div>
  );
}

MetricCard.propTypes = {
  title: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
  subtitle: PropTypes.string,
};

export default function AnalyticsDashboard() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      client.get('/admin/analytics/dau').then((r) => r.data),
      client
        .get('/admin/analytics/events?name=user_signup&from=2026-01-01&to=2099-01-01')
        .then((r) => r.data),
      client
        .get('/admin/analytics/events?name=post_created&from=2026-01-01&to=2099-01-01')
        .then((r) => r.data),
    ])
      .then(([dau, signups, posts]) => setStats({ dau, signups, posts }))
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div style={{ color: '#fff', padding: '24px 16px' }}>Caricamento...</div>;
  if (!stats)
    return <div style={{ color: '#f00', padding: '24px 16px' }}>Errore caricamento stats</div>;

  const todayDau = stats.dau?.at(-1)?.dau ?? 0;

  return (
    <div style={{ padding: '24px 16px', color: '#fff' }}>
      <h1 style={{ marginBottom: 24 }}>Analytics Dashboard</h1>
      <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
        <MetricCard title="DAU Oggi" value={todayDau} subtitle="Utenti attivi oggi" />
        <MetricCard title="Signup Totali" value={stats.signups?.count ?? 0} />
        <MetricCard title="Post Creati" value={stats.posts?.count ?? 0} />
      </div>
      <h2 style={{ marginTop: 32, marginBottom: 16 }}>DAU ultimi 30 giorni</h2>
      <div
        style={{ display: 'flex', alignItems: 'flex-end', gap: 4, height: 120, overflowX: 'auto' }}
      >
        {(stats.dau || []).slice(-30).map((d) => (
          <div
            key={d.date}
            title={`${d.date}: ${d.dau}`}
            style={{
              flex: 1,
              minWidth: 8,
              background: '#6366f1',
              height: `${Math.max(4, (d.dau / (Math.max(...stats.dau.map((x) => x.dau)) || 1)) * 100)}%`,
              borderRadius: 2,
            }}
          />
        ))}
      </div>
    </div>
  );
}
