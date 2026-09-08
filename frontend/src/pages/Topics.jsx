import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useFormatters } from '../hooks/useFormatters';
import { Users, Check, Search, ChevronDown, ChevronUp } from 'lucide-react';
import { MOCK_TOPICS } from '../data/mockTopics';
import { useLanguage } from '../contexts/LanguageContext';
import { useSelector } from 'react-redux';

const Topics = () => {
  const stickyPillBarWrapperClassName =
    'sticky top-0 z-20 bg-[var(--bg-base)] border-b border-[var(--border-subtle)]';
  const pillBarClassName =
    'flex w-full items-center justify-start gap-2 overflow-x-auto scrollbar-hide py-4 sm:justify-center';

  const location = useLocation();
  const formatters = useFormatters();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const currentUserId = useSelector((state) => state.user?.currentUser?._id) || 'anon';
  const searchParams = new URLSearchParams(location.search);
  const searchQuery = searchParams.get('q') || '';

  const [topics, setTopics] = useState(MOCK_TOPICS);
  const [filter, setFilter] = useState('all'); // 'all', 'trending', 'followed'
  const [isFading, setIsFading] = useState(false);
  const [trendingSortDirection, setTrendingSortDirection] = useState('desc'); // 'desc' | 'asc'
  const [trendingRefreshTick, setTrendingRefreshTick] = useState(0);
  const timeoutRef = useRef(null);

  const getTopicName = useCallback(
    (topic) => t(`topics.items.${topic?.id}.name`, undefined, topic?.name || ''),
    [t],
  );

  const getTopicDescription = useCallback(
    (topic) => t(`topics.items.${topic?.id}.description`, undefined, topic?.description || ''),
    [t],
  );

  useEffect(() => {
    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, []);

  const subsStorageKey = useMemo(() => `vybe_topic_subs:${currentUserId}`, [currentUserId]);

  const loadUserSubscriptions = useCallback(async () => {
    await Promise.resolve();
    try {
      const raw = localStorage.getItem(subsStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(parsed)) return new Set();
      return new Set(parsed.filter((v) => typeof v === 'string' && v.trim()));
    } catch (_err) {
      void _err;
      return new Set();
    }
  }, [subsStorageKey]);

  const persistUserSubscriptions = useCallback(
    (ids) => {
      try {
        localStorage.setItem(subsStorageKey, JSON.stringify(Array.from(ids)));
      } catch (_err) {
        void _err;
      }
    },
    [subsStorageKey],
  );

  useEffect(() => {
    const run = async () => {
      const subscribedIds = await loadUserSubscriptions();
      setTopics((prev) =>
        prev.map((topic) => ({ ...topic, isFollowed: subscribedIds.has(topic.id) })),
      );
    };
    run();
  }, [loadUserSubscriptions]);

  const handleToggleFollow = (e, topicId) => {
    e.preventDefault();
    e.stopPropagation();
    setTopics((prev) => {
      const next = prev.map((t) => (t.id === topicId ? { ...t, isFollowed: !t.isFollowed } : t));
      const ids = new Set(next.filter((t) => t.isFollowed).map((t) => t.id));
      persistUserSubscriptions(ids);
      return next;
    });
  };

  const applyTextFilter = useCallback(
    (list) => {
      if (!searchQuery) return list;
      const lowerQ = searchQuery.toLowerCase().trim();
      if (!lowerQ) return list;
      return list.filter((topic) => getTopicName(topic).toLowerCase().includes(lowerQ));
    },
    [searchQuery, getTopicName],
  );

  const trendingTopics = useMemo(() => applyTextFilter(topics), [topics, applyTextFilter]);

  const getTopicInteractions = useCallback((topic) => {
    const n = Number(topic?.interactions);
    return Number.isFinite(n) ? n : 0;
  }, []);

  const getTopicLastActivityScore = useCallback((topic) => {
    const explicit = topic?.lastActivityAt ? new Date(topic.lastActivityAt).getTime() : NaN;
    if (Number.isFinite(explicit)) return explicit;
    const raw = String(topic?.id || '');
    let hash = 0;
    for (let i = 0; i < raw.length; i += 1) {
      hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
    }
    return hash;
  }, []);

  useEffect(() => {
    if (filter !== 'trending') return undefined;
    const id = setInterval(() => setTrendingRefreshTick((t) => t + 1), 15000);
    return () => clearInterval(id);
  }, [filter]);

  const rankedTrendingTopics = useMemo(() => {
    const copy = [...trendingTopics];
    copy.sort((a, b) => {
      const aInteractions = getTopicInteractions(a);
      const bInteractions = getTopicInteractions(b);
      const primary =
        trendingSortDirection === 'asc'
          ? aInteractions - bInteractions
          : bInteractions - aInteractions;
      if (primary !== 0) return primary;

      const secondary = getTopicLastActivityScore(b) - getTopicLastActivityScore(a);
      if (secondary !== 0) return secondary;

      return String(a?.id || '').localeCompare(String(b?.id || ''));
    });
    return copy;
  }, [
    trendingTopics,
    getTopicInteractions,
    trendingSortDirection,
    trendingRefreshTick,
    getTopicLastActivityScore,
  ]);

  const getBaseList = useCallback(() => {
    if (filter === 'all') return topics;
    if (filter === 'trending') return topics;
    if (filter === 'followed') return topics.filter((t) => t.isFollowed);
    return topics;
  }, [filter, topics]);

  const displayedTopics = useMemo(
    () => applyTextFilter(getBaseList()),
    [applyTextFilter, getBaseList],
  );

  const hasResults = displayedTopics.length > 0;
  const hasTrendingResults = trendingTopics.length > 0;

  const transitionToFilter = useCallback(
    async (nextFilter) => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
      setIsFading(true);
      timeoutRef.current = setTimeout(async () => {
        setFilter(nextFilter);
        if (nextFilter === 'followed') {
          const subscribedIds = await loadUserSubscriptions();
          setTopics((prev) =>
            prev.map((topic) => ({ ...topic, isFollowed: subscribedIds.has(topic.id) })),
          );
        }
        setIsFading(false);
        timeoutRef.current = null;
      }, 160);
    },
    [loadUserSubscriptions],
  );

  const rootClassName = useMemo(() => {
    const base =
      'min-h-screen bg-[var(--bg-app)] pb-[calc(var(--page-bottom-safe)+1.5rem)] transition-opacity duration-200';
    return `${base} ${isFading ? 'opacity-0' : 'opacity-100'}`;
  }, [isFading]);

  return (
    <div data-testid="topics-root" className={rootClassName}>
      <div className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] py-8 px-4">
        <div className="max-w-4xl mx-auto">
          <h1 className="text-3xl font-bold text-[var(--text-primary)] mb-2">
            {t('topics.page.title')}
          </h1>
          <p className="text-[var(--text-secondary)]">{t('topics.page.subtitle')}</p>
        </div>
      </div>

      <div className={stickyPillBarWrapperClassName}>
        <div className="max-w-4xl mx-auto px-4">
          <div data-testid="topics-pillbar" className={pillBarClassName}>
            {[
              { id: 'all', label: t('topics.page.filters.all') },
              { id: 'trending', label: t('topics.page.filters.trending') },
              { id: 'followed', label: t('topics.page.filters.followed') },
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => transitionToFilter(item.id)}
                className={`
                                px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors
                                ${
                                  filter === item.id
                                    ? 'bg-[var(--accent)] text-white shadow-sm'
                                    : 'bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)]'
                                }
                            `}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto px-4 pb-8 pt-6">
        {filter === 'trending' && hasTrendingResults && (
          <div data-testid="topics-trending" className="mb-10">
            <div className="mb-3 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                data-testid="topics-trending-sort"
                onClick={() =>
                  setTrendingSortDirection((prev) => (prev === 'desc' ? 'asc' : 'desc'))
                }
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium bg-[var(--bg-surface)] border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)] hover:border-[var(--border-medium)] transition-colors"
                aria-label={t(
                  'topics.page.trendingSortAria',
                  { direction: trendingSortDirection },
                  trendingSortDirection === 'desc'
                    ? 'Ordinamento: interazioni decrescente'
                    : 'Ordinamento: interazioni crescente',
                )}
              >
                {trendingSortDirection === 'desc' ? (
                  <ChevronDown size={16} />
                ) : (
                  <ChevronUp size={16} />
                )}
              </button>
            </div>
            <div
              className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[var(--feed-gap)] p-[var(--feed-padding)] transition-all duration-200 ease-in-out"
              style={{ fontSize: 'calc(1rem * var(--feed-font-scale))' }}
            >
              {rankedTrendingTopics.map((topic, idx) => (
                <Link
                  key={topic.id}
                  to={`/topics/${topic.id}`}
                  data-testid={`topics-trending-item-${topic.id}`}
                  className="feed-item group relative bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-lg)] p-[var(--feed-padding)] hover:border-[var(--accent)] hover:shadow-md transition-all duration-200"
                >
                  <div
                    data-testid={`topics-trending-rank-${topic.id}`}
                    className="absolute -top-2 -left-2 w-7 h-7 rounded-full bg-[var(--accent)] text-white text-xs font-bold flex items-center justify-center shadow-sm"
                  >
                    {idx + 1}
                  </div>
                  <div className="mb-2 flex items-start justify-between gap-3">
                    <div className="w-10 h-10 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] flex items-center justify-center shadow-sm border border-[var(--border-subtle)] text-[var(--accent)]">
                      <topic.icon
                        size={20}
                        role="img"
                        aria-hidden={false}
                        aria-label={getTopicName(topic)}
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => handleToggleFollow(e, topic.id)}
                        className={`
                                                    w-8 h-8 rounded-full flex items-center justify-center transition-colors
                                                    ${
                                                      topic.isFollowed
                                                        ? 'bg-[var(--accent)] text-white'
                                                        : 'border border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                                                    }
                                                `}
                        title={
                          topic.isFollowed
                            ? t('topics.page.unfollowAction')
                            : t('topics.page.followAction')
                        }
                      >
                        {topic.isFollowed ? (
                          <Check size={16} />
                        ) : (
                          <span className="text-xs font-bold">+</span>
                        )}
                      </button>
                    </div>
                  </div>
                  <h3 className="font-bold text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors mb-1 whitespace-normal break-words">
                    {getTopicName(topic)}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--text-secondary)]">
                    <span data-testid={`topics-trending-interactions-${topic.id}`}>
                      {formatters.compact(getTopicInteractions(topic))}
                    </span>
                    <span aria-hidden="true">•</span>
                    <span className="flex items-center gap-1">
                      <Users size={12} />
                      {formatters.compact(topic.followers)} {t('topics.page.followers')}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {(filter === 'all' || filter === 'followed') && (
          <div>
            {!hasResults ? (
              <div
                data-testid="topics-empty"
                className="text-center py-12 text-[var(--text-secondary)] bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)]"
              >
                {searchQuery ? (
                  <>
                    <Search className="mx-auto w-12 h-12 text-[var(--text-muted)] mb-3" />
                    <p className="text-lg font-medium text-[var(--text-primary)]">
                      {t('topics.page.empty.searchTitle')}
                    </p>
                    <p className="mt-1 text-sm">
                      {t('topics.page.empty.searchSubtitle', { query: searchQuery })}
                    </p>
                    <button
                      onClick={() => {
                        navigate('/topics', { replace: true });
                      }}
                      className="mt-4 text-[var(--accent)] hover:underline font-medium"
                    >
                      {t('topics.page.empty.clearSearch')}
                    </button>
                  </>
                ) : filter === 'followed' ? (
                  <>
                    <p>{t('topics.page.empty.followedEmpty')}</p>
                    <button
                      onClick={() => transitionToFilter('all')}
                      className="mt-2 text-[var(--accent)] hover:underline font-medium"
                    >
                      {t('topics.page.empty.exploreTopics')}
                    </button>
                  </>
                ) : (
                  <p>{t('topics.page.empty.noTopics')}</p>
                )}
              </div>
            ) : (
              <div
                data-testid="topics-grid"
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-[var(--feed-gap)] p-[var(--feed-padding)] transition-all duration-200 ease-in-out"
                style={{ fontSize: 'calc(1rem * var(--feed-font-scale))' }}
              >
                {displayedTopics.map((topic) => (
                  <Link
                    key={topic.id}
                    to={`/topics/${topic.id}`}
                    className="feed-item group relative flex items-center gap-4 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-lg)] p-[var(--feed-padding)] hover:bg-[var(--bg-surface-hover)] transition-colors"
                  >
                    <div className="w-12 h-12 rounded-[var(--radius-md)] bg-[var(--bg-elevated)] flex items-center justify-center shadow-sm border border-[var(--border-subtle)] shrink-0 text-[var(--accent)]">
                      <topic.icon
                        size={24}
                        role="img"
                        aria-hidden={false}
                        aria-label={getTopicName(topic)}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-semibold text-[var(--text-primary)] pr-2 whitespace-normal break-words leading-snug">
                          {getTopicName(topic)}
                        </h3>
                        <button
                          onClick={(e) => handleToggleFollow(e, topic.id)}
                          className={`
                                                    shrink-0 w-7 h-7 rounded-full flex items-center justify-center transition-colors
                                                    ${
                                                      topic.isFollowed
                                                        ? 'bg-[var(--accent)] text-white'
                                                        : 'border border-[var(--accent)] text-[var(--accent)] hover:bg-[var(--accent-soft)]'
                                                    }
                                                `}
                          title={
                            topic.isFollowed
                              ? t('topics.page.unfollowAction')
                              : t('topics.page.followAction')
                          }
                        >
                          {topic.isFollowed ? (
                            <Check size={14} />
                          ) : (
                            <span className="text-xs font-bold">+</span>
                          )}
                        </button>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-sm leading-relaxed text-[var(--text-secondary)]">
                        {getTopicDescription(topic)}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-1 gap-y-1 text-xs text-[var(--text-secondary)]">
                        <Users size={12} />
                        {formatters.compact(topic.followers)} {t('topics.page.followers')}
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default Topics;
