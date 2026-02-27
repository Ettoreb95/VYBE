import React, { useEffect, useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchAllPosts, fetchFollowingPosts } from '../../redux/postSlice';
import PostItem from './PostItem';

const PostFeed = () => {
    const dispatch = useDispatch();
    const { posts, loading, error } = useSelector((state) => state.posts);
    const [feedType, setFeedType] = useState('all'); // 'all' or 'following'

    useEffect(() => {
        if (feedType === 'all') {
            dispatch(fetchAllPosts());
        } else {
            dispatch(fetchFollowingPosts());
        }
    }, [dispatch, feedType]);

    if (loading && posts.length === 0) {
        return (
            <div className="flex justify-center items-center py-8">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-500"></div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex border-b border-gray-200 mb-4">
                <button
                    className={`flex-1 py-3 text-sm font-medium text-center transition-colors ${
                        feedType === 'all'
                            ? 'text-blue-600 border-b-2 border-blue-600'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                    onClick={() => setFeedType('all')}
                >
                    Per te
                </button>
                <button
                    className={`flex-1 py-3 text-sm font-medium text-center transition-colors ${
                        feedType === 'following'
                            ? 'text-blue-600 border-b-2 border-blue-600'
                            : 'text-gray-500 hover:text-gray-700'
                    }`}
                    onClick={() => setFeedType('following')}
                >
                    Seguiti
                </button>
            </div>

            {error && (
                <div className="bg-red-50 text-red-700 p-4 rounded-md">
                    Errore nel caricamento dei post: {error.message || 'Errore sconosciuto'}
                </div>
            )}

            {!loading && posts.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                    {feedType === 'all' 
                        ? "Nessun post ancora presente. Sii il primo a condividere qualcosa!" 
                        : "Nessun post dai profili seguiti. Cerca nuovi utenti da seguire!"}
                </div>
            ) : (
                posts.map((post) => (
                    <PostItem key={post._id} post={post} />
                ))
            )}
        </div>
    );
};

export default PostFeed;
