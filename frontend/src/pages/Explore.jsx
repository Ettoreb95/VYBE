import React, { useState, useEffect, useCallback } from 'react';
import { useDispatch } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { setCurrentUser } from '../redux/userSlice';
import ExploreHeader from '../components/Explore/ExploreHeader';
import ExploreThreadList from '../components/Explore/ExploreThreadList';
import SimilarPersonCard from '../components/Explore/SimilarPersonCard';
import { Users, Clock } from 'lucide-react';
import { 
    getRecommendedThreads, 
    getTrendingThreads, 
    getCachedData, 
    setCachedData 
} from '../utils/mockExploreAlgorithms';

const Explore = () => {
    const dispatch = useDispatch();
    const location = useLocation();
    const navigate = useNavigate();

    // Header tabs: 'trend' | 'recent'
    const [headerTab, setHeaderTab] = useState('trend');
    
    // Thread List filters: 'forYou' | 'trending'
    const [listFilter, setListFilter] = useState('forYou');
    const [timeRange, setTimeRange] = useState('all'); // 'week' | 'month' | 'all'
    const [searchQuery, setSearchQuery] = useState('');

    // Sync with URL search params
    useEffect(() => {
        const params = new URLSearchParams(location.search);
        const q = params.get('q') || '';
        setSearchQuery(q);
    }, [location.search]);

    // Data states
    const [threads, setThreads] = useState([]);
    const [page, setPage] = useState(1);
    const [hasMore, setHasMore] = useState(true);
    
    // Loading states
    const [isLoadingThreads, setIsLoadingThreads] = useState(true);
    const [isLoadMoreLoading, setIsLoadMoreLoading] = useState(false);
    
    // People states
    const [similarPeople, setSimilarPeople] = useState([]);
    const [isLoadingPeople, setIsLoadingPeople] = useState(true);

    const handleHeaderTabChange = (tab) => {
        setHeaderTab(tab);
        if (tab === 'trend') setListFilter('trending');
        if (tab === 'recent') setListFilter('forYou'); // Map recent to forYou or create new logic
    };

    const handleListFilterChange = (filter) => {
        setListFilter(filter);
        setPage(1);
        setThreads([]);
        setHasMore(true);
        setIsLoadingThreads(true); // Trigger full reload
        
        // Sync logic: reverse
        if (filter === 'trending') setHeaderTab('trend');
        if (filter === 'forYou') setHeaderTab('recent'); // Approximate mapping
    };

    const handleTimeRangeChange = (range) => {
        setTimeRange(range);
        setPage(1);
        setThreads([]);
        setHasMore(true);
        setIsLoadingThreads(true);
    };

    const handleLoadMore = useCallback(() => {
        if (!isLoadMoreLoading && hasMore) {
            setPage(prev => prev + 1);
        }
    }, [isLoadMoreLoading, hasMore]);

    // Mock Fetch Logic
    useEffect(() => {
        // Mock user for preview
        if (location.pathname === '/preview-explore') {
            dispatch(setCurrentUser({
                _id: 'mock-user-1',
                username: 'PreviewUser',
                profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=PreviewUser',
            }));
        }

        const fetchThreads = async () => {
            if (page === 1) {
                setIsLoadingThreads(true);
            } else {
                setIsLoadMoreLoading(true);
            }

            try {
                // Simulate API delay
                await new Promise(resolve => setTimeout(resolve, 800));
                
                let result;
                const cacheKey = `explore-${listFilter}-${timeRange}-${page}`;

                // Try Cache for page 1
                if (page === 1) {
                    const cached = getCachedData(cacheKey);
                    if (cached) {
                        setThreads(cached.data);
                        setHasMore(cached.hasMore);
                        setIsLoadingThreads(false);
                        return;
                    }
                }

                // Fetch Data
                if (listFilter === 'forYou') {
                    result = getRecommendedThreads(page);
                } else {
                    result = getTrendingThreads(page, 20, timeRange);
                }

                if (page === 1) {
                    setThreads(result.data);
                    // Cache first page results
                    setCachedData(cacheKey, { data: result.data, hasMore: result.hasMore });
                } else {
                    setThreads(prev => [...prev, ...result.data]);
                }

                setHasMore(result.hasMore);
            } catch (error) {
                console.error("Failed to fetch explore threads:", error);
            } finally {
                setIsLoadingThreads(false);
                setIsLoadMoreLoading(false);
            }
        };

        fetchThreads();
    }, [listFilter, timeRange, page, location.pathname, dispatch]);

    useEffect(() => {
        const fetchPeople = async () => {
            setIsLoadingPeople(true);
            await new Promise(resolve => setTimeout(resolve, 1000));
            
            const people = Array.from({ length: 5 }).map((_, i) => ({
                id: `person-${i}`,
                avatar: undefined,
                name: `Nome Cognome ${i + 1}`,
                handle: `@username_${i + 1}`,
                bio: "Designer, Developer e appassionato di tecnologia. Mi piace costruire cose.",
                affinity: {
                    commonThreads: Math.floor(Math.random() * 5),
                    sharedInterests: ['Tech', 'Design', 'Startup', 'Art']
                }
            }));
            
            setSimilarPeople(people);
            setIsLoadingPeople(false);
        };

        fetchPeople();
    }, []);

    const handleFilterClick = () => {
        console.log('Filter clicked');
    };

    // Local filtering
    const displayedThreads = searchQuery 
        ? threads.filter(t => 
            t.title?.toLowerCase().includes(searchQuery.toLowerCase()) || 
            t.content?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            t.author?.username?.toLowerCase().includes(searchQuery.toLowerCase())
          )
        : threads;

    return (
        <div className="relative min-h-screen bg-[var(--bg-base)]">
            {/* Explore Header - Sticky */}
            <ExploreHeader 
                activeTab={headerTab} 
                onTabChange={handleHeaderTabChange} 
                onFilterClick={handleFilterClick} 
            />
            
            {/* Main Content Area */}
            <div className="w-full max-w-[1400px] mx-auto px-4 lg:px-6 py-6 lg:py-8">
                
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_320px] gap-8">
                    
                    {/* Left Column: Threads Feed */}
                    <div className="flex flex-col min-w-0">
                        {/* Search Results Message */}
                        {searchQuery && displayedThreads.length > 0 && (
                            <div className="mb-4 text-[var(--text-secondary)]">
                                Risultati per <span className="font-semibold text-[var(--text-primary)]">"{searchQuery}"</span>
                            </div>
                        )}

                        {/* No Results State */}
                        {searchQuery && displayedThreads.length === 0 && !isLoadingThreads && (
                            <div className="text-center py-12 bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
                                <div className="h-12 w-12 mx-auto mb-3 text-[var(--text-muted)] opacity-50">
                                    <svg xmlns="http://www.w3.org/2000/svg" className="h-12 w-12" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                    </svg>
                                </div>
                                <p className="text-[var(--text-secondary)] font-medium">Nessun risultato trovato</p>
                                <p className="text-[var(--text-muted)] text-sm mt-1 mb-4">
                                    Nessun thread corrisponde a "{searchQuery}"
                                </p>
                                <button
                                    onClick={() => {
                                        setSearchQuery('');
                                        navigate(location.pathname, { replace: true });
                                    }}
                                    className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                                >
                                    Reset filtri
                                </button>
                            </div>
                        )}

                        {/* Time Range Filter for Trending */}
                        {listFilter === 'trending' && !searchQuery && (
                            <div className="flex items-center gap-2 mb-4 px-1">
                                <Clock size={16} className="text-[var(--text-secondary)]" />
                                <select 
                                    value={timeRange}
                                    onChange={(e) => handleTimeRangeChange(e.target.value)}
                                    className="bg-transparent text-sm font-medium text-[var(--text-secondary)] border-none focus:ring-0 cursor-pointer hover:text-[var(--text-primary)] transition-colors"
                                >
                                    <option value="all">Tutto il tempo</option>
                                    <option value="month">Ultimo mese</option>
                                    <option value="week">Ultima settimana</option>
                                </select>
                            </div>
                        )}

                        {isLoadingThreads ? (
                            // Skeleton for Thread List
                            <div className="space-y-4">
                                {[1, 2, 3].map(i => (
                                    <div key={i} className="h-48 bg-[var(--bg-surface)] rounded-xl animate-pulse border border-[var(--border-subtle)]"></div>
                                ))}
                            </div>
                        ) : (
                            <ExploreThreadList 
                                threads={displayedThreads} 
                                activeFilter={listFilter}
                                onFilterChange={handleListFilterChange}
                                onLoadMore={searchQuery ? null : handleLoadMore} // Disable load more during local search
                                hasMore={searchQuery ? false : hasMore} // Disable infinite scroll during local search
                                isExternalLoading={isLoadMoreLoading}
                            />
                        )}
                    </div>

                    {/* Right Column: Similar People */}
                    <div className="flex flex-col gap-6">
                        
                        {/* Similar People Section */}
                        <div className="sticky top-[160px]"> 
                            <h2 className="text-[18px] font-semibold mb-4 text-[var(--text-primary)]">
                                Persone affini ai tuoi interessi
                            </h2>
                            
                            {isLoadingPeople ? (
                                // Skeleton for People
                                <div className="space-y-4">
                                    {[1, 2, 3].map(i => (
                                        <div key={i} className="h-[280px] bg-[var(--bg-surface)] rounded-xl animate-pulse border border-[var(--border-subtle)]"></div>
                                    ))}
                                </div>
                            ) : similarPeople.length > 0 ? (
                                <div className="flex flex-col gap-4">
                                    {similarPeople.map((person) => (
                                        <SimilarPersonCard key={person.id} person={person} />
                                    ))}
                                </div>
                            ) : (
                                // Empty State for People
                                <div className="flex flex-col items-center justify-center p-8 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] text-center">
                                    <div className="w-12 h-12 text-[var(--text-secondary)] mb-3 opacity-50">
                                        <Users size={48} strokeWidth={1.5} />
                                    </div>
                                    <p className="text-[14px] text-[var(--text-secondary)] mb-4">
                                        Aggiungi interessi al tuo profilo per trovare persone simili a te
                                    </p>
                                    <button className="px-4 py-1.5 text-sm font-medium text-white bg-[var(--accent)] rounded-lg hover:bg-[var(--accent)]/90 transition-colors">
                                        Modifica interessi
                                    </button>
                                </div>
                            )}
                        </div>

                    </div>

                </div>
            </div>
        </div>
    );
};

export default Explore;
