import React, { useEffect, useRef, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { fetchSubscribedThreads, fetchFriendThreads, setActiveTab, handleThreadUpdate } from '../../redux/threadSlice';
import ThreadItem from './ThreadItem';
import { useSocket } from '../../hooks/useSocket';

const ThreadFeed = () => {
    const dispatch = useDispatch();
    const { subscribed, friends, activeTab } = useSelector(state => state.threads);
    const { socket } = useSocket();
    
    // Determine current list
    const currentData = activeTab === 'subscribed' ? subscribed : friends;
    const { threads, loading, hasMore, page } = currentData;

    // Initial fetch
    useEffect(() => {
        if (activeTab === 'subscribed' && subscribed.threads.length === 0) {
            dispatch(fetchSubscribedThreads(1));
        } else if (activeTab === 'friends' && friends.threads.length === 0) {
            dispatch(fetchFriendThreads(1));
        }
    }, [activeTab, dispatch, subscribed.threads.length, friends.threads.length]);

    // Socket Listener
    useEffect(() => {
        if (!socket) return;

        const onThreadUpdate = (data) => {
            dispatch(handleThreadUpdate(data));
        };

        socket.on('thread_updated', onThreadUpdate);

        return () => {
            socket.off('thread_updated', onThreadUpdate);
        };
    }, [socket, dispatch]);

    // Infinite Scroll
    const observer = useRef();
    const lastThreadElementRef = useCallback(node => {
        if (loading) return;
        if (observer.current) observer.current.disconnect();
        observer.current = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting && hasMore) {
                if (activeTab === 'subscribed') {
                    dispatch(fetchSubscribedThreads(page + 1));
                } else {
                    dispatch(fetchFriendThreads(page + 1));
                }
            }
        });
        if (node) observer.current.observe(node);
    }, [loading, hasMore, activeTab, page, dispatch]);

    return (
        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] border border-[var(--border-subtle)] overflow-hidden mt-4">
            {/* Tabs */}
            <div className="flex border-b border-[var(--border-subtle)]">
                <button
                    onClick={() => dispatch(setActiveTab('subscribed'))}
                    className={`flex-1 py-3 text-sm font-medium transition-colors relative
                        ${activeTab === 'subscribed' ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}
                    `}
                >
                    Iscritti
                    {activeTab === 'subscribed' && (
                        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--accent)]" />
                    )}
                </button>
                <button
                    onClick={() => dispatch(setActiveTab('friends'))}
                    className={`flex-1 py-3 text-sm font-medium transition-colors relative
                        ${activeTab === 'friends' ? 'text-[var(--accent)]' : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'}
                    `}
                >
                    Amici
                    {activeTab === 'friends' && (
                        <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[var(--accent)]" />
                    )}
                </button>
            </div>

            {/* List */}
            <div className="divide-y divide-[var(--border-subtle)]">
                {threads.map((thread, index) => {
                    if (threads.length === index + 1) {
                        return (
                            <div ref={lastThreadElementRef} key={thread._id}>
                                <ThreadItem thread={thread} type={activeTab} />
                            </div>
                        );
                    } else {
                        return <ThreadItem key={thread._id} thread={thread} type={activeTab} />;
                    }
                })}
            </div>

            {/* Loading / Empty States */}
            {loading && (
                <div className="p-4 text-center text-[var(--text-secondary)]">
                    Caricamento...
                </div>
            )}
            
            {!loading && threads.length === 0 && (
                <div className="p-8 text-center text-[var(--text-tertiary)]">
                    Nessuna discussione trovata.
                </div>
            )}
        </div>
    );
};

export default ThreadFeed;
