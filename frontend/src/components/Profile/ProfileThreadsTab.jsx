import React from 'react';
import PostItem from '../Feed/PostItem';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const ProfileThreadsTab = ({ posts }) => {
  const { t } = useLanguage();
  const threadPosts = posts.filter(
    (p) => Array.isArray(p.targetThreads) && p.targetThreads.length > 0,
  );

  if (threadPosts.length > 0) {
    return (
      <div className="space-y-4">
        {threadPosts.map((post) => (
          <PostItem key={post._id} post={post} />
        ))}
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-8 text-center text-[var(--text-muted)]">
      <p>{t('profile.noThreads') || 'Nessun thread'}</p>
    </div>
  );
};

export default ProfileThreadsTab;

ProfileThreadsTab.propTypes = {
  posts: PropTypes.array,
};
