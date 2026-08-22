import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const ExploreHeader = ({
  activeTab: _activeTab = 'trend',
  onTabChange: _onTabChange,
  onFilterClick: _onFilterClick,
}) => {
  const { t } = useLanguage();

  return (
    <header className="sticky top-[var(--header-height)] z-30 border-b border-[rgba(0,0,0,0.08)] bg-[var(--bg-base)]/95 px-4 py-5 backdrop-blur-sm transition-all duration-300 dark:border-[rgba(255,255,255,0.08)] sm:px-6">
      <div className="mx-auto flex w-full max-w-7xl flex-col items-center justify-between gap-4 md:flex-row md:gap-0">
        {/* Left Side: Title & Subtitle */}
        <div className="text-center md:text-left space-y-1">
          <h1 className="text-[28px] font-semibold text-[var(--text-primary)] tracking-tight leading-tight">
            {t('explore.title')}
          </h1>
          <p className="text-[14px] text-[var(--text-secondary)] font-medium">
            {t('explore.subtitle')}
          </p>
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
};
