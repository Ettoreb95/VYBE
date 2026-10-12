import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useNavigate, useLocation } from 'react-router-dom';
import { Bookmark, Heart, MessageCircle, ChevronUp, ChevronDown, Search } from 'lucide-react';
import { getFavorites } from '../api/favoritesApi';
import { removePostFromFavorites } from '../redux/userSlice';
import { fetchBookmarks, toggleBookmark } from '../redux/bookmarksSlice';
import { useToast } from '../components/ToastProvider';
import { useFormatters } from '../hooks/useFormatters';
import { useLanguage } from '../contexts/LanguageContext';
import { getTopicById } from '../data/mockTopics';
import { getThreadById } from '../utils/mockExploreAlgorithms';

// --- COMPONENT STATE ---
const Favorites = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const { addToast } = useToast();
  const formatters = useFormatters();
  const { t } = useLanguage();
  const currentUserId = useSelector((state) => state.user?.currentUser?._id) || 'anon';
  const [favorites, setFavorites] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [sortBy, setSortBy] = useState('data'); // 'titolo' | 'topic' | 'data' | 'autore'
  const [sortDir, setSortDir] = useState('desc'); // 'asc' | 'desc'
  const [favoritesMode, setFavoritesMode] = useState('api'); // 'api' | 'local'
  const [topicFavoriteIds, setTopicFavoriteIds] = useState([]);
  const favoriteAvatarStyle = { width: '2.25rem', height: '2.25rem' };

  const loadLocalFavorites = useCallback(() => {
    const now = new Date().toISOString();

    try {
      const postFavsRaw = localStorage.getItem(`vybe_post_favs:${currentUserId}`);
      const previewFavsRaw = localStorage.getItem(`vybe_post_favs_preview:${currentUserId}`);
      const postFavs = postFavsRaw ? JSON.parse(postFavsRaw) : [];
      const previewFavs = previewFavsRaw ? JSON.parse(previewFavsRaw) : [];
      const mergedIds = [
        ...new Set([
          ...(Array.isArray(postFavs) ? postFavs : []),
          ...(Array.isArray(previewFavs) ? previewFavs : []),
        ]),
      ].filter((id) => typeof id === 'string' && id.trim());

      if (mergedIds.length === 0) {
        return [];
      }

      return mergedIds
        .map((id) => {
          const post = getThreadById(id);
          if (!post) return null;
          return {
            _id: `local-${id}`,
            post: {
              ...post,
              _id: post._id || id,
              author: post.author || { username: 'Guest', profileImage: null },
              likesCount: post.likesCount || 0,
              commentsCount: post.commentsCount || 0,
              createdAt: post.createdAt || now,
            },
            savedAt: now,
          };
        })
        .filter(Boolean);
    } catch (_err) {
      void _err;
      return [];
    }
  }, [currentUserId]);

  // Fetch Favorites
  useEffect(() => {
    // Fetch via Redux slice per aggiornare bookmarks state globale
    dispatch(fetchBookmarks());
    const fetchFavorites = async () => {
      setIsLoading(true);
      try {
        const data = await getFavorites();
        const sanitized = data.filter((f) => f.post);
        const localFavorites = loadLocalFavorites();
        // Filter out null posts (e.g. deleted posts)
        if (sanitized.length > 0 || localFavorites.length === 0) {
          setFavorites(sanitized);
          setFavoritesMode('api');
        } else {
          setFavorites(localFavorites);
          setFavoritesMode('local');
        }
        try {
          const ids = sanitized
            .filter((f) => f?.post?._id)
            .map((f) => f.post._id)
            .filter((v) => typeof v === 'string' && v.trim());
          localStorage.setItem(`vybe_post_favs:${currentUserId}`, JSON.stringify(ids));
        } catch (_err) {
          void _err;
        }
        setError(null);
      } catch (err) {
        const localFavorites = loadLocalFavorites();
        if (localFavorites.length > 0) {
          setFavorites(localFavorites);
          setFavoritesMode('local');
          setError(null);
        } else {
          console.error('Failed to fetch favorites', err);
          setError(t('favorites.errors.loadFailed'));
        }
      } finally {
        setIsLoading(false);
      }
    };

    fetchFavorites();
  }, [currentUserId, dispatch, loadLocalFavorites, t]);

  useEffect(() => {
    const syncLocalFavorites = () => {
      const localFavorites = loadLocalFavorites();
      if (localFavorites.length > 0) {
        setFavorites(localFavorites);
        setFavoritesMode('local');
        setError(null);
      } else if (favoritesMode === 'local') {
        setFavorites([]);
      }
    };

    window.addEventListener('vybe:favoritesChanged', syncLocalFavorites);
    window.addEventListener('storage', syncLocalFavorites);

    return () => {
      window.removeEventListener('vybe:favoritesChanged', syncLocalFavorites);
      window.removeEventListener('storage', syncLocalFavorites);
    };
  }, [favoritesMode, loadLocalFavorites]);

  useEffect(() => {
    const loadTopicFavs = () => {
      try {
        const raw = localStorage.getItem(`vybe_topic_favs:${currentUserId}`);
        const parsed = raw ? JSON.parse(raw) : [];
        if (!Array.isArray(parsed)) {
          setTopicFavoriteIds([]);
          return;
        }
        setTopicFavoriteIds(parsed.filter((v) => typeof v === 'string' && v.trim()));
      } catch (_err) {
        void _err;
        setTopicFavoriteIds([]);
      }
    };

    loadTopicFavs();
    window.addEventListener('vybe:favoritesChanged', loadTopicFavs);
    window.addEventListener('storage', loadTopicFavs);
    return () => {
      window.removeEventListener('vybe:favoritesChanged', loadTopicFavs);
      window.removeEventListener('storage', loadTopicFavs);
    };
  }, [currentUserId]);

  // Get search query from URL
  const searchParams = new URLSearchParams(location.search);
  const searchQuery = searchParams.get('q') || '';

  // Initialize filterText with URL query or default empty string
  const [filterText, setFilterText] = useState(searchQuery);

  const [isRemoving, setIsRemoving] = useState(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // Sync URL search param with filterText state
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('q') || '';
    if (q !== filterText) {
      setFilterText(q);
    }
  }, [location.search, filterText]);

  // Handle filter change: update URL which will trigger the effect above
  const handleFilterChange = (value) => {
    setFilterText(value); // Optimistic update

    const params = new URLSearchParams(location.search);
    if (value) {
      params.set('q', value);
    } else {
      params.delete('q');
    }

    // Use replace to avoid polluting history for every keystroke if typing fast
    // But for consistency with other pages, maybe push?
    // Let's use replace for filtering as per standard practice here
    navigate(`${location.pathname}?${params.toString()}`, { replace: true });
  };

  // --- STEP 5: SORT LOGIC (useMemo) ---
  const sorted = useMemo(() => {
    let filtered = [...favorites];

    // Filtro client-side
    if (filterText) {
      const lowerFilter = filterText.toLowerCase();
      filtered = filtered.filter(
        (f) =>
          (f.post.title || '').toLowerCase().includes(lowerFilter) ||
          f.post.content.toLowerCase().includes(lowerFilter) ||
          (f.post.author?.username || '').toLowerCase().includes(lowerFilter) ||
          (f.post.topic || '').toLowerCase().includes(lowerFilter),
      );
    }

    return filtered.sort((a, b) => {
      let valA, valB;
      if (sortBy === 'titolo') {
        valA = (a.post.title || a.post.content).slice(0, 60).toLowerCase();
        valB = (b.post.title || b.post.content).slice(0, 60).toLowerCase();
      } else if (sortBy === 'topic') {
        valA = (a.post.topic || '').toLowerCase();
        valB = (b.post.topic || '').toLowerCase();
      } else if (sortBy === 'autore') {
        valA = (a.post.author?.username || '').toLowerCase();
        valB = (b.post.author?.username || '').toLowerCase();
      } else {
        // 'data': sort per savedAt
        valA = a.savedAt;
        valB = b.savedAt;
      }

      // Per i campi testuali (tutti tranne 'data'), usiamo localeCompare per ordinamento alfabetico corretto
      if (sortBy !== 'data') {
        return sortDir === 'asc' ? valA.localeCompare(valB) : valB.localeCompare(valA);
      }

      // Per le date manteniamo la logica di confronto diretto
      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [favorites, sortBy, sortDir, filterText]);

  // --- STEP 6: REMOVE HANDLER ---
  const handleRemove = async (postId) => {
    setIsRemoving(postId);
    // Sync con bookmarksSlice Redux
    dispatch(toggleBookmark(postId));
    try {
      if (favoritesMode === 'local') {
        try {
          const rawPreview = localStorage.getItem(`vybe_post_favs_preview:${currentUserId}`);
          const parsedPreview = rawPreview ? JSON.parse(rawPreview) : [];
          const nextPreview = Array.isArray(parsedPreview)
            ? parsedPreview.filter((id) => String(id) !== String(postId))
            : [];
          localStorage.setItem(
            `vybe_post_favs_preview:${currentUserId}`,
            JSON.stringify(nextPreview),
          );

          const rawLocal = localStorage.getItem(`vybe_post_favs:${currentUserId}`);
          const parsedLocal = rawLocal ? JSON.parse(rawLocal) : [];
          const nextLocal = Array.isArray(parsedLocal)
            ? parsedLocal.filter((id) => String(id) !== String(postId))
            : [];
          localStorage.setItem(`vybe_post_favs:${currentUserId}`, JSON.stringify(nextLocal));
          window.dispatchEvent(new CustomEvent('vybe:favoritesChanged'));
        } catch (_err) {
          void _err;
        }
      } else {
        await dispatch(removePostFromFavorites(postId)).unwrap();
        try {
          const raw = localStorage.getItem(`vybe_post_favs:${currentUserId}`);
          const parsed = raw ? JSON.parse(raw) : [];
          const next = Array.isArray(parsed)
            ? parsed.filter((id) => String(id) !== String(postId))
            : [];
          localStorage.setItem(`vybe_post_favs:${currentUserId}`, JSON.stringify(next));
          window.dispatchEvent(new CustomEvent('vybe:favoritesChanged'));
        } catch (_err) {
          void _err;
        }
      }

      // Wait for animation
      setTimeout(() => {
        setFavorites((prev) => prev.filter((f) => f.post?._id !== postId));
        setIsRemoving(null);
        addToast(t('favorites.toast.removed'), 'success');
      }, 300);
    } catch (error) {
      console.error('Failed to remove favorite', error);
      setIsRemoving(null);
      addToast(t('favorites.toast.removeError'), 'error');
    }
  };

  const handleNavigate = (post) => {
    if (!post) return;
    if (favoritesMode === 'local' || location.pathname.startsWith('/preview-')) {
      navigate(`/preview-thread/${post._id}`);
    } else {
      navigate(`/thread/${post._id}`);
    }
  };

  const favoriteTopics = useMemo(() => {
    const list = topicFavoriteIds.map((id) => getTopicById(id)).filter(Boolean);
    return list;
  }, [topicFavoriteIds]);

  const removeTopicFavorite = (topicId) => {
    try {
      const raw = localStorage.getItem(`vybe_topic_favs:${currentUserId}`);
      const parsed = raw ? JSON.parse(raw) : [];
      const next = Array.isArray(parsed)
        ? parsed.filter((id) => String(id) !== String(topicId))
        : [];
      localStorage.setItem(`vybe_topic_favs:${currentUserId}`, JSON.stringify(next));
      setTopicFavoriteIds(next);
      window.dispatchEvent(new CustomEvent('vybe:favoritesChanged'));
    } catch (_err) {
      void _err;
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      {/* 【A】HEADER SEZIONE */}
      <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-2 px-4 md:px-0">
        {t('favorites.title')}
      </h1>
      <p className="text-sm text-[var(--text-muted)] mb-4 px-4 md:px-0">
        {t('favorites.savedCount', { count: sorted.length })}
      </p>

      {/* Barra di ricerca */}
      <div className="mb-4 px-4 md:px-0">
        <label className="sr-only" htmlFor="favorites-search">
          Cerca
        </label>
        <div className="glass-surface flex items-center gap-2 rounded-full border border-[var(--glass-border)] px-3 py-2.5 shadow-[var(--shadow-sm)] transition-all duration-200 focus-within:border-[var(--accent)] focus-within:shadow-[var(--shadow-hover)]">
          <Search className="h-4 w-4 flex-shrink-0 text-[var(--text-secondary)]" />
          <input
            id="favorites-search"
            type="search"
            value={filterText}
            onChange={(e) => handleFilterChange(e.target.value)}
            placeholder="Cerca titolo, autore o #…"
            className="w-full min-w-0 border-none bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
            autoComplete="off"
          />
          {filterText && (
            <button
              type="button"
              onClick={() => handleFilterChange('')}
              className="flex-shrink-0 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition-colors"
              aria-label="Cancella ricerca"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M18 6 6 18"></path>
                <path d="m6 6 12 12"></path>
              </svg>
            </button>
          )}
        </div>
      </div>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 px-4 md:px-0">
        <div className="relative">
          <button
            onClick={() => setIsMenuOpen(!isMenuOpen)}
            className="flex items-center gap-2 px-3 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-secondary)] hover:border-[var(--border-medium)] transition-colors"
          >
            <span>
              {t('favorites.sort.label')}:{' '}
              {t(
                `favorites.sort.values.${sortBy === 'titolo' ? 'title' : sortBy}`,
                undefined,
                sortBy,
              )}
            </span>
            <ChevronDown
              size={14}
              className={`transition-transform duration-200 ${isMenuOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {isMenuOpen && (
            <div className="absolute top-full left-0 mt-1 w-40 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-lg z-10 overflow-hidden py-1">
              {['titolo', 'topic', 'data', 'autore'].map((value) => (
                <button
                  key={value}
                  onClick={() => {
                    setSortBy(value);
                    setIsMenuOpen(false);
                  }}
                  className={`w-full text-left px-4 py-2 text-sm hover:bg-[var(--bg-hover)] transition-colors ${
                    sortBy === value
                      ? 'text-[var(--accent)] font-medium bg-[var(--accent-soft)]'
                      : 'text-[var(--text-secondary)]'
                  }`}
                >
                  {t(
                    `favorites.sort.values.${value === 'titolo' ? 'title' : value}`,
                    undefined,
                    value,
                  )}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={() => setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))}
          className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
          title={sortDir === 'asc' ? t('favorites.order.asc') : t('favorites.order.desc')}
        >
          {sortDir === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
        </button>
      </div>

      <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] overflow-hidden border border-[var(--border-subtle)] mx-4 md:mx-0">
        {error ? (
          <div className="p-8 text-center">
            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--error-soft)] mb-4">
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="w-8 h-8 text-[var(--error)]"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="12" y1="8" x2="12" y2="12"></line>
                <line x1="12" y1="16" x2="12.01" y2="16"></line>
              </svg>
            </div>
            <p className="text-[var(--error)] font-medium">{error}</p>
            <button
              onClick={() => window.location.reload()}
              className="mt-4 px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
            >
              {t('favorites.retry')}
            </button>
          </div>
        ) : isLoading ? (
          <div className="p-8 flex justify-center items-center">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
          </div>
        ) : sorted.length === 0 ? (
          filterText ? (
            <div className="p-8 text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--bg-base)] mb-4">
                <Search className="w-8 h-8 text-[var(--text-muted)] opacity-50" />
              </div>
              <p className="text-[var(--text-secondary)] font-medium">
                {t('favorites.empty.searchTitle')}
              </p>
              <p className="text-[var(--text-muted)] text-sm mt-1 mb-4">
                {t('favorites.empty.searchSubtitle', { query: filterText })}
              </p>
              <button
                onClick={() => handleFilterChange('')}
                className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
              >
                {t('favorites.empty.resetFilters')}
              </button>
            </div>
          ) : (
            <div className="p-8 text-center">
              <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--bg-base)] mb-4">
                <Bookmark className="w-8 h-8 text-[var(--text-muted)]" />
              </div>
              <p className="text-[var(--text-secondary)]">{t('favorites.empty.noSaved')}</p>
            </div>
          )
        ) : (
          <div className="divide-y divide-[var(--border-subtle)]">
            {sorted.map((fav) => (
              <div
                key={fav._id}
                onClick={() => handleNavigate(fav.post)}
                className={`flex items-start gap-3 p-4 hover:bg-[var(--bg-hover)] transition-all duration-300 cursor-pointer
                                    ${isRemoving === fav.post?._id ? 'opacity-0 -translate-x-4' : 'opacity-100 translate-x-0'}`}
              >
                {/* 【C1】AVATAR */}
                {fav.post.author?.profileImage ? (
                  <img
                    src={fav.post.author.profileImage}
                    alt={fav.post.author.username}
                    className="h-9 w-9 rounded-full object-cover border border-[var(--border-subtle)] flex-shrink-0"
                    style={favoriteAvatarStyle}
                  />
                ) : (
                  <div
                    className="h-9 w-9 rounded-full bg-[var(--accent-soft)] border border-[var(--border-subtle)] flex items-center justify-center text-[13px] text-[var(--accent)] font-semibold flex-shrink-0"
                    style={favoriteAvatarStyle}
                  >
                    {(fav.post.author?.username || '?').charAt(0).toUpperCase()}
                  </div>
                )}

                {/* 【C2】CONTENT AREA */}
                <div className="flex-1 min-w-0">
                  {/* Riga 1: titolo + badge topic */}
                  <div className="mb-1 flex flex-wrap items-start gap-2">
                    <span
                      className="line-clamp-2 text-sm font-semibold leading-snug text-[var(--text-primary)]"
                      title={fav.post.title || fav.post.content}
                    >
                      {fav.post.title || fav.post.content}
                    </span>
                    {fav.post.topic && (
                      <span className="px-2 py-0.5 rounded-[var(--radius-full)] text-[10px] font-medium bg-[var(--accent-soft)] text-[var(--accent)] flex-shrink-0">
                        {fav.post.topic}
                      </span>
                    )}
                  </div>

                  {/* Riga 1b: contenuto (sotto il titolo, se presente) */}
                  {fav.post.title && fav.post.content && (
                    <p className="line-clamp-2 text-sm text-[var(--text-secondary)] mb-2">
                      {fav.post.content}
                    </p>
                  )}

                  {/* Riga 2: autore */}
                  <p className="text-sm text-[var(--text-secondary)] mb-2">
                    {t('favorites.byAuthor', { username: fav.post.author?.username || '' })}
                  </p>

                  {/* Riga 3: stats + timestamp */}
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                    <span className="flex items-center gap-1">
                      <Heart size={12} /> {formatters.compact(fav.post.likesCount)}
                    </span>
                    <span className="flex items-center gap-1">
                      <MessageCircle size={12} /> {formatters.compact(fav.post.commentsCount)}
                    </span>
                    <span className="hidden sm:inline">·</span>
                    <span>
                      {t('favorites.published', { time: formatters.relative(fav.post.createdAt) })}
                    </span>
                    <span>·</span>
                    <span>{t('favorites.saved', { time: formatters.relative(fav.savedAt) })}</span>
                  </div>
                </div>

                {/* 【C3】BOTTONE RIMUOVI */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    handleRemove(fav.post._id);
                  }}
                  className="flex-shrink-0 self-start p-1.5 rounded-full text-[var(--accent)] hover:text-[var(--error)] hover:bg-[var(--bg-hover)] transition-colors"
                  title={t('favorites.remove')}
                >
                  <Bookmark size={16} fill="currentColor" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {favoriteTopics.length > 0 && (
        <div className="mt-6 mx-4 md:mx-0">
          <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] overflow-hidden border border-[var(--border-subtle)]">
            <div className="p-4 border-b border-[var(--border-subtle)] flex items-center justify-between">
              <div className="text-sm font-semibold text-[var(--text-primary)]">
                {t('topics.page.title', undefined, 'Argomenti')}
              </div>
              <div className="text-xs text-[var(--text-muted)]">{favoriteTopics.length}</div>
            </div>
            <div className="divide-y divide-[var(--border-subtle)]">
              {favoriteTopics.map((topic) => (
                <div
                  key={topic.id}
                  className="flex items-start gap-3 p-4 transition-colors hover:bg-[var(--bg-hover)]"
                >
                  <div className="w-10 h-10 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] flex items-center justify-center shadow-sm border border-[var(--border-subtle)] shrink-0 text-[var(--accent)]">
                    <topic.icon size={20} role="img" aria-hidden={false} aria-label={topic.name} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-semibold text-[var(--text-primary)] whitespace-normal break-words leading-snug">
                      {t(`topics.items.${topic.id}.name`, undefined, topic.name)}
                    </div>
                    <div className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-[var(--text-muted)]">
                      {t(`topics.items.${topic.id}.description`, undefined, topic.description)}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2 self-start">
                    <button
                      onClick={() => removeTopicFavorite(topic.id)}
                      className="flex-shrink-0 rounded-full p-1.5 text-[var(--accent)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--error)]"
                      title={t('favorites.remove', undefined, 'Rimuovi')}
                      aria-label={t('favorites.remove', undefined, 'Rimuovi')}
                    >
                      <Bookmark size={16} fill="currentColor" />
                    </button>
                    <button
                      onClick={() => navigate(`/topics/${topic.id}`)}
                      className="rounded-[var(--radius-full)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)]"
                    >
                      {t('topics.page.view', undefined, 'Apri')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Favorites;
