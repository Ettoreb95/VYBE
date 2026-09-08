import { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation } from 'react-router-dom';
import { Users, Check, Bookmark } from 'lucide-react';
import { useFormatters } from '../hooks/useFormatters';
import { getTopicById, getThreadsByTopic } from '../data/mockTopics';
import ThreadCardReadOnly from '../components/Explore/ThreadCardReadOnly';
import TopicQuickNav from '../components/Explore/TopicQuickNav';
import { useLanguage } from '../contexts/LanguageContext';
import { useSelector } from 'react-redux';

const TopicDetail = () => {
  const { topicId } = useParams();
  const formatters = useFormatters();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLanguage();
  const currentUserId = useSelector((state) => state.user?.currentUser?._id) || 'anon';

  // State
  const [topic, setTopic] = useState(null);
  const [threads, setThreads] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);
  const [sortBy, setSortBy] = useState('recent');
  const [isFollowing, setIsFollowing] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isFavorite, setIsFavorite] = useState(false);

  // Get search query from URL
  const searchParams = new URLSearchParams(location.search);
  const searchQuery = searchParams.get('q') || '';
  const [filterText, setFilterText] = useState(searchQuery);

  // Refs
  const lastRequestId = useRef(0);
  const favsStorageKey = useRef(null);

  useEffect(() => {
    favsStorageKey.current = `vybe_topic_favs:${currentUserId}`;
  }, [currentUserId]);

  const readFavorite = useCallback((id) => {
    try {
      const key = favsStorageKey.current;
      if (!key) return false;
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return false;
      return parsed.includes(id);
    } catch (_err) {
      void _err;
      return false;
    }
  }, []);

  const writeFavorite = useCallback((id, nextValue) => {
    try {
      const key = favsStorageKey.current;
      if (!key) return;
      const raw = localStorage.getItem(key);
      const parsed = raw ? JSON.parse(raw) : [];
      const set = new Set(Array.isArray(parsed) ? parsed.filter((v) => typeof v === 'string') : []);
      if (nextValue) set.add(id);
      else set.delete(id);
      localStorage.setItem(key, JSON.stringify(Array.from(set)));
    } catch (_err) {
      void _err;
    }
  }, []);

  // Sync URL -> State
  useEffect(() => {
    setFilterText(searchQuery);
  }, [searchQuery]);

  // Handle filter change
  const handleFilterChange = (value) => {
    setFilterText(value);
    const params = new URLSearchParams(location.search);
    if (value) params.set('q', value);
    else params.delete('q');
    navigate(`${location.pathname}?${params.toString()}`, { replace: true });
  };

  // Filter threads - now handled by "server" (mock)
  const filteredThreads = threads;

  // Fetch Topic Info
  useEffect(() => {
    const data = getTopicById(topicId);
    if (data) {
      setTopic(data);
      // Simulate random following state
      setIsFollowing(Math.random() > 0.5);
      setIsFavorite(readFavorite(topicId));
    } else {
      // Handle not found
      navigate('/not-found');
    }
  }, [topicId, navigate, readFavorite]);

  // Reset page and threads when filter/sort/topic changes
  useEffect(() => {
    setPage(1);
    setThreads([]);
  }, [topicId, sortBy, filterText]);

  // Fetch Threads
  useEffect(() => {
    setIsLoading(true);
    const currentRequestId = Date.now();
    lastRequestId.current = currentRequestId;

    // Simulate network delay
    const timer = setTimeout(() => {
      if (currentRequestId !== lastRequestId.current) return;

      const result = getThreadsByTopic(topicId, page, 10, sortBy, filterText);

      if (page === 1) {
        setThreads(result.data);
      } else {
        setThreads((prev) => [...prev, ...result.data]);
      }

      setHasMore(result.hasMore);
      setIsLoading(false);
    }, 500);

    return () => clearTimeout(timer);
  }, [topicId, page, sortBy, filterText]);

  // Handlers
  const handleSortChange = (newSort) => {
    if (sortBy !== newSort) {
      setSortBy(newSort);
      setPage(1);
      setThreads([]); // Clear to show loading state or avoid mixing
    }
  };

  const handleLoadMore = () => {
    if (hasMore && !isLoading) {
      setPage((prev) => prev + 1);
    }
  };

  const toggleFollow = () => {
    setIsFollowing(!isFollowing);
  };

  const toggleFavorite = () => {
    setIsFavorite((prev) => {
      const next = !prev;
      writeFavorite(topicId, next);
      window.dispatchEvent(new CustomEvent('vybe:favoritesChanged'));
      return next;
    });
  };

  if (!topic) return null;

  return (
    <div className="min-h-screen bg-[var(--bg-app)] pb-[var(--page-bottom-safe)]">
      {/* Sticky Navigation Bar */}
      <div className="sticky top-0 z-20 border-b border-[var(--border-subtle)] bg-[var(--bg-app)]/95 backdrop-blur-md shadow-sm transition-all duration-300">
        <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-2 sm:px-6">
          {/* Unified Navigation & Controls */}
          <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
            {/* Topic Navigation - Takes available space */}
            <div className="flex-1 min-w-0 overflow-hidden">
              <TopicQuickNav currentTopicId={topicId} />
            </div>

            {/* Controls Group - Search & Sort (Removed) */}
          </div>
        </div>
      </div>

      {/* Header Content - Now scrolls under the sticky nav */}
      <div className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] pt-4 pb-8">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="flex min-w-0 items-start gap-4">
              <div className="w-16 h-16 rounded-[var(--radius-lg)] bg-[var(--bg-elevated)] flex items-center justify-center shadow-sm border border-[var(--border-subtle)] text-[var(--accent)]">
                <topic.icon
                  size={32}
                  role="img"
                  aria-hidden={false}
                  aria-label={t(`topics.items.${topic.id}.name`, undefined, topic.name)}
                />
              </div>
              <div className="min-w-0">
                <h1 className="break-words text-2xl font-bold text-[var(--text-primary)]">
                  {t(`topics.items.${topic.id}.name`, undefined, topic.name)}
                </h1>
                <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[var(--text-secondary)]">
                  <span className="flex items-center gap-1">
                    <Users size={14} />
                    {formatters.compact(topic.followers)} {t('topics.page.followers')}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 md:justify-end">
              <button
                onClick={toggleFavorite}
                className={`
                                  w-11 h-11 rounded-full flex items-center justify-center transition-colors
                                  ${
                                    isFavorite
                                      ? 'bg-[var(--accent)] text-white'
                                      : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                                  }
                              `}
                title={
                  isFavorite
                    ? t('favorites.remove', undefined, 'Rimuovi dai preferiti')
                    : t('favorites.add', undefined, 'Aggiungi ai preferiti')
                }
                aria-label={
                  isFavorite
                    ? t('favorites.remove', undefined, 'Rimuovi dai preferiti')
                    : t('favorites.add', undefined, 'Aggiungi ai preferiti')
                }
              >
                <Bookmark size={18} fill={isFavorite ? 'currentColor' : 'none'} />
              </button>

              <button
                onClick={toggleFollow}
                className={`
                                  flex items-center justify-center gap-2 px-6 py-2.5 rounded-[var(--radius-full)] font-medium transition-all duration-200
                                  ${
                                    isFollowing
                                      ? 'bg-[var(--bg-surface-highlight)] text-[var(--text-primary)] border border-[var(--border-medium)]'
                                      : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] shadow-md hover:shadow-lg'
                                  }
                              `}
              >
                {isFollowing ? (
                  <>
                    <Check size={16} />
                    {t('topics.page.filters.followed')}
                  </>
                ) : (
                  t('topics.page.followAction')
                )}
              </button>
            </div>
          </div>

          <p className="mt-4 text-[var(--text-secondary)] max-w-2xl leading-relaxed">
            {t(`topics.items.${topic.id}.description`, undefined, topic.description)}
          </p>
        </div>
      </div>

      {/* Pill Toggle Filters - Moved here and styled like Explore */}
      <div className="flex justify-start overflow-x-auto px-4 py-4 sm:justify-center sm:px-6">
        <div className="flex w-max items-center gap-1 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1 shadow-sm pointer-events-auto">
          <button
            onClick={() => handleSortChange('recent')}
            className={`px-6 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ease-out whitespace-nowrap
                            ${
                              sortBy === 'recent'
                                ? 'bg-[var(--accent)] text-white shadow-md transform scale-[1.02]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent'
                            }
                        `}
          >
            Recenti
          </button>
          <button
            onClick={() => handleSortChange('discussed')}
            className={`px-6 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ease-out whitespace-nowrap
                            ${
                              sortBy === 'discussed'
                                ? 'bg-[var(--accent)] text-white shadow-md transform scale-[1.02]'
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent'
                            }
                        `}
          >
            Popolari
          </button>
        </div>
      </div>

      {/* Thread List */}
      <div className="mx-auto max-w-3xl space-y-4 px-4 pb-[calc(var(--page-bottom-safe)+1.5rem)] sm:px-6">
        {filteredThreads.map((thread) => (
          <ThreadCardReadOnly key={thread.id} thread={thread} />
        ))}

        {isLoading && (
          <div className="flex justify-center py-8">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
          </div>
        )}

        {!isLoading && filteredThreads.length === 0 && (
          <div className="text-center py-12 text-[var(--text-secondary)]">
            {filterText ? (
              <>
                <p className="font-medium text-[var(--text-primary)]">Nessun risultato trovato</p>
                <p className="mt-1">Nessun thread corrisponde a "{filterText}"</p>
                <button
                  onClick={() => handleFilterChange('')}
                  className="mt-4 text-[var(--accent)] hover:underline font-medium"
                >
                  Cancella ricerca
                </button>
              </>
            ) : (
              'Nessun thread trovato in questo topic.'
            )}
          </div>
        )}

        {!isLoading && hasMore && !filterText && (
          <div className="flex justify-center pt-4 pb-8">
            <button
              onClick={handleLoadMore}
              className="px-6 py-2 rounded-[var(--radius-md)] border border-[var(--border-medium)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors font-medium"
            >
              Carica altri
            </button>
          </div>
        )}

        {!isLoading && !hasMore && filteredThreads.length > 0 && (
          <div className="text-center py-8 text-[var(--text-disabled)] text-sm">
            Hai visto tutti i thread.
          </div>
        )}
      </div>
    </div>
  );
};

export default TopicDetail;
