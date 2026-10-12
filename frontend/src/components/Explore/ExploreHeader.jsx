import { Search, X } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const ExploreHeader = ({
  activeTab: _activeTab = 'trend',
  onTabChange: _onTabChange,
  onFilterClick: _onFilterClick,
  searchQuery = '',
  onSearchChange,
  onSearchClear,
}) => {
  const { t } = useLanguage();

  return (
    <header className="sticky top-0 z-30 border-b border-[var(--border-subtle)] bg-[var(--bg-base)]/95 px-4 pb-2 pt-3 backdrop-blur-sm transition-all duration-300 sm:px-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 md:flex-row md:items-end md:gap-4">
        <div className="max-w-full space-y-1 text-center md:text-left">
          <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-[var(--text-primary)] sm:text-[28px]">
            {t('explore.title')}
          </h1>
          <p className="text-[13px] font-medium text-[var(--text-secondary)] sm:text-[14px]">
            {t('explore.subtitle')}
          </p>
        </div>

        <div className="w-full max-w-xl md:w-[26rem] md:flex-shrink-0">
          <label className="sr-only" htmlFor="explore-search">
            {t('common.search')}
          </label>
          <div className="glass-surface flex items-center gap-2 rounded-full border border-[var(--glass-border)] px-3 py-2.5 shadow-[var(--shadow-sm)] transition-all duration-200 focus-within:border-[var(--accent)] focus-within:shadow-[var(--shadow-hover)]">
            <Search className="h-4 w-4 flex-shrink-0 text-[var(--text-secondary)]" />
            <input
              id="explore-search"
              type="search"
              value={searchQuery}
              onChange={(event) => onSearchChange?.(event.target.value)}
              placeholder={t('explore.searchPlaceholder')}
              className="w-full min-w-0 border-none bg-transparent text-sm text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)]"
              autoComplete="off"
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={onSearchClear}
                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-transparent text-[var(--text-secondary)] transition-colors hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                aria-label={t('explore.resetFilters')}
              >
                <X className="h-4 w-4" />
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </header>
  );
};

export default ExploreHeader;

ExploreHeader.propTypes = {
  activeTab: PropTypes.any,
  onFilterClick: PropTypes.func,
  onTabChange: PropTypes.func,
  onSearchChange: PropTypes.func,
  onSearchClear: PropTypes.func,
  searchQuery: PropTypes.string,
};
