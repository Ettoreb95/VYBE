import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAllPosts, fetchFollowingPosts, fetchMorePosts } from '../../redux/postSlice';
import PostItem from './PostItem';
import PostSkeleton from './PostSkeleton';

const PostFeed = ({ initialFeedType = 'all' }) => {
    const dispatch = useDispatch();
    const { posts, loading, isRefreshing, hasMore, page, error } = useSelector((state) => state.posts);
    const [feedType, setFeedType] = useState(initialFeedType); // 'all' or 'following'
    
    // Sentinel ref for infinite scroll
    const sentinelRef = useRef(null);

    // Initial fetch on feed type change
    useEffect(() => {
        if (feedType === 'all') {
            dispatch(fetchAllPosts());
        } else {
            dispatch(fetchFollowingPosts());
        }
    }, [dispatch, feedType]);

    // Infinite scroll observer
    const handleObserver = useCallback((entries) => {
        const target = entries[0];
        if (target.isIntersecting && hasMore && !isRefreshing && !loading) {
            dispatch(fetchMorePosts({ feedType, page }));
        }
    }, [hasMore, isRefreshing, loading, feedType, page, dispatch]);

    useEffect(() => {
        const option = {
            root: null,
            rootMargin: "20px",
            threshold: 0
        };
        const observer = new IntersectionObserver(handleObserver, option);
        if (sentinelRef.current) observer.observe(sentinelRef.current);
        
        return () => {
            if (sentinelRef.current) observer.unobserve(sentinelRef.current);
        }
    }, [handleObserver]);

    // Tabs Component
    const FeedTabs = () => (
        <div className="flex justify-center mb-6">
            <div className="inline-flex bg-[var(--bg-surface)] p-1 rounded-[var(--radius-full)] border border-[var(--border-subtle)] shadow-sm">
                <button
                    onClick={() => setFeedType('all')}
                    className={`px-6 py-1.5 text-sm font-medium rounded-[var(--radius-full)] transition-all duration-200 ${
                        feedType === 'all'
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] shadow-sm'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    Per te
                </button>
                <button
                    onClick={() => setFeedType('following')}
                    className={`px-6 py-1.5 text-sm font-medium rounded-[var(--radius-full)] transition-all duration-200 ${
                        feedType === 'following'
                            ? 'bg-[var(--accent-soft)] text-[var(--accent)] shadow-sm'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    Seguiti
                </button>
            </div>
        </div>
    );

    // Loading state: First load (Skeleton)
    if (loading && posts.length === 0) {
        return (
            <div className="space-y-6">
                <FeedTabs />
                <PostSkeleton />
                <PostSkeleton />
                <PostSkeleton />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Feed Tabs - Segmented Control */}
            <FeedTabs />

            {/* Silent Refresh Spinner (Top) */}
            {isRefreshing && (
                <div className="flex justify-center py-2">
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-[var(--border-subtle)] border-t-[var(--accent)]"></div>
                </div>
            )}

            {/* Error Message - Minimal Callout */}
            {error && (
                <div className="bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] p-4 flex items-start gap-3">
                    <div className="flex-shrink-0 mt-0.5">
                        <span className="flex h-4 w-4 rounded-full bg-[var(--accent)] items-center justify-center">
                            <span className="text-[var(--bg-base)] text-xs font-bold">!</span>
                        </span>
                    </div>
                    <div className="flex-1 text-sm text-[var(--text-secondary)]">
                        <p className="font-medium text-[var(--text-primary)] mb-0.5">Impossibile caricare i post</p>
                        {typeof error === 'string' ? error : error.message || 'Si è verificato un errore sconosciuto.'}
                    </div>
                </div>
            )}

            {/* Empty State */}
            {!loading && posts.length === 0 && !error && (
                <div className="text-center py-12 bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
                    <div className="h-12 w-12 mx-auto mb-3 text-[var(--text-muted)] opacity-50">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                        </svg>
                    </div>
                    <p className="text-[var(--text-secondary)] font-medium">Nessun post da mostrare</p>
                    <p className="text-[var(--text-muted)] text-sm mt-1">
                        {feedType === 'following' 
                            ? 'Segui altri utenti per vedere i loro post qui.' 
                            : 'Sii il primo a pubblicare qualcosa!'}
                    </p>
                </div>
            )}

            {/* Posts List */}
            <div className="space-y-6">
                {posts.map((post) => (
                    <PostItem key={post._id} post={post} />
                ))}
            </div>

            {/* Infinite Scroll Loading & Sentinel */}
            <div ref={sentinelRef} className="h-10 flex justify-center items-center">
                {hasMore && !error && (
                    <div className="animate-spin rounded-full h-5 w-5 border-2 border-[var(--border-subtle)] border-t-[var(--accent)]"></div>
                )}
                {!hasMore && posts.length > 0 && (
                    <p className="text-xs text-[var(--text-muted)] uppercase tracking-wider font-medium">
                        Hai visto tutto
                    </p>
                )}
            </div>
        </div>
    );
};

export default PostFeed;
