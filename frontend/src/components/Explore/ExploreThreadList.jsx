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
  const filterBarClassName =
    'glass-surface mb-4 flex items-center justify-start gap-2 overflow-x-auto px-2 py-2 scrollbar-hide md:justify-center';
  const filterButtonClassName = (active) =>
    `whitespace-nowrap rounded-full border px-4 py-2.5 text-sm font-medium transition-all duration-200 ease-out sm:px-5 ${
      active
        ? 'border-[var(--glass-border)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
        : 'border-transparent bg-transparent text-[var(--text-secondary)] hover:-translate-y-0.5 hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)]/80 hover:text-[var(--text-primary)] hover:shadow-[var(--shadow-sm)]'
    }`;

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
      <div className="mx-auto w-full bg-transparent px-0">
        <div className="glass-surface mb-4 px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-2 sm:items-center sm:gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--text-muted)]">
                Explore
              </div>
              <div className="text-sm font-semibold text-[var(--text-primary)] sm:text-[15px]">
                Persone e thread da seguire
              </div>
            </div>
            <div className="max-w-full shrink-0 rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-3 py-1 text-[10px] font-medium text-[var(--text-secondary)] sm:text-[11px]">
              Curated discovery
            </div>
          </div>
        </div>

        <div className={filterBarClassName} role="tablist" aria-label={t('explore.title')}>
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => handleFilterClick(filter.id)}
              role="tab"
              aria-selected={activeFilter === filter.id}
              className={filterButtonClassName(activeFilter === filter.id)}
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
      <div className="mx-auto w-full px-0">
        <div className="glass-surface mb-4 px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-start justify-between gap-2 sm:items-center sm:gap-3">
            <div className="min-w-0">
              <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--text-muted)]">
                Explore
              </div>
              <div className="text-sm font-semibold text-[var(--text-primary)] sm:text-[15px]">
                Scopri conversazioni da seguire
              </div>
            </div>
            <div className="max-w-full shrink-0 rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-3 py-1 text-[10px] font-medium text-[var(--text-secondary)] sm:text-[11px]">
              Feed secondario
            </div>
          </div>
        </div>

        {/* Filter Section even if empty */}
        <div className={filterBarClassName}>
          {filters.map((filter) => (
            <button
              key={filter.id}
              type="button"
              onClick={() => handleFilterClick(filter.id)}
              role="tab"
              aria-selected={activeFilter === filter.id}
              className={filterButtonClassName(activeFilter === filter.id)}
            >
              {filter.label}
            </button>
          ))}
        </div>

        <div className="glass-surface flex flex-col items-center justify-center px-4 py-10 text-center sm:px-6">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] shadow-[var(--shadow-sm)]">
            <SearchX size={64} strokeWidth={1.5} />
          </div>
          <p className="mb-3 text-[16px] font-medium text-[var(--text-primary)]">
            {t('explore.empty.noNewThreads')}
          </p>
          <p className="mb-6 max-w-[34ch] text-sm leading-6 text-[var(--text-secondary)]">
            Nessun risultato disponibile in questo momento. Cambia filtro o torna a For you per
            riaprire il flusso di scoperta.
          </p>
          <button
            type="button"
            onClick={() => handleFilterClick('forYou')} // Reset to default or just trigger action
            className="rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-5 py-2 text-sm font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[var(--bg-hover)] hover:shadow-[var(--shadow-hover)] focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-1"
          >
            {t('explore.empty.changeFilters')}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full bg-transparent px-0">
      <div className="glass-surface mb-4 px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-start justify-between gap-2 sm:items-center sm:gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-medium uppercase tracking-[0.22em] text-[var(--text-muted)]">
              Explore
            </div>
            <div className="text-sm font-semibold text-[var(--text-primary)] sm:text-[15px]">
              Scopri thread e persone rilevanti
            </div>
          </div>
          <div className="max-w-full shrink-0 rounded-full border border-[var(--glass-border)] bg-[var(--bg-elevated)] px-3 py-1 text-[10px] font-medium text-[var(--text-secondary)] sm:text-[11px]">
            Discovery layer
          </div>
        </div>
      </div>

      {/* Filter Section */}
      <div className={filterBarClassName} role="tablist" aria-label={t('explore.title')}>
        {filters.map((filter) => (
          <button
            key={filter.id}
            type="button"
            onClick={() => handleFilterClick(filter.id)}
            role="tab"
            aria-selected={activeFilter === filter.id}
            className={filterButtonClassName(activeFilter === filter.id)}
          >
            {filter.label}
          </button>
        ))}
      </div>

      {/* Thread List Grid */}
      <div className="flex flex-col gap-4 sm:gap-5">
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
        <div className="glass-surface flex justify-center py-4">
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
