import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import CreatePost from '../components/Feed/CreatePost';
import PostCard from '../components/Post/PostCard';
import { fetchMainFeedInitial, fetchMainFeedMore } from '../redux/postSlice';

const Home = () => {
  const dispatch = useDispatch();
  const location = useLocation();
  const { currentUser } = useSelector((s) => s.user);
  const { posts, initialLoading, isRefreshing, hasMore, nextCursor } = useSelector((s) => s.posts);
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
    <div className="mx-auto w-full max-w-[720px] px-3 py-4 sm:px-4 lg:px-0 lg:py-6" ref={listRef}>
      <div
        className="flex min-w-0 flex-col gap-[var(--feed-gap)] rounded-[var(--radius-xl)] p-0 transition-all duration-200 ease-in-out sm:p-[var(--feed-padding)]"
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
    </div>
  );
};

export default Home;
