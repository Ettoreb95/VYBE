import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const ExploreHeader = ({
  activeTab: _activeTab = 'trend',
  onTabChange: _onTabChange,
  onFilterClick: _onFilterClick,
}) => {
  const { t } = useLanguage();

  return (
    <header className="sticky top-[var(--header-height)] z-30 border-b border-[rgba(0,0,0,0.08)] bg-[var(--bg-base)]/95 px-4 py-4 backdrop-blur-sm transition-all duration-300 dark:border-[rgba(255,255,255,0.08)] sm:px-6">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-3 md:flex-row md:gap-0">
        {/* Left Side: Title & Subtitle */}
        <div className="space-y-1 text-center md:text-left">
          <h1 className="text-[24px] font-semibold leading-tight tracking-tight text-[var(--text-primary)] sm:text-[28px]">
            {t('explore.title')}
          </h1>
          <p className="text-[13px] font-medium text-[var(--text-secondary)] sm:text-[14px]">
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
