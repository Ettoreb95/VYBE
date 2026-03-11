import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import PostItem from '../Feed/PostItem';
import PropTypes from 'prop-types';

const ProfilePostsTab = ({ posts, isOwnProfile }) => {
  const { t } = useLanguage();
  
  if (posts.length > 0) {
    return (
      <div className="space-y-4">
        {posts.map(post => (
          <PostItem key={post._id} post={post} />
        ))}
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-8 text-center text-[var(--text-muted)]">
      <p>{t('profile.noPosts')}</p>
      {isOwnProfile && (
        <Link 
          to="/" 
          className="bg-[var(--accent)] text-white px-4 py-2 rounded-[var(--radius-md)] mt-3 inline-block hover:bg-[var(--accent-hover)] transition-colors"
        >
          {t('profile.createFirstPost')}
        </Link>
      )}
    </div>
  );
};

export default ProfilePostsTab;

ProfilePostsTab.propTypes = {
  isOwnProfile: PropTypes.any,
  posts: PropTypes.array,
};
