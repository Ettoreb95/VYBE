import React, { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { searchAll } from '../api/searchApi';
import PropTypes from 'prop-types';

// --- Custom Hooks ---

// useDebounce hook defined inline as requested
function useDebounce(value, delay) {
    const [debouncedValue, setDebouncedValue] = useState(value);

    useEffect(() => {
        const handler = setTimeout(() => {
            setDebouncedValue(value);
        }, delay);

        return () => {
            clearTimeout(handler);
        };
    }, [value, delay]);

    return debouncedValue;
}

// --- Icons ---
const SearchIcon = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
    </svg>
);

const UserIcon = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} viewBox="0 0 24 24" fill="currentColor">
        <path fillRule="evenodd" d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z" clipRule="evenodd" />
    </svg>
);

// --- Components ---

const SkeletonLoader = () => (
    <div className="space-y-4 animate-pulse">
        <div className="h-20 bg-[var(--bg-elevated)] rounded-[var(--radius-md)]"></div>
        <div className="h-20 bg-[var(--bg-elevated)] rounded-[var(--radius-md)]"></div>
        <div className="h-20 bg-[var(--bg-elevated)] rounded-[var(--radius-md)]"></div>
    </div>
);

const EmptyState = () => (
    <div className="flex flex-col items-center justify-center py-20 text-[var(--text-muted)]">
        <div className="p-4 bg-[var(--bg-elevated)] rounded-full mb-4">
            <SearchIcon className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-medium text-[var(--text-primary)]">Inizia a cercare...</h3>
        <p className="text-sm mt-1">Trova persone, discussioni e argomenti su VYBE</p>
    </div>
);

const ErrorState = ({ message }) => (
    <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-[var(--radius-md)] text-red-500 text-sm text-center">
        {message}
    </div>
);

const UserCard = ({ user }) => (
    <Link 
        to={`/profile/${user.username}`}
        className="flex items-center gap-4 p-4 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] transition-colors group"
    >
        <div className="w-12 h-12 rounded-full bg-[var(--bg-elevated)] overflow-hidden flex-shrink-0 border border-[var(--border-subtle)]">
            {user.profileImage ? (
                <img src={user.profileImage} alt={user.username} className="w-full h-full object-cover" />
            ) : (
                <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                    <UserIcon className="w-6 h-6" />
                </div>
            )}
        </div>
        <div className="flex-1 min-w-0">
            <h4 className="font-bold text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
                @{user.username}
            </h4>
            {user.name && (
                <p className="text-sm text-[var(--text-secondary)] truncate">{user.name}</p>
            )}
            {user.profession && (
                <p className="text-xs text-[var(--text-muted)] truncate mt-0.5">{user.profession}</p>
            )}
        </div>
    </Link>
);

const ThreadCard = ({ thread }) => (
    <Link 
        to={`/thread/${thread._id}`}
        className="block p-4 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] transition-colors group"
    >
        <div className="flex items-start justify-between gap-4">
            <div className="flex-1 min-w-0 space-y-2">
                <div className="flex items-center gap-2 text-xs">
                    {thread.topic && (
                        <span className="px-2 py-0.5 rounded-full bg-[var(--accent)]/10 text-[var(--accent)] font-medium">
                            {thread.topic}
                        </span>
                    )}
                    <span className="text-[var(--text-muted)]">
                        {new Date(thread.createdAt).toLocaleDateString('it-IT', { day: 'numeric', month: 'short' })}
                    </span>
                </div>
                
                {thread.title && (
                    <h3 className="font-bold text-[var(--text-primary)] line-clamp-1 group-hover:text-[var(--accent)] transition-colors">
                        {thread.title}
                    </h3>
                )}
                
                <p className="text-sm text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                    {thread.content}
                </p>

                {thread.author && (
                    <div className="flex items-center gap-2 mt-2 pt-2 border-t border-[var(--border-subtle)]">
                        <div className="w-5 h-5 rounded-full bg-[var(--bg-elevated)] overflow-hidden flex-shrink-0">
                            {thread.author.profileImage ? (
                                <img src={thread.author.profileImage} alt={thread.author.username} className="w-full h-full object-cover" />
                            ) : (
                                <div className="w-full h-full flex items-center justify-center text-[var(--text-muted)]">
                                    <UserIcon className="w-3 h-3" />
                                </div>
                            )}
                        </div>
                        <span className="text-xs text-[var(--text-muted)] font-medium">
                            @{thread.author.username}
                            {thread.author.name && ` • ${thread.author.name}`}
                        </span>
                    </div>
                )}
            </div>
        </div>
    </Link>
);

