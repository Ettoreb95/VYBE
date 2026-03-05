
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { ArrowLeft, Users, ChevronDown, Check } from 'lucide-react';
import { getTopicById, getThreadsByTopic } from '../data/mockTopics';
import ThreadCardReadOnly from '../components/Explore/ThreadCardReadOnly';
import TopicQuickNav from '../components/Explore/TopicQuickNav';

const TopicDetail = () => {
    const { topicId } = useParams();
    const navigate = useNavigate();
    const location = useLocation();
    
    // State
    const [topic, setTopic] = useState(null);
    const [threads, setThreads] = useState([]);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    const [sortBy, setSortBy] = useState('recent');
    const [isFollowing, setIsFollowing] = useState(false);
    const [isLoading, setIsLoading] = useState(true);
    
    // Get search query from URL
    const searchParams = new URLSearchParams(location.search);
    const searchQuery = searchParams.get('q') || '';
    const [filterText, setFilterText] = useState(searchQuery);

    // Refs
    const lastRequestId = useRef(0);

    // Sync URL -> State
    useEffect(() => {
        setFilterText(searchQuery);
    }, [searchQuery]);

    // Handle filter change
    const handleFilterChange = (value) => {
        setFilterText(value);
        const params = new URLSearchParams(location.search);
        if (value) params.set('q', value);
        else params.delete('q');
        navigate(`${location.pathname}?${params.toString()}`, { replace: true });
    };

    // Filter threads - now handled by "server" (mock)
    const filteredThreads = threads;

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

    // Reset page and threads when filter/sort/topic changes
    useEffect(() => {
        setPage(1);
        setThreads([]);
    }, [topicId, sortBy, filterText]);

    // Fetch Threads
    useEffect(() => {
        setIsLoading(true);
        const currentRequestId = Date.now();
        lastRequestId.current = currentRequestId;

        // Simulate network delay
        const timer = setTimeout(() => {
            if (currentRequestId !== lastRequestId.current) return;

            const result = getThreadsByTopic(topicId, page, 10, sortBy, filterText);
            
            if (page === 1) {
                setThreads(result.data);
            } else {
                setThreads(prev => [...prev, ...result.data]);
            }
            
            setHasMore(result.hasMore);
            setIsLoading(false);
        }, 500);

        return () => clearTimeout(timer);
    }, [topicId, page, sortBy, filterText]);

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
            {/* Sticky Navigation Bar */}
            <div className="sticky top-[60px] md:top-0 z-30 bg-[var(--bg-app)]/95 backdrop-blur-md border-b border-[var(--border-subtle)] shadow-sm transition-all duration-300">
                <div className="max-w-3xl mx-auto px-4 py-2 flex flex-col gap-3">
                    {/* Unified Navigation & Controls */}
                    <div className="flex flex-col md:flex-row md:items-center gap-3 md:gap-4">
                        {/* Topic Navigation - Takes available space */}
                        <div className="flex-1 min-w-0 overflow-hidden">
                             <TopicQuickNav currentTopicId={topicId} />
                        </div>

                        {/* Controls Group - Search & Sort (Removed) */}
                    </div>
                </div>
            </div>

            {/* Header Content - Now scrolls under the sticky nav */}
            <div className="bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] pt-4 pb-8">
                <div className="max-w-3xl mx-auto px-4">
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

            {/* Pill Toggle Filters - Moved here and styled like Explore */}
            <div className="sticky top-[110px] md:top-[60px] z-20 flex justify-center py-4 pointer-events-none">
                <div className="flex p-1 bg-[var(--bg-surface)] rounded-full border border-[var(--border-subtle)] shadow-sm pointer-events-auto">
                    <button
                        onClick={() => handleSortChange('recent')}
                        className={`px-6 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ease-out whitespace-nowrap
                            ${sortBy === 'recent' 
                                ? 'bg-[var(--accent)] text-white shadow-md transform scale-[1.02]' 
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent'
                            }
                        `}
                    >
                        Recenti
                    </button>
                    <button
                        onClick={() => handleSortChange('discussed')}
                        className={`px-6 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ease-out whitespace-nowrap
                            ${sortBy === 'discussed' 
                                ? 'bg-[var(--accent)] text-white shadow-md transform scale-[1.02]' 
                                : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent'
                            }
                        `}
                    >
                        Popolari
                    </button>
                </div>
            </div>

            {/* Thread List */}
            <div className="max-w-3xl mx-auto px-4 pb-6 space-y-4">
                {filteredThreads.map((thread) => (
                    <ThreadCardReadOnly key={thread.id} thread={thread} />
                ))}

                {isLoading && (
                    <div className="flex justify-center py-8">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                )}

                {!isLoading && filteredThreads.length === 0 && (
                    <div className="text-center py-12 text-[var(--text-secondary)]">
                        {filterText ? (
                            <>
                                <p className="font-medium text-[var(--text-primary)]">Nessun risultato trovato</p>
                                <p className="mt-1">Nessun thread corrisponde a "{filterText}"</p>
                                <button 
                                     onClick={() => handleFilterChange('')}
                                     className="mt-4 text-[var(--accent)] hover:underline font-medium"
                                 >
                                     Cancella ricerca
                                 </button>
                            </>
                        ) : (
                            'Nessun thread trovato in questo topic.'
                        )}
                    </div>
                )}

                {!isLoading && hasMore && !filterText && (
                    <div className="flex justify-center pt-4 pb-8">
                        <button 
                            onClick={handleLoadMore}
                            className="px-6 py-2 rounded-[var(--radius-md)] border border-[var(--border-medium)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-hover)] transition-colors font-medium"
                        >
                            Carica altri
                        </button>
                    </div>
                )}
                
                {!isLoading && !hasMore && filteredThreads.length > 0 && (
                    <div className="text-center py-8 text-[var(--text-disabled)] text-sm">
                        Hai visto tutti i thread.
                    </div>
                )}
            </div>
        </div>
    );
};

export default TopicDetail;
