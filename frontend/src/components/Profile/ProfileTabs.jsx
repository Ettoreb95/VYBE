import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const ProfileTabs = ({ activeTab, onTabChange, tabCounts }) => {
  const { t } = useLanguage();

  return (
    <div className="flex border-b border-[var(--border-subtle)] mb-6">
      <button 
        onClick={() => onTabChange('posts')} 
        className={`flex-1 py-3 text-center font-medium transition-colors ${
          activeTab === 'posts' 
            ? 'text-[var(--text-primary)] border-b-2 border-[var(--accent)] font-bold' 
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        {t('profile.posts')}
        {tabCounts?.posts > 0 && (
          <span className="ml-1 text-xs bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded-full">
            {tabCounts.posts}
          </span>
        )}
      </button>
      
      <button 
        onClick={() => onTabChange('threads')} 
        className={`flex-1 py-3 text-center font-medium transition-colors ${
          activeTab === 'threads' 
            ? 'text-[var(--text-primary)] border-b-2 border-[var(--accent)] font-bold' 
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        {t('profile.threads') || 'Threads'}
        {tabCounts?.threads > 0 && (
          <span className="ml-1 text-xs bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded-full">
            {tabCounts.threads}
          </span>
        )}
      </button>
      
      <button 
        onClick={() => onTabChange('likes')} 
        className={`flex-1 py-3 text-center font-medium transition-colors ${
          activeTab === 'likes' 
            ? 'text-[var(--text-primary)] border-b-2 border-[var(--accent)] font-bold' 
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        {t('profile.likes')}
        {tabCounts?.likes > 0 && (
          <span className="ml-1 text-xs bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded-full">
            {tabCounts.likes}
          </span>
        )}
      </button>
      
      <button 
        onClick={() => onTabChange('media')} 
        className={`flex-1 py-3 text-center font-medium transition-colors ${
          activeTab === 'media' 
            ? 'text-[var(--text-primary)] border-b-2 border-[var(--accent)] font-bold' 
            : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
        }`}
      >
        {t('profile.media')}
        {tabCounts?.media > 0 && (
          <span className="ml-1 text-xs bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded-full">
            {tabCounts.media}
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
