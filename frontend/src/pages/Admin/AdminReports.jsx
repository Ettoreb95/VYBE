import React, { useEffect, useState } from 'react';
import { getPendingReports, resolveReport } from '../../api/adminApi';
import { AlertTriangle, Check, X } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useFormatters } from '../../hooks/useFormatters';

const AdminReports = () => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const formatters = useFormatters();

  const load = async () => {
    try {
      setLoading(true);
      const res = await getPendingReports(1, 50);
      const data = res?.data || res;
      setReports(data?.reports || data || []);
    } catch {
      setError('Errore nel caricamento dei report');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onResolve = async (r, action = 'resolve') => {
    try {
      await resolveReport(r._id || r.id, action);
      setReports((prev) => prev.filter((x) => (x._id || x.id) !== (r._id || r.id)));
    } catch {
      setError('Impossibile risolvere il report');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">Report pendenti</h2>
        <button
          onClick={load}
          className="text-sm px-3 py-1.5 rounded-md border border-[var(--border)] hover:bg-white/5"
        >
          Aggiorna
        </button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
        <table className="min-w-[640px] w-full text-sm">
          <thead className="bg-[var(--bg-card)] text-[var(--text-muted)]">
            <tr>
              <th className="text-left px-4 py-2">Segnalazione</th>
              <th className="text-left px-4 py-2">Target</th>
              <th className="text-left px-4 py-2">Data</th>
              <th className="text-right px-4 py-2">Azioni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {loading ? (
              <tr>
                <td colSpan="4" className="px-4 py-6 text-center">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                </td>
              </tr>
            ) : reports.length ? (
              reports.map((r) => (
                <tr key={r._id || r.id}>
                  <td className="px-4 py-2">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="text-[var(--accent)]" size={16} />
                      <span className="font-medium">{r?.reason || 'Segnalazione'}</span>
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    {r?.post ? (
                      <Link
                        className="text-[var(--accent)]"
                        to={`/thread/${r.post.id || r.postId}`}
                      >
                        Post #{r.post.id || r.postId}
                      </Link>
                    ) : r?.user ? (
                      <span>Utente {r.user.username || r.userId}</span>
                    ) : (
                      <span className="text-[var(--text-muted)]">N/D</span>
                    )}
                  </td>
                  <td className="px-4 py-2">
                    {formatters.date(r?.createdAt || Date.now(), {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <div className="inline-flex items-center gap-2 whitespace-nowrap">
                      <button
                        onClick={() => onResolve(r, 'resolve')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-green-500 text-green-400 hover:bg-green-500/10"
                      >
                        <Check size={16} /> Risolvi
                      </button>
                      <button
                        onClick={() => onResolve(r, 'dismiss')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[var(--border)] hover:bg-white/5"
                      >
                        <X size={16} /> Ignora
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="4" className="px-4 py-6 text-center text-[var(--text-muted)]">
                  Nessun report pendente
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {error && (
        <div className="p-3 rounded border border-[var(--border)] bg-red-500/10 text-red-300 text-sm">
          {error}
        </div>
      )}
    </div>
  );
};

export default AdminReports;
