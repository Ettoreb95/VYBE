import React, { useEffect, useMemo, useRef, useState, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import CreatePost from '../components/Feed/CreatePost';
import PostCard from '../components/Post/PostCard';
import { fetchMainFeedInitial, fetchMainFeedMore } from '../redux/postSlice';
import { setCurrentUser } from '../redux/userSlice';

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
  const isPreviewHome = location.pathname === '/preview-home';
  const previewPosts = useMemo(
    () => [
      {
        _id: 'preview-post-1',
        title: 'Benvenuto nella preview della home',
        content:
          'Questa vista mostra il layout del feed con contenuti demo, così puoi valutare spaziature, card e gerarchia visiva senza dipendere dai dati reali.',
        author: {
          _id: 'mock-user-1',
          username: 'PreviewUser',
          profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=PreviewUser',
        },
        createdAt: new Date(Date.now() - 1000 * 60 * 18).toISOString(),
        likes: [],
        comments: [],
        likesCount: 24,
        commentsCount: 6,
        isLikedByMe: false,
      },
      {
        _id: 'preview-post-2',
        title: 'Card con media',
        content:
          'La seconda card serve a validare ritmi verticali, bordi, ombre e resa delle immagini nel feed principale.',
        author: {
          _id: 'mock-user-2',
          username: 'DesignOps',
          profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=DesignOps',
        },
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 3).toISOString(),
        likes: [],
        comments: [],
        likesCount: 11,
        commentsCount: 3,
        isLikedByMe: true,
        mediaType: 'image',
        mediaUrl:
          'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=1200&q=80',
      },
      {
        _id: 'preview-post-3',
        title: 'Link preview',
        content:
          'Questa card copre anche il caso dei contenuti condivisi esterni, utile per verificare coerenza visiva tra formati diversi.',
        author: {
          _id: 'mock-user-3',
          username: 'ProductLead',
          profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=ProductLead',
        },
        createdAt: new Date(Date.now() - 1000 * 60 * 60 * 26).toISOString(),
        likes: [],
        comments: [],
        likesCount: 8,
        commentsCount: 2,
        isLikedByMe: false,
        mediaType: 'link',
        link: {
          url: 'https://vybe.app',
          preview: {
            title: 'VYBE Design System',
            description:
              'Una preview demo per verificare tipografia, line clamp e densità informativa della card link.',
            siteName: 'vybe.app',
            image:
              'https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=1200&q=80',
          },
        },
      },
    ],
    [],
  );

  const loadInitial = useCallback(() => {
    if (isPreviewHome) return;
    if (!currentUserId) return;
    dispatch(fetchMainFeedInitial({ limit: 10, username: usernameFilter }));
  }, [dispatch, usernameFilter, currentUserId, isPreviewHome]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  const loadMore = useCallback(() => {
    if (isPreviewHome) return;
    if (!currentUserId) return;
    if (!hasMore || isRefreshing || !nextCursor) return;
    dispatch(fetchMainFeedMore({ limit: 10, cursor: nextCursor, username: usernameFilter }));
  }, [dispatch, hasMore, isRefreshing, nextCursor, usernameFilter, currentUserId, isPreviewHome]);

  useEffect(() => {
    if (!isPreviewHome) return;
    dispatch(
      setCurrentUser({
        _id: 'mock-user-1',
        username: 'PreviewUser',
        name: 'Preview User',
        email: 'preview@vybe.app',
        profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=PreviewUser',
        following: [],
      }),
    );
  }, [dispatch, isPreviewHome]);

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
            {(isPreviewHome ? previewPosts : posts).map((p) => (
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
