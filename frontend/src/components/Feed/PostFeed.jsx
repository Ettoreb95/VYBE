import React, { useEffect, useState, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation } from 'react-router-dom';
import { fetchMorePosts, changeFeedType } from '../../redux/postSlice';
import useCurrentUser from '../../hooks/useCurrentUser';
import { useLanguage } from '../../contexts/LanguageContext';
import PostItem from './PostItem';
import PostSkeleton from './PostSkeleton';
import PropTypes from 'prop-types';

const PostFeed = ({ initialFeedType = 'subscribed_engagement', filterText = '', onResetFilter }) => {
    const dispatch = useDispatch();
    const location = useLocation();
    const { currentUser } = useCurrentUser();
    const { t } = useLanguage();
    const { posts, loading, isRefreshing, hasMore, page, error } = useSelector((state) => state.posts);
    const [feedType, setFeedType] = useState(initialFeedType); // 'subscribed_engagement', 'friends_content'
    const [timeRange, _setTimeRange] = useState('all'); // 'all', '7d', '30d'
    
    // Sentinel ref for infinite scroll
    const sentinelRef = useRef(null);

    // Client-side filtering
    const filteredPosts = React.useMemo(() => {
        if (!filterText) return posts;
        const lowerFilter = filterText.toLowerCase();
        return posts.filter(post => {
            const contentMatch = post.content?.toLowerCase().includes(lowerFilter);
            const authorMatch = post.author?.username?.toLowerCase().includes(lowerFilter);
            // Also check title if it exists (for threads)
            const titleMatch = post.title?.toLowerCase().includes(lowerFilter);
            return contentMatch || authorMatch || titleMatch;
        });
    }, [posts, filterText]);

    // Initial fetch on feed type change
    useEffect(() => {
        // Skip fetch in preview mode or demo mode (data injected by parent)
        if (location.pathname === '/preview-home' || currentUser?._id === 'mock-user-1') return;

        if (feedType === 'friends_content') {
            dispatch(changeFeedType({ feedType, timeRange }));
        } else {
            dispatch(changeFeedType(feedType));
        }
    }, [dispatch, feedType, timeRange, location.pathname, currentUser?._id]);


    // Infinite scroll observer
    const handleObserver = useCallback((entries) => {
        const target = entries[0];
        if (target.isIntersecting && hasMore && !isRefreshing && !loading) {
            if (location.pathname === '/preview-home' || currentUser?._id === 'mock-user-1') return;
            dispatch(fetchMorePosts({ feedType, page, timeRange }));
        }
    }, [hasMore, isRefreshing, loading, feedType, page, timeRange, dispatch, location.pathname, currentUser?._id]);

    useEffect(() => {
        const option = {
            root: null,
            rootMargin: "20px",
            threshold: 0
        };
        const observer = new IntersectionObserver(handleObserver, option);
        const sentinel = sentinelRef.current;
        if (sentinel) observer.observe(sentinel);
        
        return () => {
            if (sentinel) observer.unobserve(sentinel);
        }
    }, [handleObserver, feedType]);

    // Tabs Component
    const FeedTabs = () => (
        <div className="flex p-1 bg-[var(--bg-surface)] rounded-full border border-[var(--border-subtle)] shadow-sm w-fit mx-auto mb-6">
            <button
                onClick={() => setFeedType('subscribed_engagement')}
                className={`min-w-[120px] px-6 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ease-out whitespace-nowrap text-center ${
                    feedType === 'subscribed_engagement'
                        ? 'bg-[var(--accent)] text-white shadow-md transform scale-[1.02]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent'
                }`}
            >
                {t('feed.relevant')}
            </button>
            <button
                onClick={() => setFeedType('friends_content')}
                className={`min-w-[120px] px-6 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ease-out whitespace-nowrap text-center ${
                    feedType === 'friends_content'
                        ? 'bg-[var(--accent)] text-white shadow-md transform scale-[1.02]'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent'
                }`}
            >
                {t('feed.friends')}
            </button>
        </div>
    );

    // Loading state: First load (Skeleton)
    if (loading && posts.length === 0 && location.pathname !== '/preview-home') {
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
                        <p className="font-medium text-[var(--text-primary)] mb-0.5">Impossibile caricare i post / Unable to load posts</p>
                        <p>{typeof error === 'string' ? error : (error.message || 'Si è verificato un errore sconosciuto. / An unknown error occurred.')}</p>
                    </div>
                </div>
            )}

            {/* Empty State (No posts at all) */}
            {!loading && posts.length === 0 && !error && (
                <div className="text-center py-12 bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
                    <div className="h-12 w-12 mx-auto mb-3 text-[var(--text-muted)] opacity-50">
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                        </svg>
                    </div>
                    <p className="text-[var(--text-secondary)] font-medium">{t('common.noResults')}</p>
                    <p className="text-[var(--text-muted)] text-sm mt-1">
                        {feedType === 'friends_content' 
                            ? t('feed.noFriendsContent') 
                            : t('feed.noRelevantContent')}
                    </p>
                </div>
            )}

            {/* No Search Results State */}
            {!loading && posts.length > 0 && filteredPosts.length === 0 && (
                <div className="text-center py-12 bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
                    <div className="h-12 w-12 mx-auto mb-3 text-[var(--text-muted)] opacity-50">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                        </svg>
                    </div>
                    <p className="text-[var(--text-secondary)] font-medium">{t('common.noResults')}</p>
                    <p className="text-[var(--text-muted)] text-sm mt-1 mb-4">
                        {t('feed.noRelevantContent')}
                    </p>
                    {onResetFilter && (
                        <button
                            onClick={onResetFilter}
                            className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                        >
                            {t('feed.resetFilters')}
                        </button>
                    )}
                </div>
            )}

            {/* Posts List */}
            <div className="space-y-6">
                {filteredPosts.map((post) => (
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
                        {t('feed.seenAll')}
                    </p>
                )}
            </div>
        </div>
    );
};

export default PostFeed;

PostFeed.propTypes = {
  filterText: PropTypes.any,
  initialFeedType: PropTypes.any,
  onResetFilter: PropTypes.func,
};
