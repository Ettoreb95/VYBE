import React, { useEffect, useState, useRef } from 'react';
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
    useEffect(() => {
        const observer = new IntersectionObserver((entries) => {
            if (entries[0].isIntersecting && hasMore && !isRefreshing && !loading) {
                dispatch(fetchMorePosts({ feedType, page }));
            }
        }, { threshold: 0.1, rootMargin: '100px' });

        const currentSentinel = sentinelRef.current;
        if (currentSentinel) {
            observer.observe(currentSentinel);
        }

        return () => {
            if (currentSentinel) {
                observer.unobserve(currentSentinel);
            }
        };
    }, [hasMore, isRefreshing, loading, feedType, page, dispatch]);

    // Loading state: First load (Skeleton)
    if (loading && posts.length === 0) {
        return (
            <div className="space-y-6">
                <div className="flex border-b border-gray-200 mb-4">
                    <button className="flex-1 py-3 text-sm font-medium text-center text-primary border-b-2 border-primary">
                        {feedType === 'all' ? 'Per te' : 'Seguiti'}
                    </button>
                    <button className="flex-1 py-3 text-sm font-medium text-center text-gray-500">
                        {feedType === 'all' ? 'Seguiti' : 'Per te'}
                    </button>
                </div>
                <PostSkeleton />
                <PostSkeleton />
                <PostSkeleton />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Feed Tabs */}
            <div className="flex border-b border-gray-200 mb-4">
                <button
                    className={`flex-1 py-3 text-sm font-medium text-center transition-colors ${
                        feedType === 'all'
                            ? 'text-primary border-b-2 border-primary'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                    onClick={() => setFeedType('all')}
                >
                    Per te
                </button>
                <button
                    className={`flex-1 py-3 text-sm font-medium text-center transition-colors ${
                        feedType === 'following'
                            ? 'text-primary border-b-2 border-primary'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                    onClick={() => setFeedType('following')}
                >
                    Seguiti
                </button>
            </div>

            {/* Silent Refresh Spinner (Top) */}
            {isRefreshing && (
                <div className="flex justify-center py-2">
                    <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-primary"></div>
                </div>
            )}

            {/* Error Message */}
            {error && (
                <div className="bg-red-50 text-red-700 p-4 rounded-md">
                    Errore nel caricamento dei post: {typeof error === 'string' ? error : error.message || 'Errore sconosciuto'}
                </div>
            )}

            {/* Posts List */}
            {posts.length === 0 && !loading ? (
                <div className="text-center py-8 text-gray-500">
                    {feedType === 'all' 
                        ? "Nessun post ancora presente. Sii il primo a condividere qualcosa!" 
                        : "Nessun post dai profili seguiti. Cerca nuovi utenti da seguire!"}
                </div>
            ) : (
                <>
                    {posts.map((post) => (
                        <PostItem key={post._id} post={post} />
                    ))}
                    
                    {/* Sentinel Element */}
                    <div ref={sentinelRef} className="h-4 w-full" />
                </>
            )}

            {/* End of Content Message */}
            {!hasMore && posts.length > 0 && (
                <div className="text-center py-6 text-gray-500 font-medium">
                    Hai visto tutto!
                </div>
            )}
        </div>
    );
};

export default PostFeed;
