import React, { useEffect, useMemo, useState } from 'react';
import { getUsers, banUser, unbanUser } from '../../api/adminApi';
import { Search, Ban, CheckCircle } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

const AdminUsers = () => {
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const { t } = useLanguage();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query), 400);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    let mounted = true;
    const run = async () => {
      try {
        setLoading(true);
        const res = await getUsers(debounced, 1, 50);
        if (!mounted) return;
        const data = res?.data || res;
        setUsers(data?.users || data || []);
      } catch {
        setError('Errore nel caricamento degli utenti');
      } finally {
        setLoading(false);
      }
    };
    run();
    return () => {
      mounted = false;
    };
  }, [debounced]);

  const onBanToggle = async (u) => {
    try {
      const optimistic = users.map((x) => (x._id === u._id ? { ...x, banned: !u.banned } : x));
      setUsers(optimistic);
      if (u.banned) {
        await unbanUser(u._id);
      } else {
        await banUser(u._id);
      }
    } catch {
      setError('Azione fallita');
      // reload list on failure
      const res = await getUsers(debounced, 1, 50);
      const data = res?.data || res;
      setUsers(data?.users || data || []);
    }
  };

  const total = useMemo(() => users.length, [users]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
            size={16}
          />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('admin.users.searchPlaceholder')}
            className="w-full pl-9 pr-3 py-2 rounded-md bg-[var(--bg-card)] border border-[var(--border)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
          />
        </div>
        <div className="text-sm text-[var(--text-muted)]">Totale: {total}</div>
      </div>

      <div className="rounded-lg border border-[var(--border)] overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-[var(--bg-card)] text-[var(--text-muted)]">
            <tr>
              <th className="text-left px-4 py-2">Username</th>
              <th className="text-left px-4 py-2">Email</th>
              <th className="text-left px-4 py-2">Ruolo</th>
              <th className="text-left px-4 py-2">Stato</th>
              <th className="text-right px-4 py-2">Azioni</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[var(--border)]">
            {loading ? (
              <tr>
                <td colSpan="5" className="px-4 py-6 text-center">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                </td>
              </tr>
            ) : users.length ? (
              users.map((u) => (
                <tr key={u._id}>
                  <td className="px-4 py-2">{u.username}</td>
                  <td className="px-4 py-2">{u.email}</td>
                  <td className="px-4 py-2">{u.role}</td>
                  <td className="px-4 py-2">
                    {u.banned ? (
                      <span className="text-red-400">Bannato</span>
                    ) : (
                      <span className="text-green-400">Attivo</span>
                    )}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <button
                      onClick={() => onBanToggle(u)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border ${
                        u.banned
                          ? 'border-green-500 text-green-400 hover:bg-green-500/10'
                          : 'border-red-500 text-red-400 hover:bg-red-500/10'
                      }`}
                    >
                      {u.banned ? <CheckCircle size={16} /> : <Ban size={16} />}
                      {u.banned ? 'Annulla ban' : 'Banna'}
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="5" className="px-4 py-6 text-center text-[var(--text-muted)]">
                  Nessun utente trovato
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

export default AdminUsers;
