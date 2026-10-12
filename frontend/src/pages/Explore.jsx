import React, { useState, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { setCurrentUser, updateFollowing } from '../redux/userSlice';
import ExploreHeader from '../components/Explore/ExploreHeader';
import ExploreThreadList from '../components/Explore/ExploreThreadList';
import { Clock, SearchX } from 'lucide-react';
import {
  getRecommendedThreads,
  getTrendingThreads,
  getCachedData,
  setCachedData,
} from '../utils/mockExploreAlgorithms';
import client from '../api/client';
import { useLanguage } from '../contexts/LanguageContext';

const Explore = () => {
  const { t } = useLanguage();
  const dispatch = useDispatch();
  const location = useLocation();
  const navigate = useNavigate();
  const { currentUser } = useSelector((state) => state.user);

  // Header tabs: 'trend' | 'recent'
  const [headerTab, setHeaderTab] = useState('trend');

  // Thread List filters: 'forYou' | 'trending' | 'people'
  const [listFilter, setListFilter] = useState('forYou');
  const [timeRange, setTimeRange] = useState('all'); // 'week' | 'month' | 'all'
  const [searchQuery, setSearchQuery] = useState('');

  // Sync with URL search params
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const q = params.get('q') || '';
    const right = (params.get('right') || '').toLowerCase().trim();
    setSearchQuery(q);
    if (right === 'persone' || right === 'people') {
      setListFilter('people');
      setIsLoadingThreads(false);
      setIsLoadMoreLoading(false);
    }
  }, [location.search]);

  // Data states
  const [threads, setThreads] = useState([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(true);

  // Loading states
  const [isLoadingThreads, setIsLoadingThreads] = useState(true);
  const [isLoadMoreLoading, setIsLoadMoreLoading] = useState(false);

  // Real Users states
  const [allUsers, setAllUsers] = useState([]);
  const [peoplePage, setPeoplePage] = useState(1);
  const [hasMoreUsers, setHasMoreUsers] = useState(true);
  const [isLoadingRealUsers, setIsLoadingRealUsers] = useState(false);
  const [isLoadMorePeopleLoading, setIsLoadMorePeopleLoading] = useState(false);

  const handleHeaderTabChange = (tab) => {
    setHeaderTab(tab);
    if (tab === 'trend') setListFilter('trending');
    if (tab === 'recent') setListFilter('forYou');
  };

  const handleListFilterChange = (filter) => {
    setListFilter(filter);
    if (filter !== 'people') {
      setPage(1);
      setThreads([]);
      setHasMore(true);
      setIsLoadingThreads(true);

      if (filter === 'trending') setHeaderTab('trend');
      if (filter === 'forYou') setHeaderTab('recent');
    } else {
      setIsLoadingThreads(false);
      setIsLoadMoreLoading(false);
    }
  };

  const handleTimeRangeChange = (range) => {
    setTimeRange(range);
    setPage(1);
    setThreads([]);
    setHasMore(true);
    setIsLoadingThreads(true);
  };

  const updateSearchInUrl = useCallback(
    (nextQuery) => {
      const params = new URLSearchParams(location.search);
      const trimmedQuery = nextQuery.trim();

      if (trimmedQuery) {
        params.set('q', trimmedQuery);
      } else {
        params.delete('q');
      }

      const nextSearch = params.toString();
      navigate(
        {
          pathname: location.pathname,
          search: nextSearch ? `?${nextSearch}` : '',
        },
        { replace: true },
      );
    },
    [location.pathname, location.search, navigate],
  );

  const handleSearchChange = useCallback(
    (nextQuery) => {
      setSearchQuery(nextQuery);
      updateSearchInUrl(nextQuery);
    },
    [updateSearchInUrl],
  );

  const handleSearchClear = useCallback(() => {
    setSearchQuery('');
    updateSearchInUrl('');
  }, [updateSearchInUrl]);

  const handleLoadMore = useCallback(() => {
    if (!isLoadMoreLoading && hasMore) {
      setPage((prev) => prev + 1);
    }
  }, [isLoadMoreLoading, hasMore]);

  const handleLoadMorePeople = useCallback(() => {
    if (!isLoadMorePeopleLoading && hasMoreUsers) {
      setPeoplePage((prev) => prev + 1);
    }
  }, [isLoadMorePeopleLoading, hasMoreUsers]);

  // Follow/Unfollow Logic
  const handleFollowUser = async (userId) => {
    try {
      await client.post(`/user/follow/${userId}`);
      // Optimistic update in Redux
      if (currentUser) {
        dispatch(updateFollowing([...currentUser.following, userId]));
      }
    } catch (error) {
      console.error('Follow failed:', error);
    }
  };

  const handleUnfollowUser = async (userId) => {
    try {
      await client.post(`/user/unfollow/${userId}`);
      // Optimistic update in Redux
      if (currentUser) {
        dispatch(updateFollowing(currentUser.following.filter((id) => id !== userId)));
      }
    } catch (error) {
      console.error('Unfollow failed:', error);
    }
  };

  // Fetch Threads Logic (Mock)
  useEffect(() => {
    if (listFilter === 'people') return;
    if (location.pathname === '/preview-explore') {
      dispatch(
        setCurrentUser({
          _id: 'mock-user-1',
          username: 'PreviewUser',
          profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=PreviewUser',
          following: [],
        }),
      );
    }

    const fetchThreads = async () => {
      if (page === 1) {
        setIsLoadingThreads(true);
      } else {
        setIsLoadMoreLoading(true);
      }

      try {
        await new Promise((resolve) => setTimeout(resolve, 800));

        let result;
        const cacheKey = `explore-${listFilter}-${timeRange}-${page}`;

        if (page === 1) {
          const cached = getCachedData(cacheKey);
          if (cached) {
            setThreads(cached.data);
            setHasMore(cached.hasMore);
            setIsLoadingThreads(false);
            return;
          }
        }

        if (listFilter === 'forYou') {
          result = getRecommendedThreads(page);
        } else {
          result = getTrendingThreads(page, 20, timeRange);
        }

        if (page === 1) {
          setThreads(result.data);
          setCachedData(cacheKey, { data: result.data, hasMore: result.hasMore });
        } else {
          setThreads((prev) => [...prev, ...result.data]);
        }

        setHasMore(result.hasMore);
      } catch (error) {
        console.error('Failed to fetch explore threads:', error);
      } finally {
        setIsLoadingThreads(false);
        setIsLoadMoreLoading(false);
      }
    };

    fetchThreads();
  }, [listFilter, timeRange, page, location.pathname, dispatch]);

  // Fetch Real Users
  useEffect(() => {
    const fetchRealUsers = async () => {
      if (peoplePage === 1) {
        setIsLoadingRealUsers(true);
      } else {
        setIsLoadMorePeopleLoading(true);
      }

      try {
        const response = await client.get(`/user/discover?page=${peoplePage}&limit=10`);

        if (response.data.success) {
          if (peoplePage === 1) {
            setAllUsers(response.data.users);
          } else {
            setAllUsers((prev) => [...prev, ...response.data.users]);
          }
          setHasMoreUsers(response.data.hasMore);
        }
      } catch (error) {
        console.error('Failed to fetch discover users:', error);
      } finally {
        setIsLoadingRealUsers(false);
        setIsLoadMorePeopleLoading(false);
      }
    };

    if (listFilter === 'people') {
      fetchRealUsers();
    }
  }, [peoplePage, listFilter]);

  const handleFilterClick = () => {
    console.log('Filter clicked');
  };

  const displayedThreads = searchQuery
    ? threads.filter((t) => {
        // Supporta ricerca multipla: termini separati da virgola (logica OR)
        const terms = searchQuery
          .split(',')
          .map((term) => {
            const raw = term.trim();
            // Rimuovi '#' se presente, così la ricerca per hashtag funziona anche senza simbolo
            return raw.startsWith('#') ? raw.slice(1).toLowerCase() : raw.toLowerCase();
          })
          .filter(Boolean);

        if (terms.length === 0) return true;

        return terms.some((q) => {
          const titleMatch = t.title?.toLowerCase().includes(q);
          const authorMatch =
            t.author?.username?.toLowerCase().includes(q) ||
            t.author?.name?.toLowerCase().includes(q);
          const tagMatch =
            Array.isArray(t.tags) && t.tags.some((tag) => tag.toLowerCase().includes(q));

          return titleMatch || authorMatch || tagMatch;
        });
      })
    : threads;

  const displayedUsers = searchQuery
    ? allUsers.filter((u) => {
        const terms = searchQuery
          .split(',')
          .map((term) => {
            const raw = term.trim();
            return raw.startsWith('#') ? raw.slice(1).toLowerCase() : raw.toLowerCase();
          })
          .filter(Boolean);

        if (terms.length === 0) return true;

        return terms.some(
          (q) =>
            u.username?.toLowerCase().includes(q) ||
            u.name?.toLowerCase().includes(q) ||
            u.email?.toLowerCase().includes(q),
        );
      })
    : allUsers;

  return (
    <div className="relative min-h-screen bg-[var(--bg-base)] pb-[var(--page-bottom-safe)]">
      <ExploreHeader
        activeTab={headerTab}
        onTabChange={handleHeaderTabChange}
        onFilterClick={handleFilterClick}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        onSearchClear={handleSearchClear}
      />

      <div className="mx-auto w-full max-w-[1200px] px-4 pt-4 pb-2 lg:px-6 lg:pt-6 lg:pb-3">
        <div className="grid grid-cols-1 gap-6">
          <div className="flex flex-col min-w-0">
            {searchQuery &&
              ((listFilter !== 'people' && displayedThreads.length > 0) ||
                (listFilter === 'people' && displayedUsers.length > 0)) && (
                <div className="mb-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-secondary)]">
                  {t('explore.resultsFor')}{' '}
                  <span className="font-semibold text-[var(--text-primary)]">"{searchQuery}"</span>
                </div>
              )}

            {searchQuery &&
              ((listFilter !== 'people' && displayedThreads.length === 0 && !isLoadingThreads) ||
                (listFilter === 'people' &&
                  displayedUsers.length === 0 &&
                  !isLoadingRealUsers)) && (
                <div className="text-center py-12 bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
                  <div className="h-12 w-12 mx-auto mb-3 text-[var(--text-muted)] opacity-50">
                    <SearchX size={48} strokeWidth={1.5} />
                  </div>
                  <p className="text-[var(--text-secondary)] font-medium">
                    {t('common.noResults')}
                  </p>
                  <p className="text-[var(--text-muted)] text-sm mt-1 mb-4">
                    {t('explore.noResultsDesc', { query: searchQuery })}
                  </p>
                  <button
                    onClick={() => {
                      setSearchQuery('');
                      navigate(location.pathname, { replace: true });
                    }}
                    className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                  >
                    {t('explore.resetFilters')}
                  </button>
                </div>
              )}

            {listFilter === 'trending' && !searchQuery && (
              <div className="mb-3 flex items-center gap-2 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 shadow-[var(--shadow-sm)]">
                <Clock size={16} className="text-[var(--text-secondary)]" />
                <select
                  value={timeRange}
                  onChange={(e) => handleTimeRangeChange(e.target.value)}
                  className="cursor-pointer border-none bg-transparent text-sm font-medium text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)] focus:ring-0"
                >
                  <option value="all">{t('explore.timeRange.all')}</option>
                  <option value="month">{t('explore.timeRange.month')}</option>
                  <option value="week">{t('explore.timeRange.week')}</option>
                </select>
              </div>
            )}

            <div
              className="flex flex-col gap-[var(--feed-gap)] transition-all duration-200 ease-in-out"
              style={{ fontSize: 'calc(1rem * var(--feed-font-scale))' }}
            >
              {listFilter !== 'people' && isLoadingThreads ? (
                <div className="flex flex-col gap-[var(--feed-gap)]">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-48 bg-[var(--bg-surface)] rounded-xl animate-pulse border border-[var(--border-subtle)]"
                    ></div>
                  ))}
                </div>
              ) : (
                <ExploreThreadList
                  threads={displayedThreads}
                  activeFilter={listFilter}
                  onFilterChange={handleListFilterChange}
                  onLoadMore={searchQuery ? null : handleLoadMore}
                  hasMore={searchQuery ? false : hasMore}
                  isExternalLoading={isLoadMoreLoading}
                  itemClassName="feed-item"
                  peopleUsers={displayedUsers}
                  isPeopleLoading={isLoadingRealUsers && peoplePage === 1}
                  hasMorePeople={hasMoreUsers}
                  isPeopleLoadMoreLoading={isLoadMorePeopleLoading}
                  onLoadMorePeople={handleLoadMorePeople}
                  onFollow={handleFollowUser}
                  onUnfollow={handleUnfollowUser}
                  followingIds={currentUser?.following || []}
                />
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Explore;
