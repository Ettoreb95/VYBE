import React from 'react';

const ProfileTabs = ({ activeTab, onTabChange, tabCounts }) => {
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
        Post
        {tabCounts?.posts > 0 && (
          <span className="ml-1 text-xs bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded-full">
            {tabCounts.posts}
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
        Media
        {tabCounts?.media > 0 && (
          <span className="ml-1 text-xs bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded-full">
            {tabCounts.media}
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
        Mi Piace
        {tabCounts?.likes > 0 && (
          <span className="ml-1 text-xs bg-[var(--bg-elevated)] px-1.5 py-0.5 rounded-full">
            {tabCounts.likes}
          </span>
        )}
      </button>
    </div>
  );
};

export default ProfileTabs;
