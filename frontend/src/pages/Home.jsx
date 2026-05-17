import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import CreatePost from '../components/Feed/CreatePost';
import PostCard from '../components/Post/PostCard';
import client from '../api/client';
import { fetchMainFeedInitial, fetchMainFeedMore } from '../redux/postSlice';
import { useLanguage } from '../contexts/LanguageContext';

const Home = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const { t } = useLanguage();
  const { currentUser } = useSelector((s) => s.user);
  const { posts, initialLoading, isRefreshing, hasMore, nextCursor } = useSelector((s) => s.posts);
  const [suggestedUsers, setSuggestedUsers] = useState([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(true);
  const [isRefreshingPull, setIsRefreshingPull] = useState(false);
  const sentinelRef = useRef(null);
  const listRef = useRef(null);
  const touchStartY = useRef(null);
  const pulling = useRef(false);

  const searchParams = new URLSearchParams(location.search);
  const usernameFilter = searchParams.get('username') || undefined;
  const currentUserId = currentUser?._id;

  const loadInitial = useCallback(() => {
    if (!currentUserId) return;
    dispatch(fetchMainFeedInitial({ limit: 10, username: usernameFilter }));
  }, [dispatch, usernameFilter, currentUserId]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const loadMore = useCallback(() => {
    if (!currentUserId) return;
    if (!hasMore || isRefreshing || !nextCursor) return;
    dispatch(fetchMainFeedMore({ limit: 10, cursor: nextCursor, username: usernameFilter }));
  }, [dispatch, hasMore, isRefreshing, nextCursor, usernameFilter, currentUserId]);

  useEffect(() => {
    if (!sentinelRef.current) return;
    const el = sentinelRef.current;
    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: '200px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore]);

  useEffect(() => {
    let active = true;
    const fetchSuggestions = async () => {
      try {
        setLoadingSuggestions(true);
        const res = await client.get('/user/discover?page=1&limit=5');
        if (!active) return;
        if (res.data?.success) setSuggestedUsers(res.data.users || []);
      } catch (_err) {
        void _err;
      } finally {
        if (active) setLoadingSuggestions(false);
      }
    };
    fetchSuggestions();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const el = listRef.current || document.scrollingElement;
    const onTouchStart = (e) => {
      if ((document.documentElement.scrollTop || document.body.scrollTop) === 0) {
        touchStartY.current = e.touches[0].clientY;
        pulling.current = true;
      } else {
        pulling.current = false;
      }
    };
    const onTouchMove = (e) => {
      if (!pulling.current || touchStartY.current == null) return;
      const dy = e.touches[0].clientY - touchStartY.current;
      if (dy > 80) {
        pulling.current = false;
        setIsRefreshingPull(true);
        loadInitial();
        setTimeout(() => setIsRefreshingPull(false), 600);
      }
    };
    el.addEventListener('touchstart', onTouchStart, { passive: true });
    el.addEventListener('touchmove', onTouchMove, { passive: true });
    return () => {
      el.removeEventListener('touchstart', onTouchStart);
      el.removeEventListener('touchmove', onTouchMove);
    };
  }, [loadInitial]);

  return (
    <div className="w-full max-w-[1200px] mx-auto px-4 lg:px-6 py-6 lg:py-8" ref={listRef}>
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,680px)_320px] gap-6">
        <div
          className="flex flex-col gap-[var(--feed-gap)] p-[var(--feed-padding)] min-w-0 transition-all duration-200 ease-in-out"
          style={{ fontSize: 'calc(1rem * var(--feed-font-scale))' }}
        >
          {currentUser && <CreatePost />}

          {isRefreshingPull && (
            <div className="flex items-center gap-2 text-[var(--text-secondary)] text-sm justify-center py-2">
              <div className="w-4 h-4 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
              <span>Aggiornamento...</span>
            </div>
          )}

          {initialLoading ? (
            <div className="flex flex-col gap-[var(--feed-gap)]">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="feed-item bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-4"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-[var(--bg-elevated)] animate-pulse" />
                    <div className="flex-1">
                      <div className="h-3 w-24 bg-[var(--bg-elevated)] rounded animate-pulse" />
                    </div>
                  </div>
                  <div className="mt-4 space-y-2">
                    <div className="h-3 w-[90%] bg-[var(--bg-elevated)] rounded animate-pulse" />
                    <div className="h-3 w-[70%] bg-[var(--bg-elevated)] rounded animate-pulse" />
                    <div className="h-48 w-full bg-[var(--bg-elevated)] rounded animate-pulse" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <>
              {posts.map((p) => (
                <PostCard key={p._id} post={p} className="feed-item" />
              ))}
              {isRefreshing && (
                <div className="flex items-center justify-center py-4">
                  <div className="w-6 h-6 border-2 border-[var(--accent)] border-t-transparent rounded-full animate-spin" />
                </div>
              )}
              {hasMore && <div ref={sentinelRef} className="h-8" />}
            </>
          )}
        </div>

        <aside className="hidden lg:block">
          <div className="sticky top-[100px] space-y-4">
            <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-4">
              <div className="font-semibold text-[var(--text-primary)] mb-3">
                {t('rightSidebar.whoToFollowTitle')}
              </div>
              {loadingSuggestions ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="h-8 w-8 rounded-full bg-[var(--bg-elevated)] animate-pulse" />
                      <div className="flex-1 h-3 bg-[var(--bg-elevated)] rounded animate-pulse" />
                    </div>
                  ))}
                </div>
              ) : (
                <div className="space-y-3">
                  {suggestedUsers.map((u) => (
                    <div key={u._id} className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full overflow-hidden border border-[var(--border-subtle)] bg-[var(--bg-elevated)]">
                          {u.profileImage ? (
                            <img
                              src={u.profileImage}
                              alt={u.username}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="h-full w-full flex items-center justify-center text-[var(--text-secondary)] text-xs font-semibold">
                              {u.username?.[0]?.toUpperCase() || 'U'}
                            </div>
                          )}
                        </div>
                        <div>
                          <div className="text-sm font-medium text-[var(--text-primary)]">
                            {u.username}
                          </div>
                          {u.profession && (
                            <div className="text-xs text-[var(--text-muted)]">{u.profession}</div>
                          )}
                        </div>
                      </div>
                      <button
                        onClick={() => navigate(`/u/${u.username}`)}
                        className="px-3 py-1.5 text-sm rounded-full border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-hover)]"
                      >
                        {t('explore.action.visitProfile')}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};

export default Home;
