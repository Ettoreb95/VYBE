import React, { useState, useMemo, useEffect } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigate, useLocation, Link } from 'react-router-dom';
import { Bookmark, Heart, MessageCircle, ChevronUp, ChevronDown, Search, ArrowRight } from 'lucide-react';
import { getFavorites } from '../api/favoritesApi';
import { removePostFromFavorites } from '../redux/userSlice';
import { useToast } from '../components/ToastProvider';

// --- HELPER formatTimeAgo ---
const formatTimeAgo = (date) => {
    const seconds = Math.floor((new Date() - new Date(date)) / 1000);
    let interval = seconds / 31536000;
    if (interval > 1) return Math.floor(interval) + " anni fa";
    interval = seconds / 2592000;
    if (interval > 1) return Math.floor(interval) + " mesi fa";
    interval = seconds / 86400;
    if (interval > 1) return Math.floor(interval) + " giorni fa";
    interval = seconds / 3600;
    if (interval > 1) return Math.floor(interval) + " ore fa";
    interval = seconds / 60;
    if (interval > 1) return Math.floor(interval) + " min fa";
    return Math.floor(seconds) + " sec fa";
};

// --- COMPONENT STATE ---
const Favorites = () => {
    const navigate = useNavigate();
    const location = useLocation();
    const dispatch = useDispatch();
    const { addToast } = useToast();
    const currentUser = useSelector((state) => state.user.currentUser);
    const [favorites, setFavorites] = useState([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState(null);
    const [sortBy, setSortBy] = useState('data');     // 'titolo' | 'topic' | 'data' | 'autore'
    const [sortDir, setSortDir] = useState('desc');   // 'asc' | 'desc'
    
    // Fetch Favorites
    useEffect(() => {
        const fetchFavorites = async () => {
            setIsLoading(true);
            try {
                const data = await getFavorites();
                // Filter out null posts (e.g. deleted posts)
                setFavorites(data.filter(f => f.post));
                setError(null);
            } catch (err) {
                console.error("Failed to fetch favorites", err);
                setError("Impossibile caricare i preferiti. Riprova più tardi.");
            } finally {
                setIsLoading(false);
            }
        };

        fetchFavorites();
    }, []);
    
    // Get search query from URL
    const searchParams = new URLSearchParams(location.search);
    const searchQuery = searchParams.get('q') || '';
    
    // Initialize filterText with URL query or default empty string
    const [filterText, setFilterText] = useState(searchQuery);
    
    const [isRemoving, setIsRemoving] = useState(null);
    const [isMenuOpen, setIsMenuOpen] = useState(false);

    // Sync URL search param with filterText state
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const q = params.get('q') || '';
        if (q !== filterText) {
            setFilterText(q);
        }
    }, [location.search]);

    // Handle filter change: update URL which will trigger the effect above
    const handleFilterChange = (value) => {
        setFilterText(value); // Optimistic update
        
        const params = new URLSearchParams(location.search);
        if (value) {
            params.set('q', value);
        } else {
            params.delete('q');
        }
        
        // Use replace to avoid polluting history for every keystroke if typing fast
        // But for consistency with other pages, maybe push? 
        // Let's use replace for filtering as per standard practice here
        navigate(`${location.pathname}?${params.toString()}`, { replace: true });
    };

    // --- STEP 5: SORT LOGIC (useMemo) ---
    const sorted = useMemo(() => {
        let filtered = [...favorites];
        
        // Filtro client-side
        if (filterText) {
            const lowerFilter = filterText.toLowerCase();
            filtered = filtered.filter(f => 
                f.post.content.toLowerCase().includes(lowerFilter) ||
                (f.post.author?.username || '').toLowerCase().includes(lowerFilter) ||
                (f.post.topic || '').toLowerCase().includes(lowerFilter)
            );
        }

        return filtered.sort((a, b) => {
            let valA, valB;
            if (sortBy === 'titolo') {
                valA = a.post.content.slice(0, 60).toLowerCase();
                valB = b.post.content.slice(0, 60).toLowerCase();
            } else if (sortBy === 'topic') {
                valA = (a.post.topic || '').toLowerCase();
                valB = (b.post.topic || '').toLowerCase();
            } else if (sortBy === 'autore') {
                valA = (a.post.author?.username || '').toLowerCase();
                valB = (b.post.author?.username || '').toLowerCase();
            } else {
                // 'data': sort per savedAt
                valA = a.savedAt;
                valB = b.savedAt;
            }
            
            // Per i campi testuali (tutti tranne 'data'), usiamo localeCompare per ordinamento alfabetico corretto
            if (sortBy !== 'data') {
                return sortDir === 'asc' 
                    ? valA.localeCompare(valB)
                    : valB.localeCompare(valA);
            }
            
            // Per le date manteniamo la logica di confronto diretto
            if (valA < valB) return sortDir === 'asc' ? -1 : 1;
            if (valA > valB) return sortDir === 'asc' ? 1 : -1;
            return 0;
        });
    }, [favorites, sortBy, sortDir, filterText]);

    // --- STEP 6: REMOVE HANDLER ---
    const handleRemove = async (postId) => {
        setIsRemoving(postId);
        try {
            await dispatch(removePostFromFavorites(postId)).unwrap();
            
            // Wait for animation
            setTimeout(() => {
                setFavorites(prev => prev.filter(f => f.post?._id !== postId));
                setIsRemoving(null);
                addToast('Rimosso dai preferiti', 'success');
            }, 300);
        } catch (error) {
            console.error("Failed to remove favorite", error);
            setIsRemoving(null);
            addToast('Errore durante la rimozione', 'error');
        }
    };

    const handleNavigate = (post) => {
        if (!post) return;
        if (location.pathname.startsWith('/preview-')) {
            navigate(`/preview-thread/${post._id}`);
        } else {
            navigate(`/thread/${post._id}`);
        }
    };

    return (
        <div className="max-w-2xl mx-auto">
            {/* 【A】HEADER SEZIONE */}
            <h1 className="text-2xl font-bold text-[var(--text-primary)] mb-2 px-4 md:px-0">
                Preferiti
            </h1>
            <p className="text-sm text-[var(--text-muted)] mb-4 px-4 md:px-0">
                {sorted.length} thread salvati
            </p>

            <div className="flex items-center justify-between mb-4 px-4 md:px-0">
                <div className="relative">
                    <button
                        onClick={() => setIsMenuOpen(!isMenuOpen)}
                        className="flex items-center gap-2 px-3 py-1.5 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-secondary)] hover:border-[var(--border-medium)] transition-colors"
                    >
                        <span>Ordina per: {sortBy.charAt(0).toUpperCase() + sortBy.slice(1)}</span>
                        <ChevronDown size={14} className={`transition-transform duration-200 ${isMenuOpen ? 'rotate-180' : ''}`} />
                    </button>
                    
                    {isMenuOpen && (
                        <div className="absolute top-full left-0 mt-1 w-40 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-lg z-10 overflow-hidden py-1">
                            {['titolo', 'topic', 'data', 'autore'].map((value) => (
                                <button
                                    key={value}
                                    onClick={() => {
                                        setSortBy(value);
                                        setIsMenuOpen(false);
                                    }}
                                    className={`w-full text-left px-4 py-2 text-sm hover:bg-[var(--bg-hover)] transition-colors ${
                                        sortBy === value ? 'text-[var(--accent)] font-medium bg-[var(--accent-soft)]' : 'text-[var(--text-secondary)]'
                                    }`}
                                >
                                    {value.charAt(0).toUpperCase() + value.slice(1)}
                                </button>
                            ))}
                        </div>
                    )}
                </div>

                <button
                    onClick={() => setSortDir(prev => prev === 'asc' ? 'desc' : 'asc')}
                    className="p-1.5 rounded-[var(--radius-sm)] text-[var(--text-muted)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                    title={sortDir === 'asc' ? 'Ordine crescente' : 'Ordine decrescente'}
                >
                    {sortDir === 'asc' ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                </button>
            </div>

            <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] overflow-hidden border border-[var(--border-subtle)] mx-4 md:mx-0">
                {error ? (
                    <div className="p-8 text-center">
                        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--error-soft)] mb-4">
                            <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-[var(--error)]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                                <circle cx="12" cy="12" r="10"></circle>
                                <line x1="12" y1="8" x2="12" y2="12"></line>
                                <line x1="12" y1="16" x2="12.01" y2="16"></line>
                            </svg>
                        </div>
                        <p className="text-[var(--error)] font-medium">{error}</p>
                        <button 
                            onClick={() => window.location.reload()}
                            className="mt-4 px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                        >
                            Riprova
                        </button>
                    </div>
                ) : isLoading ? (
                    <div className="p-8 flex justify-center items-center">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--accent)]"></div>
                    </div>
                ) : sorted.length === 0 ? (
                    filterText ? (
                        <div className="p-8 text-center">
                            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--bg-base)] mb-4">
                                <Search className="w-8 h-8 text-[var(--text-muted)] opacity-50" />
                            </div>
                            <p className="text-[var(--text-secondary)] font-medium">Nessun risultato trovato</p>
                            <p className="text-[var(--text-muted)] text-sm mt-1 mb-4">
                                Nessun thread corrisponde alla tua ricerca "{filterText}".
                            </p>
                            <button
                                onClick={() => handleFilterChange('')}
                                className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                            >
                                Reset filtri
                            </button>
                        </div>
                    ) : (
                        <div className="p-8 text-center">
                            <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-[var(--bg-base)] mb-4">
                                <Bookmark className="w-8 h-8 text-[var(--text-muted)]" />
                            </div>
                            <p className="text-[var(--text-secondary)]">Nessun thread salvato.</p>
                        </div>
                    )
                ) : (
                    <div className="divide-y divide-[var(--border-subtle)]">
                        {sorted.map((fav) => (
                            <div
                                key={fav._id}
                                onClick={() => handleNavigate(fav.post)}
                                className={`flex items-start gap-3 p-4 hover:bg-[var(--bg-hover)] transition-all duration-300 cursor-pointer
                                    ${isRemoving === fav.post?._id ? 'opacity-0 -translate-x-4' : 'opacity-100 translate-x-0'}`}
                            >
                                {/* 【C1】AVATAR */}
                                {fav.post.author?.profileImage ? (
                                    <img 
                                        src={fav.post.author.profileImage} 
                                        alt={fav.post.author.username}
                                        className="w-10 h-10 rounded-full object-cover border border-[var(--border-subtle)] flex-shrink-0"
                                    />
                                ) : (
                                    <div className="w-10 h-10 rounded-full bg-[var(--accent-soft)] border border-[var(--border-subtle)] flex items-center justify-center text-[var(--accent)] font-semibold text-sm flex-shrink-0">
                                        {(fav.post.author?.username || '?').charAt(0).toUpperCase()}
                                    </div>
                                )}

                                {/* 【C2】CONTENT AREA */}
                                <div className="flex-1 min-w-0">
                                    {/* Riga 1: titolo (content) + badge topic */}
                                    <div className="flex items-center gap-2 mb-1">
                                        <span className="text-sm font-semibold text-[var(--text-primary)] truncate" title={fav.post.content}>
                                            {fav.post.content}
                                        </span>
                                        {fav.post.topic && (
                                            <span className="px-2 py-0.5 rounded-[var(--radius-full)] text-[10px] font-medium bg-[var(--accent-soft)] text-[var(--accent)] flex-shrink-0">
                                                {fav.post.topic}
                                            </span>
                                        )}
                                    </div>

                                    {/* Riga 2: autore */}
                                    <p className="text-sm text-[var(--text-secondary)] mb-2">
                                        Di {fav.post.author?.username}
                                    </p>

                                    {/* Riga 3: stats + timestamp */}
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--text-muted)]">
                                        <span className="flex items-center gap-1">
                                            <Heart size={12} /> {fav.post.likesCount}
                                        </span>
                                        <span className="flex items-center gap-1">
                                            <MessageCircle size={12} /> {fav.post.commentsCount}
                                        </span>
                                        <span className="hidden sm:inline">·</span>
                                        <span>pubblicato {formatTimeAgo(fav.post.createdAt)}</span>
                                        <span>·</span>
                                        <span>salvato {formatTimeAgo(fav.savedAt)}</span>
                                    </div>
                                </div>

                                {/* 【C3】BOTTONE RIMUOVI */}
                                <button
                                    onClick={(e) => {
                                        e.stopPropagation();
                                        handleRemove(fav.post._id);
                                    }}
                                    className="flex-shrink-0 self-start p-1.5 rounded-full text-[var(--accent)] hover:text-[var(--error)] hover:bg-[var(--bg-hover)] transition-colors"
                                    title="Rimuovi dai preferiti"
                                >
                                    <Bookmark size={16} fill="currentColor" />
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </div>
    );
};

export default Favorites;
