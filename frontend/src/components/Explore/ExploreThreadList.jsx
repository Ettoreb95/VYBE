import React, { useState, useRef, useCallback } from 'react';
import PropTypes from 'prop-types';
import { SearchX, Loader } from 'lucide-react';
import ThreadCardReadOnly from './ThreadCardReadOnly';
import { useLanguage } from '../../contexts/LanguageContext';
import ExploreUserList from './ExploreUserList';

const ExploreThreadList = ({
  threads = [],
  activeFilter: controlledFilter,
  onFilterChange,
  onLoadMore,
  hasMore,
  isExternalLoading,
  itemClassName = '',
  peopleUsers = [],
  isPeopleLoading,
  hasMorePeople,
  isPeopleLoadMoreLoading,
  onLoadMorePeople,
  onFollow,
  onUnfollow,
  followingIds = [],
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
    { id: 'trending', label: t('explore.filters.trending') },
    { id: 'people', label: t('explore.people') },
  ];

  // Infinite scroll logic
  const lastThreadElementRef = useCallback(
    (node) => {
      if (isLoadingMore || isExternalLoading) return;
      if (observer.current) observer.current.disconnect();

      observer.current = new IntersectionObserver((entries) => {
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
    },
    [isLoadingMore, isExternalLoading, hasMore, onLoadMore],
  );

  // Use full threads array directly if onLoadMore is provided
  const visibleThreads = threads;

  if (activeFilter === 'people') {
    return (
      <div className="w-full max-w-4xl mx-auto px-4 bg-transparent pt-24">
        <div
          className="fixed top-[168px] left-0 right-0 z-30 flex items-center justify-center gap-2 overflow-x-auto scrollbar-hide py-2 px-4 pointer-events-auto"
          role="tablist"
          aria-label={t('explore.title')}
        >
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => handleFilterClick(filter.id)}
              role="tab"
              aria-selected={activeFilter === filter.id}
              className={`px-6 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ease-out whitespace-nowrap
                                ${
                                  activeFilter === filter.id
                                    ? 'bg-[var(--accent)] text-white shadow-md transform scale-[1.02]'
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent'
                                }
                            `}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div role="region" aria-label={t('explore.people')} className="mt-2">
          <ExploreUserList
            users={peopleUsers}
            isLoading={Boolean(isPeopleLoading)}
            hasMore={Boolean(hasMorePeople)}
            isLoadMoreLoading={Boolean(isPeopleLoadMoreLoading)}
            onLoadMore={onLoadMorePeople}
            onFollow={onFollow}
            onUnfollow={onUnfollow}
            followingIds={followingIds}
          />
        </div>
      </div>
    );
  }

  // Empty State
  if (!threads || threads.length === 0) {
    return (
      <div className="w-full max-w-4xl mx-auto px-4">
        {/* Filter Section even if empty */}
        <div className="flex items-center gap-2 mb-6 overflow-x-auto pb-2 scrollbar-hide">
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => handleFilterClick(filter.id)}
              role="tab"
              aria-selected={activeFilter === filter.id}
              className={`
                                px-4 py-1.5 rounded-full text-sm font-medium transition-all duration-200 whitespace-nowrap
                                ${
                                  activeFilter === filter.id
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
            type="button"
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
    <div className="w-full max-w-4xl mx-auto px-4 bg-transparent pt-24">
      {/* Filter Section */}
      <div
        className="fixed top-[168px] left-0 right-0 z-30 flex items-center justify-center gap-2 overflow-x-auto scrollbar-hide py-2 px-4 pointer-events-auto"
        role="tablist"
        aria-label={t('explore.title')}
      >
        {filters.map((filter) => (
          <button
            key={filter.id}
            type="button"
            onClick={() => handleFilterClick(filter.id)}
            role="tab"
            aria-selected={activeFilter === filter.id}
            className={`px-6 py-1.5 rounded-full text-sm font-medium transition-all duration-200 ease-out whitespace-nowrap
                                ${
                                  activeFilter === filter.id
                                    ? 'bg-[var(--accent)] text-white shadow-md transform scale-[1.02]'
                                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] bg-transparent'
                                }
                            `}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {/* Thread List Grid */}
      <div className="flex flex-col gap-4">
        {visibleThreads.map((thread, index) => {
          if (index === visibleThreads.length - 1) {
            return (
              <div ref={lastThreadElementRef} key={thread.id}>
                <ThreadCardReadOnly thread={thread} className={itemClassName} />
              </div>
            );
          } else {
            return <ThreadCardReadOnly key={thread.id} thread={thread} className={itemClassName} />;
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
  activeFilter: PropTypes.oneOf(['forYou', 'trending', 'people']),
  onFilterChange: PropTypes.func,
  onLoadMore: PropTypes.func,
  hasMore: PropTypes.bool,
  isExternalLoading: PropTypes.bool,
  itemClassName: PropTypes.string,
  peopleUsers: PropTypes.arrayOf(PropTypes.object),
  isPeopleLoading: PropTypes.bool,
  hasMorePeople: PropTypes.bool,
  isPeopleLoadMoreLoading: PropTypes.bool,
  onLoadMorePeople: PropTypes.func,
  onFollow: PropTypes.func,
  onUnfollow: PropTypes.func,
  followingIds: PropTypes.arrayOf(PropTypes.string),
};

export default ExploreThreadList;
