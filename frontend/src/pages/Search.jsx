import React, { useEffect, useState } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { searchUsers } from '../api/userApi';
import { searchThreads } from '../api/threadApi';

const Search = () => {
    const location = useLocation();
    const query = new URLSearchParams(location.search).get('q');
    
    const [activeTab, setActiveTab] = useState('users'); // 'users' | 'threads'
    const [users, setUsers] = useState([]);
    const [threads, setThreads] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (!query) {
            setUsers([]);
            setThreads([]);
            return;
        }

        const fetchResults = async () => {
            setLoading(true);
            setError(null);
            try {
                // Execute both API calls in parallel
                const [usersData, threadsData] = await Promise.all([
                    searchUsers(query),
                    searchThreads(query)
                ]);

                setUsers(usersData.users || []);
                setThreads(threadsData.threads || []);
            } catch (err) {
                console.error("Search error:", err);
                setError("Si è verificato un errore durante la ricerca.");
            } finally {
                setLoading(false);
            }
        };

        fetchResults();
    }, [query]);

    if (!query) {
        return (
            <div className="flex justify-center items-center min-h-[50vh] text-[var(--text-secondary)]">
                Inserisci una parola chiave per iniziare la ricerca.
            </div>
        );
    }

    return (
        <div className="max-w-2xl mx-auto py-6 px-4">
            <h1 className="text-2xl font-bold mb-6 text-[var(--text-primary)]">
                Risultati per "{query}"
            </h1>

            {/* Tabs */}
            <div className="flex border-b border-[var(--border-subtle)] mb-6">
                <button
                    onClick={() => setActiveTab('users')}
                    className={`flex-1 pb-3 text-center font-medium transition-colors ${
                        activeTab === 'users'
                            ? 'text-[var(--accent)] border-b-2 border-[var(--accent)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    Persone ({users.length})
                </button>
                <button
                    onClick={() => setActiveTab('threads')}
                    className={`flex-1 pb-3 text-center font-medium transition-colors ${
                        activeTab === 'threads'
                            ? 'text-[var(--accent)] border-b-2 border-[var(--accent)]'
                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                >
                    Thread ({threads.length})
                </button>
            </div>

            {/* Loading State */}
            {loading && (
                <div className="flex justify-center py-12">
                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-[var(--border-subtle)] border-t-[var(--accent)]"></div>
                </div>
            )}

            {/* Error State */}
            {!loading && error && (
                <div className="text-center py-8 text-red-500 bg-red-50/10 rounded-lg border border-red-500/20">
                    {error}
                </div>
            )}

            {/* Content */}
            {!loading && !error && (
                <div className="space-y-4">
                    {/* Users Tab Content */}
                    {activeTab === 'users' && (
                        <div className="space-y-4">
                            {users.length === 0 ? (
                                <p className="text-center text-[var(--text-secondary)] py-8">
                                    Nessun utente trovato per "{query}"
                                </p>
                            ) : (
                                users.map(user => (
                                    <Link 
                                        key={user._id} 
                                        to={`/profile/${user.username}`}
                                        className="block bg-[var(--bg-surface)] p-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] hover:border-[var(--accent)] transition-colors shadow-[var(--shadow-card)]"
                                    >
                                        <div className="flex items-center gap-4">
                                            {/* Avatar */}
                                            <div className="h-12 w-12 rounded-full overflow-hidden bg-[var(--bg-elevated)] flex-shrink-0 border border-[var(--border-subtle)]">
                                                {user.profileImage ? (
                                                    <img 
                                                        src={user.profileImage} 
                                                        alt={user.username} 
                                                        className="h-full w-full object-cover"
                                                    />
                                                ) : (
                                                    <div className="h-full w-full flex items-center justify-center text-[var(--text-secondary)] font-bold text-lg">
                                                        {(user.username?.[0] || '?').toUpperCase()}
                                                    </div>
                                                )}
                                            </div>
                                            
                                            {/* Info */}
                                            <div className="flex-1 min-w-0">
                                                <h3 className="text-[var(--text-primary)] font-semibold truncate">
                                                    {user.username}
                                                </h3>
                                                {user.name && (
                                                    <p className="text-[var(--text-secondary)] text-sm truncate">
                                                        {user.name}
                                                    </p>
                                                )}
                                                {user.profession && (
                                                    <p className="text-[var(--accent)] text-xs mt-0.5 truncate">
                                                        {user.profession}
                                                    </p>
                                                )}
                                            </div>
                                        </div>
                                    </Link>
                                ))
                            )}
                        </div>
                    )}

                    {/* Threads Tab Content */}
                    {activeTab === 'threads' && (
                        <div className="space-y-4">
                            {threads.length === 0 ? (
                                <p className="text-center text-[var(--text-secondary)] py-8">
                                    Nessun thread trovato per "{query}"
                                </p>
                            ) : (
                                threads.map(thread => (
                                    <Link 
                                        key={thread._id} 
                                        to={`/thread/${thread._id}`}
                                        className="block bg-[var(--bg-surface)] p-4 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] hover:border-[var(--accent)] transition-colors shadow-[var(--shadow-card)]"
                                    >
                                        <div className="space-y-2">
                                            {/* Header: Author & Date */}
                                            <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                                                <span className="font-medium text-[var(--text-primary)]">
                                                    @{thread.author?.username || 'Unknown'}
                                                </span>
                                                <span>•</span>
                                                <span>
                                                    {new Date(thread.createdAt).toLocaleDateString()}
                                                </span>
                                            </div>

                                            {/* Title */}
                                            {thread.title && (
                                                <h3 className="text-[var(--text-primary)] font-bold text-lg leading-snug">
                                                    {thread.title}
                                                </h3>
                                            )}

                                            {/* Excerpt */}
                                            <p className="text-[var(--text-secondary)] text-sm line-clamp-2">
                                                {thread.content?.substring(0, 100)}
                                                {thread.content?.length > 100 ? '...' : ''}
                                            </p>

                                            {/* Hashtags */}
                                            {thread.hashtags && thread.hashtags.length > 0 && (
                                                <div className="flex flex-wrap gap-2 mt-2">
                                                    {thread.hashtags.map((tag, index) => (
                                                        <span 
                                                            key={index} 
                                                            className="text-xs text-[var(--accent)] bg-[var(--bg-elevated)] px-2 py-1 rounded-full"
                                                        >
                                                            {tag}
                                                        </span>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    </Link>
                                ))
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

export default Search;
