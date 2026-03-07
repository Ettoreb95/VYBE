import React, { useState, useEffect, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { SearchX, Loader } from 'lucide-react';
import ThreadCardReadOnly from './ThreadCardReadOnly';
import { useLanguage } from '../../contexts/LanguageContext';

const ExploreThreadList = ({ 
    threads = [], 
    activeFilter: controlledFilter, 
    onFilterChange,
    onLoadMore,
    hasMore,
    isExternalLoading 
}) => {
    const { t } = useLanguage();
    // Internal state for filter if not controlled
    const [internalFilter, setInternalFilter] = useState('forYou');
    const activeFilter = controlledFilter !== undefined ? controlledFilter : internalFilter;

    // Internal Loading State (for local pagination simulation if needed)
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    
    // Observer for infinite scroll
    const observer = useRef();
    
    const handleFilterClick = (filter) => {
        if (onFilterChange) {
            onFilterChange(filter);
        } else {
            setInternalFilter(filter);
        }
    };

    const filters = [
        { id: 'forYou', label: t('explore.filters.forYou') },
        { id: 'trending', label: t('explore.filters.trending') }
    ];

    // Infinite scroll logic
    const lastThreadElementRef = useCallback(node => {
        if (isLoadingMore || isExternalLoading) return;
        if (observer.current) observer.current.disconnect();
        
        observer.current = new IntersectionObserver(entries => {
            if (entries[0].isIntersecting) {
                if (onLoadMore && hasMore) {
                    onLoadMore();
                } else if (!onLoadMore && hasMore) {
                    // Fallback to local simulation if no onLoadMore
                    setIsLoadingMore(true);
                    setTimeout(() => {
                        setIsLoadingMore(false);
                    }, 500);
                }
            }
        });
        
        if (node) observer.current.observe(node);
    }, [isLoadingMore, isExternalLoading, hasMore, onLoadMore]);

    // Use full threads array directly if onLoadMore is provided
    const visibleThreads = threads;

    // Empty State
    if (!threads || threads.length === 0) {
        return (
            <div className="w-full max-w-4xl mx-auto px-4">
                {/* Filter Section even if empty */}
                <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
                    {filters.map((filter) => (
                        <button
                            key={filter.id}
                            onClick={() => handleFilterClick(filter.id)}
                            className={`
                                px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200 whitespace-nowrap
                                ${activeFilter === filter.id 
                                    ? 'bg-[var(--accent)] text-white shadow-sm' 
                                    : 'bg-transparent border border-[rgba(0,0,0,0.1)] dark:border-[rgba(255,255,255,0.1)] text-[var(--text-secondary)] hover:bg-[rgba(0,0,0,0.02)] dark:hover:bg-[rgba(255,255,255,0.05)]'
                                }
                            `}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>

                <div className="flex flex-col items-center justify-center text-center py-12 px-4">
                    <div className="w-16 h-16 text-[var(--text-secondary)] mb-4 opacity-50">
                        <SearchX size={64} strokeWidth={1.5} />
                    </div>
                    <p className="text-[16px] text-[var(--text-secondary)] font-medium mb-6">
                        {t('explore.empty.noNewThreads')}
                    </p>
                    <button 
                        onClick={() => handleFilterClick('forYou')} // Reset to default or just trigger action
                        className="px-6 py-2 rounded-lg border border-[var(--border-subtle)] text-[var(--text-primary)] font-medium hover:bg-[var(--bg-hover)] transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-1"
                    >
                        {t('explore.empty.changeFilters')}
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="w-full max-w-4xl mx-auto px-4 bg-transparent">
            {/* Filter Section */}
            <div className="flex justify-center mb-8 sticky top-[144px] z-30 py-2 md:static md:p-0 md:mx-0 md:mb-8">
                <div className="flex p-1 bg-[var(--bg-surface)] rounded-full border border-[var(--border-subtle)] shadow-sm">
                    {filters.map((filter) => (
                        <button
                            key={filter.id}
                            onClick={() => handleFilterClick(filter.id)}
                            className={`px-6 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ease-out whitespace-nowrap
                                ${activeFilter === filter.id 
                                    ? 'bg-[var(--accent)] text-white shadow-md transform scale-[1.02]' 
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent'
                                }
                            `}
                        >
                            {filter.label}
                        </button>
                    ))}
                </div>
            </div>

            {/* Thread List Grid */}
            <div className="flex flex-col gap-4">
                {visibleThreads.map((thread, index) => {
                    if (index === visibleThreads.length - 1) {
                        return (
                            <div ref={lastThreadElementRef} key={thread.id}>
                                <ThreadCardReadOnly thread={thread} />
                            </div>
                        );
                    } else {
                        return (
                            <ThreadCardReadOnly key={thread.id} thread={thread} />
                        );
                    }
                })}
            </div>

            {/* Loading Indicator for Infinite Scroll */}
            {(isLoadingMore || isExternalLoading) && (
                <div className="flex justify-center py-6">
                    <Loader className="animate-spin text-[var(--accent)]" size={24} />
                </div>
            )}
        </div>
    );
};

ExploreThreadList.propTypes = {
    threads: PropTypes.arrayOf(PropTypes.object),
    activeFilter: PropTypes.oneOf(['forYou', 'trending']),
    onFilterChange: PropTypes.func,
    onLoadMore: PropTypes.func,
    hasMore: PropTypes.bool,
    isExternalLoading: PropTypes.bool
};

export default ExploreThreadList;
