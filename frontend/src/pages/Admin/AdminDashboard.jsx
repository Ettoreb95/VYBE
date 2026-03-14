import React, { useEffect, useMemo, useState } from 'react';
import { Users, UserPlus, FileText, AlertTriangle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { getAdminStats, getRecentReports } from '../../api/adminApi';
import PropTypes from 'prop-types';
import { useFormatters } from '../../hooks/useFormatters';

const StatCard = ({ icon: Icon, label, value }) => (
  <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--bg-card)]">
    <div className="flex items-center justify-between">
      <div className="text-sm text-[var(--text-muted)]">{label}</div>
      <Icon className="text-[var(--accent)]" size={18} />
    </div>
    <div className="text-2xl font-semibold mt-1">{value ?? '—'}</div>
  </div>
);

// Lightweight SVG line chart (no external deps)
const MiniLineChart = ({ data }) => {
  const points = useMemo(() => {
    if (!data?.length) return '';
    const w = 320;
    const h = 120;
    const padding = 8;
    const maxY = Math.max(...data.map((d) => d.count), 1);
    const stepX = (w - padding * 2) / (data.length - 1);
    return data
      .map((d, i) => {
        const x = padding + i * stepX;
        const y = h - padding - (d.count / maxY) * (h - padding * 2);
        return `${x},${y}`;
      })
      .join(' ');
  }, [data]);

  return (
    <svg width="100%" height="120" viewBox="0 0 320 120" className="overflow-visible">
      <polyline fill="none" stroke="var(--accent)" strokeWidth="2" points={points} />
      {data?.map((d, i) => {
        const w = 320;
        const h = 120;
        const padding = 8;
        const maxY = Math.max(...data.map((dd) => dd.count), 1);
        const stepX = (w - padding * 2) / (data.length - 1);
        const cx = padding + i * stepX;
        const cy = h - padding - (d.count / maxY) * (h - padding * 2);
        return <circle key={i} cx={cx} cy={cy} r="3" fill="var(--accent)" />;
      })}
    </svg>
  );
};

const AdminDashboard = () => {
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState(null);
  const [recentReports, setRecentReports] = useState([]);
  const [error, setError] = useState(null);
  const formatters = useFormatters();

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      try {
        setLoading(true);
        const [s, rr] = await Promise.all([getAdminStats(), getRecentReports(5)]);
        if (!mounted) return;
        setStats(s?.data || s); // support { success, data } or plain
        setRecentReports(rr?.data || rr || []);
      } catch {
        setError('Impossibile caricare le statistiche');
      } finally {
        setLoading(false);
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, []);

  const last7 = stats?.usersLast7Days || [];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Utenti totali" value={stats?.totals?.usersTotal} />
        <StatCard icon={UserPlus} label="Nuovi oggi" value={stats?.totals?.newUsersToday} />
        <StatCard icon={FileText} label="Post oggi" value={stats?.totals?.postsToday} />
        <StatCard
          icon={AlertTriangle}
          label="Report pendenti"
          value={stats?.totals?.pendingReports}
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-4 rounded-lg border border-[var(--border)] bg-[var(--bg-card)]">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">Nuovi utenti (ultimi 7 giorni)</h2>
          </div>
          {loading ? (
            <div className="h-32 flex items-center justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
            </div>
          ) : last7?.length ? (
            <MiniLineChart data={last7} />
          ) : (
            <div className="text-sm text-[var(--text-muted)]">Nessun dato</div>
          )}
        </div>

        <div className="p-4 rounded-lg border border-[var(--border)] bg-[var(--bg-card)]">
          <div className="flex items-center justify-between mb-2">
            <h2 className="font-semibold">Report recenti</h2>
            <Link to="/admin/reports" className="text-[var(--accent)] text-sm">
              Vedi tutti
            </Link>
          </div>
          <div className="divide-y divide-[var(--border)]">
            {(recentReports || []).slice(0, 5).map((r) => (
              <Link
                key={r._id || r.id}
                to={`/thread/${r?.post?.id || r?.postId || ''}`}
                className="block py-2 hover:bg-white/5 rounded"
              >
                <div className="text-sm font-medium">{r?.reason || 'Segnalazione'}</div>
                <div className="text-xs text-[var(--text-muted)]">
                  {formatters.date(r?.createdAt || Date.now(), {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  })}
                </div>
              </Link>
            ))}
            {!loading && (!recentReports || recentReports.length === 0) && (
              <div className="text-sm text-[var(--text-muted)] py-2">Nessun report recente</div>
            )}
          </div>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded border border-[var(--border)] bg-red-500/10 text-red-300 text-sm">
          {error}
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;

StatCard.propTypes = {
  icon: PropTypes.any,
  label: PropTypes.string,
  value: PropTypes.any,
};

MiniLineChart.propTypes = {
  data: PropTypes.any,
};
