import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import PostItem from '../Feed/PostItem';
import PropTypes from 'prop-types';

const ProfileLikesTab = ({ interactionPosts }) => {
  const { t } = useLanguage();

  if (interactionPosts.length > 0) {
    return (
      <div className="space-y-4">
        {interactionPosts.map((post) => (
          <PostItem key={post._id} post={post} />
        ))}
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-8 text-center text-[var(--text-muted)]">
      <p>
        {t('profile.noInteractions') !== 'profile.noInteractions'
          ? t('profile.noInteractions')
          : 'Nessuna interazione ancora disponibile.'}
      </p>
    </div>
  );
};

export default ProfileLikesTab;

ProfileLikesTab.propTypes = {
  interactionPosts: PropTypes.array,
};
