import React, { useEffect, useState } from 'react';
import { getAdminPosts, deletePost } from '../../api/adminApi';
import { Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useFormatters } from '../../hooks/useFormatters';
import { useLanguage } from '../../contexts/LanguageContext';

const AdminPosts = () => {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const formatters = useFormatters();
  const { t } = useLanguage();

  useEffect(() => {
    const t = setTimeout(() => setDebounced(q), 400);
    return () => clearTimeout(t);
  }, [q]);

  const load = async () => {
    try {
      setLoading(true);
      const res = await getAdminPosts(debounced, 1, 50);
      const data = res?.data || res;
      setPosts(data?.posts || data || []);
    } catch {
      setError('Errore nel caricamento dei post');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const onDelete = async (id) => {
    if (!confirm('Confermi l’eliminazione del post?')) return;
    try {
      await deletePost(id);
      setPosts((prev) => prev.filter((p) => (p._id || p.id) !== id));
    } catch {
      setError('Impossibile eliminare il post');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('admin.posts.searchPlaceholder')}
          className="flex-1 px-3 py-2 rounded-md bg-[var(--bg-card)] border border-[var(--border)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)]"
        />
        <button
          onClick={load}
          className="text-sm px-3 py-1.5 rounded-md border border-[var(--border)] hover:bg-white/5"
        >
          Aggiorna
        </button>
      </div>
      <div className="overflow-x-auto rounded-lg border border-[var(--border)]">
        <table className="min-w-[760px] w-full text-sm">
          <thead className="bg-[var(--bg-card)] text-[var(--text-muted)]">
            <tr>
              <th className="text-left px-4 py-2">Autore</th>
              <th className="text-left px-4 py-2">Contenuto</th>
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
            ) : posts.length ? (
              posts.map((p) => (
                <tr key={p._id || p.id}>
                  <td className="px-4 py-2">
                    <Link
                      className="text-[var(--accent)]"
                      to={`/profile/${p.author?.username || p.username}`}
                    >
                      {p.author?.username || p.username}
                    </Link>
                  </td>
                  <td className="max-w-[520px] px-4 py-2">
                    <div className="line-clamp-2 leading-relaxed">
                      {p.content || p.text || '(media/allegato)'}
                    </div>
                  </td>
                  <td className="px-4 py-2">
                    {formatters.date(p.createdAt || Date.now(), {
                      dateStyle: 'short',
                      timeStyle: 'short',
                    })}
                  </td>
                  <td className="px-4 py-2 text-right">
                    <button
                      onClick={() => onDelete(p._id || p.id)}
                      className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md border border-red-500 text-red-400 hover:bg-red-500/10"
                    >
                      <Trash2 size={16} /> Elimina
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="4" className="px-4 py-6 text-center text-[var(--text-muted)]">
                  Nessun post trovato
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

export default AdminPosts;
