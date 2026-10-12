import React from 'react';
import PropTypes from 'prop-types';

const ProfileTabs = ({ activeTab, onTabChange, tabCounts }) => {
  return (
    <div className="flex border-b border-[var(--border-subtle)] mb-6">
      <button
        onClick={() => onTabChange('published')}
        className={`flex-1 py-3 text-center font-medium transition-colors ${
          activeTab === 'published'
            ? 'text-[var(--text-primary)] border-b-2 border-[var(--accent)] font-bold'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        Pubblicati
        {tabCounts?.published > 0 && (
          <span className="ml-1 text-xs bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded-full">
            {tabCounts.published}
          </span>
        )}
      </button>

      <button
        onClick={() => onTabChange('shared')}
        className={`flex-1 py-3 text-center font-medium transition-colors ${
          activeTab === 'shared'
            ? 'text-[var(--text-primary)] border-b-2 border-[var(--accent)] font-bold'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        Condivisi
        {tabCounts?.shared > 0 && (
          <span className="ml-1 text-xs bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded-full">
            {tabCounts.shared}
          </span>
        )}
      </button>

      <button
        onClick={() => onTabChange('interactions')}
        className={`flex-1 py-3 text-center font-medium transition-colors ${
          activeTab === 'interactions'
            ? 'text-[var(--text-primary)] border-b-2 border-[var(--accent)] font-bold'
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        Interazioni
        {tabCounts?.interactions > 0 && (
          <span className="ml-1 text-xs bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded-full">
            {tabCounts.interactions}
          </span>
        )}
      </button>
    </div>
  );
};

export default ProfileTabs;

ProfileTabs.propTypes = {
  activeTab: PropTypes.any,
  onTabChange: PropTypes.func,
  tabCounts: PropTypes.any,
};
