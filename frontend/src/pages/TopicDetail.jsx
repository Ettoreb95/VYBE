
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, Users, ChevronDown, Check } from 'lucide-react';
import { getTopicById, getThreadsByTopic } from '../data/mockTopics';
import ThreadCardReadOnly from '../components/Explore/ThreadCardReadOnly';

const TopicDetail = () => {
    const { topicId } = useParams();
    const navigate = useNavigate();
    
    // State
    const [topic, setTopic] = useState(null);
    const [threads, setThreads] = useState([]);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [sortBy, setSortBy] = useState('recent');
    const [isFollowing, setIsFollowing] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    // Fetch Topic Info
    useEffect(() => {
        const data = getTopicById(topicId);
        if (data) {
            setTopic(data);
            // Simulate random following state
            setIsFollowing(Math.random() > 0.5);
        } else {
            // Handle not found
            navigate('/not-found');
        }
    }, [topicId, navigate]);

    // Fetch Threads
    useEffect(() => {
        setIsLoading(true);
        // Simulate network delay
        setTimeout(() => {
            const result = getThreadsByTopic(topicId, page, 10, sortBy);
            
            if (page === 1) {
                setThreads(result.data);
            } else {
                setThreads(prev => [...prev, ...result.data]);
            }
            
            setHasMore(result.hasMore);
            setIsLoading(false);
        }, 500);
    }, [topicId, page, sortBy]);

    // Handlers
    const handleSortChange = (newSort) => {
        if (sortBy !== newSort) {
            setSortBy(newSort);
            setPage(1);
            setThreads([]); // Clear to show loading state or avoid mixing
        }
    };

    const handleLoadMore = () => {
        if (hasMore && !isLoading) {
            setPage(prev => prev + 1);
        }
    };

    const toggleFollow = () => {
        setIsFollowing(!isFollowing);
    };

    if (!topic) return null;

    return (
        <div className="min-h-screen bg-[var(--bg-app)] pb-20 md:pb-0">
            {/* Header */}
            <div className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)]">
                <div className="max-w-3xl mx-auto px-4 py-6">
                    <Link to="/topics" className="inline-flex items-center text-[var(--text-secondary)] hover:text-[var(--text-primary)] mb-4 transition-colors">
                        <ArrowLeft size={16} className="mr-1" />
                        Torna ai Topics
                    </Link>
                    
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className="w-16 h-16 rounded-[var(--radius-lg)] bg-[var(--bg-elevated)] flex items-center justify-center shadow-sm border border-[var(--border-subtle)] text-[var(--accent)]">
                                <topic.icon size={32} />
                            </div>
                            <div>
                                <h1 className="text-2xl font-bold text-[var(--text-primary)]">
                                    {topic.name}
                                </h1>
                                <div className="flex items-center gap-4 text-sm text-[var(--text-secondary)] mt-1">
                                    <span className="flex items-center gap-1">
                                        <Users size={14} />
                                        {topic.followers.toLocaleString()} followers
                                    </span>
                                </div>
                            </div>
                        </div>

                        <button 
                            onClick={toggleFollow}
                            className={`
                                flex items-center justify-center gap-2 px-6 py-2.5 rounded-[var(--radius-full)] font-medium transition-all duration-200
                                ${isFollowing 
                                    ? 'bg-[var(--bg-surface-highlight)] text-[var(--text-primary)] border border-[var(--border-medium)]' 
                                    : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)] shadow-md hover:shadow-lg'
                                }
                            `}
                        >
                            {isFollowing ? (
                                <>
                                    <Check size={16} />
                                    Seguito
                                </>
                            ) : (
                                'Segui Topic'
                            )}
                        </button>
                    </div>
                    
                    <p className="mt-4 text-[var(--text-secondary)] max-w-2xl leading-relaxed">
                        {topic.description}
                    </p>
                </div>
            </div>

            {/* Sticky Sort Bar */}
            <div className="sticky top-[60px] md:top-0 z-20 bg-[var(--bg-app)]/95 backdrop-blur-sm border-b border-[var(--border-subtle)] shadow-sm">
                <div className="max-w-3xl mx-auto px-4 py-3 flex items-center gap-1 overflow-x-auto scrollbar-hide">
                    {[
                        { id: 'recent', label: 'Recenti' },
                        { id: 'discussed', label: 'Più discussi' },
                        { id: 'trending', label: 'Trending' }
                    ].map((sortOption) => (
                        <button
                            key={sortOption.id}
                            onClick={() => handleSortChange(sortOption.id)}
                            className={`
                                px-4 py-1.5 rounded-[var(--radius-full)] text-sm font-medium whitespace-nowrap transition-colors
                                ${sortBy === sortOption.id 
                                    ? 'bg-[var(--text-primary)] text-[var(--bg-app)]' 
                                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-hover)]'
                                }
                            `}
                        >
                            {sortOption.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Thread List */}
            <div className="max-w-3xl mx-auto px-4 py-6 space-y-4">
                {threads.map((thread) => (
                    <ThreadCardReadOnly key={thread.id} thread={thread} />
                ))}

                {isLoading && (
                    <div className="flex justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                )}

                {!isLoading && threads.length === 0 && (
                    <div className="text-center py-12 text-[var(--text-secondary)]">
                        Nessun thread trovato in questo topic.
                    </div>
                )}

                {!isLoading && hasMore && (
                    <div className="flex justify-center pt-4 pb-8">
                        <button 
                            onClick={handleLoadMore}
                            className="px-6 py-2 rounded-[var(--radius-md)] border border-[var(--border-medium)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors font-medium"
                        >
                            Carica altri
                        </button>
                    </div>
                )}
                
                {!isLoading && !hasMore && threads.length > 0 && (
                    <div className="text-center py-8 text-[var(--text-disabled)] text-sm">
                        Hai visto tutti i thread.
                    </div>
                )}
            </div>
        </div>
    );
};

export default TopicDetail;
