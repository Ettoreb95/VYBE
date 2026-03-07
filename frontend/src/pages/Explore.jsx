import React, { useState, useEffect, useCallback } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { useLocation, useNavigate } from 'react-router-dom';
import { setCurrentUser, updateFollowing } from '../redux/userSlice';
import ExploreHeader from '../components/Explore/ExploreHeader';
import ExploreThreadList from '../components/Explore/ExploreThreadList';
import SimilarPersonCard from '../components/Explore/SimilarPersonCard';
import ExploreUserList from '../components/Explore/ExploreUserList';
import { Users, Clock, SearchX } from 'lucide-react';
import { 
    getRecommendedThreads, 
    getTrendingThreads, 
    getCachedData, 
    setCachedData 
} from '../utils/mockExploreAlgorithms';
import client from '../api/client';
import { useLanguage } from '../contexts/LanguageContext';

const Explore = () => {
    const { t } = useLanguage();
    const dispatch = useDispatch();
    const location = useLocation();
    const navigate = useNavigate();
    const { currentUser } = useSelector((state) => state.user);

    // Header tabs: 'trend' | 'recent'
    const [headerTab, setHeaderTab] = useState('trend');
    
    // Right Column tabs: 'affini' | 'persone'
    const [rightTab, setRightTab] = useState('affini');
    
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
    
    // Real Users states
    const [allUsers, setAllUsers] = useState([]);
    const [peoplePage, setPeoplePage] = useState(1);
    const [hasMoreUsers, setHasMoreUsers] = useState(true);
    const [isLoadingRealUsers, setIsLoadingRealUsers] = useState(false);
    const [isLoadMorePeopleLoading, setIsLoadMorePeopleLoading] = useState(false);

    const handleHeaderTabChange = (tab) => {
        setHeaderTab(tab);
        if (tab === 'trend') setListFilter('trending');
        if (tab === 'recent') setListFilter('forYou');
    };

    const handleListFilterChange = (filter) => {
        setListFilter(filter);
        setPage(1);
        setThreads([]);
        setHasMore(true);
        setIsLoadingThreads(true);
        
        if (filter === 'trending') setHeaderTab('trend');
        if (filter === 'forYou') setHeaderTab('recent');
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

    const handleLoadMorePeople = useCallback(() => {
        if (!isLoadMorePeopleLoading && hasMoreUsers) {
            setPeoplePage(prev => prev + 1);
        }
    }, [isLoadMorePeopleLoading, hasMoreUsers]);

    // Follow/Unfollow Logic
    const handleFollowUser = async (userId) => {
        try {
            await client.post(`/user/follow/${userId}`);
            // Optimistic update in Redux
            if (currentUser) {
                dispatch(updateFollowing([...currentUser.following, userId]));
            }
        } catch (error) {
            console.error("Follow failed:", error);
        }
    };

    const handleUnfollowUser = async (userId) => {
        try {
            await client.post(`/user/unfollow/${userId}`);
            // Optimistic update in Redux
            if (currentUser) {
                dispatch(updateFollowing(currentUser.following.filter(id => id !== userId)));
            }
        } catch (error) {
            console.error("Unfollow failed:", error);
        }
    };

    // Fetch Threads Logic (Mock)
    useEffect(() => {
        if (location.pathname === '/preview-explore') {
            dispatch(setCurrentUser({
                _id: 'mock-user-1',
                username: 'PreviewUser',
                profileImage: 'https://api.dicebear.com/7.x/avataaars/svg?seed=PreviewUser',
                following: []
            }));
        }

        const fetchThreads = async () => {
            if (page === 1) {
                setIsLoadingThreads(true);
            } else {
                setIsLoadMoreLoading(true);
            }

            try {
                await new Promise(resolve => setTimeout(resolve, 800));
                
                let result;
                const cacheKey = `explore-${listFilter}-${timeRange}-${page}`;

                if (page === 1) {
                    const cached = getCachedData(cacheKey);
                    if (cached) {
                        setThreads(cached.data);
                        setHasMore(cached.hasMore);
                        setIsLoadingThreads(false);
                        return;
                    }
                }

                if (listFilter === 'forYou') {
                    result = getRecommendedThreads(page);
                } else {
                    result = getTrendingThreads(page, 20, timeRange);
                }

                if (page === 1) {
                    setThreads(result.data);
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

    // Fetch Similar People (Mock)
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

        if (rightTab === 'affini') {
            fetchPeople();
        }
    }, [rightTab]);

    // Fetch Real Users
    useEffect(() => {
        const fetchRealUsers = async () => {
            if (peoplePage === 1) {
                setIsLoadingRealUsers(true);
            } else {
                setIsLoadMorePeopleLoading(true);
            }

            try {
                const response = await client.get(`/user/discover?page=${peoplePage}&limit=10`);
                
                if (response.data.success) {
                    if (peoplePage === 1) {
                        setAllUsers(response.data.users);
                    } else {
                        setAllUsers(prev => [...prev, ...response.data.users]);
                    }
                    setHasMoreUsers(response.data.hasMore);
                }
            } catch (error) {
                console.error("Failed to fetch discover users:", error);
            } finally {
                setIsLoadingRealUsers(false);
                setIsLoadMorePeopleLoading(false);
            }
        };

        if (rightTab === 'persone') {
            fetchRealUsers();
        }
    }, [peoplePage, rightTab]);

    const handleFilterClick = () => {
        console.log('Filter clicked');
    };

    const displayedThreads = searchQuery 
        ? threads.filter(t => 
            t.title?.toLowerCase().includes(searchQuery.toLowerCase()) || 
            t.content?.toLowerCase().includes(searchQuery.toLowerCase()) ||
            t.author?.username?.toLowerCase().includes(searchQuery.toLowerCase())
          )
        : threads;

    return (
        <div className="relative min-h-screen bg-[var(--bg-base)]">
            <ExploreHeader 
                activeTab={headerTab} 
                onTabChange={handleHeaderTabChange} 
                onFilterClick={handleFilterClick} 
            />
            
            <div className="w-full max-w-[1400px] mx-auto px-4 lg:px-6 py-6 lg:py-8">
                <div className="grid grid-cols-1 lg:grid-cols-[1fr_360px] gap-8">
                    
                    {/* Left Column: Threads Feed */}
                    <div className="flex flex-col min-w-0">
                        {searchQuery && displayedThreads.length > 0 && (
                            <div className="mb-4 text-[var(--text-secondary)]">
                                {t('explore.resultsFor')} <span className="font-semibold text-[var(--text-primary)]">"{searchQuery}"</span>
                            </div>
                        )}

                        {searchQuery && displayedThreads.length === 0 && !isLoadingThreads && (
                            <div className="text-center py-12 bg-[var(--bg-surface)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)]">
                                <div className="h-12 w-12 mx-auto mb-3 text-[var(--text-muted)] opacity-50">
                                    <SearchX size={48} strokeWidth={1.5} />
                                </div>
                                <p className="text-[var(--text-secondary)] font-medium">{t('common.noResults')}</p>
                                <p className="text-[var(--text-muted)] text-sm mt-1 mb-4">
                                    {t('explore.noResultsDesc', { query: searchQuery })}
                                </p>
                                <button
                                    onClick={() => {
                                        setSearchQuery('');
                                        navigate(location.pathname, { replace: true });
                                    }}
                                    className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-medium)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-primary)] hover:bg-[var(--bg-hover)] transition-colors"
                                >
                                    {t('explore.resetFilters')}
                                </button>
                            </div>
                        )}

                        {listFilter === 'trending' && !searchQuery && (
                            <div className="flex items-center gap-2 mb-4 px-1">
                                <Clock size={16} className="text-[var(--text-secondary)]" />
                                <select 
                                    value={timeRange}
                                    onChange={(e) => handleTimeRangeChange(e.target.value)}
                                    className="bg-transparent text-sm font-medium text-[var(--text-secondary)] border-none focus:ring-0 cursor-pointer hover:text-[var(--text-primary)] transition-colors"
                                >
                                    <option value="all">{t('explore.timeRange.all')}</option>
                                    <option value="month">{t('explore.timeRange.month')}</option>
                                    <option value="week">{t('explore.timeRange.week')}</option>
                                </select>
                            </div>
                        )}

                        {isLoadingThreads ? (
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
                                onLoadMore={searchQuery ? null : handleLoadMore}
                                hasMore={searchQuery ? false : hasMore}
                                isExternalLoading={isLoadMoreLoading}
                            />
                        )}
                    </div>

                    {/* Right Column: People */}
                    <div className="flex flex-col gap-6">
                        <div className="sticky top-[100px]"> 
                            {/* Tabs for Right Column */}
                            <div className="flex items-center gap-6 mb-4 border-b border-[var(--border-subtle)] pb-1">
                                <button
                                    onClick={() => setRightTab('affini')}
                                    className={`
                                        text-sm font-medium pb-2 transition-all duration-200 relative
                                        ${rightTab === 'affini' 
                                            ? 'text-[var(--text-primary)]' 
                                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                        }
                                    `}
                                >
                                    {t('explore.tabs.similarPeople')}
                                    {rightTab === 'affini' && (
                                        <span className="absolute bottom-[-5px] left-0 w-full h-[2px] bg-[var(--accent)] rounded-t-full" />
                                    )}
                                </button>
                                <button
                                    onClick={() => setRightTab('persone')}
                                    className={`
                                        text-sm font-medium pb-2 transition-all duration-200 relative
                                        ${rightTab === 'persone' 
                                            ? 'text-[var(--text-primary)]' 
                                            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                                        }
                                    `}
                                >
                                    {t('explore.tabs.discoverPeople')}
                                    {rightTab === 'persone' && (
                                        <span className="absolute bottom-[-5px] left-0 w-full h-[2px] bg-[var(--accent)] rounded-t-full" />
                                    )}
                                </button>
                            </div>

                            {/* Content based on Tab */}
                            {rightTab === 'affini' ? (
                                isLoadingPeople ? (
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
                                    <div className="flex flex-col items-center justify-center p-8 bg-[var(--bg-surface)] rounded-xl border border-[var(--border-subtle)] text-center">
                                        <div className="w-12 h-12 text-[var(--text-secondary)] mb-3 opacity-50">
                                            <Users size={48} strokeWidth={1.5} />
                                        </div>
                                        <p className="text-[14px] text-[var(--text-secondary)] mb-4">
                                            {t('explore.addInterests')}
                                        </p>
                                        <button className="px-4 py-1.5 text-sm font-medium text-white bg-[var(--accent)] rounded-lg hover:bg-[var(--accent)]/90 transition-colors">
                                            {t('explore.editInterests')}
                                        </button>
                                    </div>
                                )
                            ) : (
                                <ExploreUserList 
                                    users={allUsers}
                                    isLoading={isLoadingRealUsers && peoplePage === 1}
                                    hasMore={hasMoreUsers}
                                    isLoadMoreLoading={isLoadMorePeopleLoading}
                                    onLoadMore={handleLoadMorePeople}
                                    onFollow={handleFollowUser}
                                    onUnfollow={handleUnfollowUser}
                                    followingIds={currentUser?.following || []}
                                />
                            )}
                        </div>
                    </div>

                </div>
            </div>
        </div>
    );
};

export default Explore;