const TopicCard = ({ topic }) => (
    <Link 
        to={`/topics?t=${topic.slug}`}
        className="flex items-center justify-between p-3 rounded-[var(--radius-md)] bg-[var(--bg-surface)] border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] hover:border-[var(--accent)] transition-all group"
    >
        <span className="font-medium text-[var(--text-primary)] group-hover:text-[var(--accent)]">
            #{topic.name}
        </span>
        <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-[var(--text-muted)] group-hover:text-[var(--accent)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
        </svg>
    </Link>
);

// --- Main Page Component ---

const Search = () => {
    const location = useLocation();
    const searchParams = new URLSearchParams(location.search);
    const q = searchParams.get('q') || '';
    
    // Debounce query (0ms requested for immediate reaction to URL changes, but kept 300ms logic for safety if needed later, using 0ms here effectively means direct reaction)
    // The requirement says "Debounce: usa un custom hook useDebounce(value, 300) definito inline nel file." AND "Al cambio di q esegui searchAll con debounce 0ms"
    // Since q comes from URL which is already debounced by the input, we can treat it as immediate.
    // However, to strictly follow instructions, I will use the hook but apply it to the effect dependency.
    const debouncedQuery = useDebounce(q, 0); 

    const [activeTab, setActiveTab] = useState('all');
    const [results, setResults] = useState({ users: [], threads: [], topics: [] });
    const [total, setTotal] = useState({ users: 0, threads: 0, topics: 0 });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [_searched, setSearched] = useState(false);

    useEffect(() => {
        const performSearch = async () => {
            if (!debouncedQuery || debouncedQuery.trim().length < 2) {
                setResults({ users: [], threads: [], topics: [] });
                setTotal({ users: 0, threads: 0, topics: 0 });
                setSearched(false);
                return;
            }

            setLoading(true);
            setError(null);

            try {
                // Always fetch 'all' to populate counts and initial data
                // Pagination not implemented in UI yet, defaulting to reasonable limit
                const data = await searchAll(debouncedQuery, 'all', 1, 20);
                
                setResults({
                    users: data.users || [],
                    threads: data.threads || [],
                    topics: data.topics || []
                });
                
                setTotal(data.total || { users: 0, threads: 0, topics: 0 });
                setSearched(true);
            } catch (err) {
                console.error("Search failed:", err);
                setError("Impossibile completare la ricerca. Riprova più tardi.");
            } finally {
                setLoading(false);
            }
        };

        performSearch();
    }, [debouncedQuery]);

    // Handle empty state
    if (!q) {
        return <EmptyState />;
    }

    const renderTabButton = (id, label, count) => (
        <button
            onClick={() => setActiveTab(id)}
            className={`
                flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors relative
                ${activeTab === id 
                    ? 'border-[var(--accent)] text-[var(--accent)]' 
                    : 'border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)]'}
            `}
        >
            {label}
            {count > 0 && (
                <span className={`
                    text-xs px-1.5 py-0.5 rounded-full 
                    ${activeTab === id 
                        ? 'bg-[var(--accent)] text-white' 
                        : 'bg-[var(--bg-elevated)] text-[var(--text-muted)]'}
                `}>
                    {count > 99 ? '99+' : count}
                </span>
            )}
        </button>
    );

    const renderContent = () => {
        if (loading) return <SkeletonLoader />;
        if (error) return <ErrorState message={error} />;
        
        if (activeTab === 'all') {
            const hasUsers = results.users.length > 0;
            const hasThreads = results.threads.length > 0;
            const hasTopics = results.topics.length > 0;

            if (!hasUsers && !hasThreads && !hasTopics) {
                return (
                    <div className="text-center py-12 text-[var(--text-muted)]">
                        Nessun risultato trovato per "{q}"
                    </div>
                );
            }

            return (
                <div className="space-y-8">
                    {/* Users Section */}
                    {hasUsers && (
                        <section>
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-bold text-[var(--text-primary)]">Persone</h2>
                                <button onClick={() => setActiveTab('users')} className="text-sm text-[var(--accent)] hover:underline">
                                    Vedi tutti →
                                </button>
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {results.users.slice(0, 3).map(user => (
                                    <UserCard key={user._id} user={user} />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Topics Section */}
                    {hasTopics && (
                        <section>
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-bold text-[var(--text-primary)]">Topic</h2>
                                <button onClick={() => setActiveTab('topics')} className="text-sm text-[var(--accent)] hover:underline">
                                    Vedi tutti →
                                </button>
                            </div>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                {results.topics.slice(0, 4).map((topic, idx) => (
                                    <TopicCard key={idx} topic={topic} />
                                ))}
                            </div>
                        </section>
                    )}

                    {/* Threads Section */}
                    {hasThreads && (
                        <section>
                            <div className="flex items-center justify-between mb-4">
                                <h2 className="text-lg font-bold text-[var(--text-primary)]">Discussioni</h2>
                                <button onClick={() => setActiveTab('threads')} className="text-sm text-[var(--accent)] hover:underline">
                                    Vedi tutti →
                                </button>
                            </div>
                            <div className="space-y-4">
                                {results.threads.slice(0, 3).map(thread => (
                                    <ThreadCard key={thread._id} thread={thread} />
                                ))}
                            </div>
                        </section>
                    )}
                </div>
            );
        }

        if (activeTab === 'users') {
            if (results.users.length === 0) return <div className="text-center py-12 text-[var(--text-muted)]">Nessun utente trovato.</div>;
            return (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {results.users.map(user => (
                        <UserCard key={user._id} user={user} />
                    ))}
                </div>
            );
        }

        if (activeTab === 'threads') {
            if (results.threads.length === 0) return <div className="text-center py-12 text-[var(--text-muted)]">Nessuna discussione trovata.</div>;
            return (
                <div className="space-y-4">
                    {results.threads.map(thread => (
                        <ThreadCard key={thread._id} thread={thread} />
                    ))}
                </div>
            );
        }

        if (activeTab === 'topics') {
            if (results.topics.length === 0) return <div className="text-center py-12 text-[var(--text-muted)]">Nessun topic trovato.</div>;
            return (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                    {results.topics.map((topic, idx) => (
                        <TopicCard key={idx} topic={topic} />
                    ))}
                </div>
            );
        }
    };

    return (
        <div className="min-h-screen bg-[var(--bg-base)] pb-20">
            {/* Header Area */}
            <div className="sticky top-0 z-10 bg-[var(--bg-base)]/95 backdrop-blur-sm border-b border-[var(--border-subtle)]">
                <div className="max-w-4xl mx-auto px-4 pt-6">
                    <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-4">
                        Risultati per "{q}"
                    </h1>
                    
                    {/* Tabs */}
                    <div className="flex overflow-x-auto scrollbar-hide -mb-px">
                        {renderTabButton('all', 'Tutti', 0)}
                        {renderTabButton('users', 'Utenti', total.users)}
                        {renderTabButton('threads', 'Thread', total.threads)}
                        {renderTabButton('topics', 'Topic', total.topics)}
                    </div>
                </div>
            </div>

            {/* Main Content */}
            <div className="max-w-4xl mx-auto px-4 py-6">
                {renderContent()}
            </div>
        </div>
    );
};

export default Search;

SearchIcon.propTypes = {
  className: PropTypes.string,
};

UserIcon.propTypes = {
  className: PropTypes.string,
};

ErrorState.propTypes = {
  message: PropTypes.any,
};

UserCard.propTypes = {
  user: PropTypes.object,
};

ThreadCard.propTypes = {
  thread: PropTypes.object,
};

TopicCard.propTypes = {
  topic: PropTypes.any,
};
