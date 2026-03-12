import React from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const ProfileMediaTab = ({ posts }) => {
  const { t } = useLanguage();
  const mediaPosts = posts.filter(
    (p) => (p.mediaType === 'image' || p.mediaType === 'video') && p.mediaUrl,
  );

  if (mediaPosts.length > 0) {
    return (
      <div className="grid grid-cols-3 gap-1">
        {mediaPosts.map((p) => (
          <img
            key={p._id}
            src={p.mediaUrl}
            alt={t('profile.mediaAlt')}
            className="w-full aspect-square object-cover rounded bg-[var(--bg-elevated)]"
          />
        ))}
      </div>
    );
  }

  return (
    <div className="bg-[var(--bg-surface)] shadow-[var(--shadow-card)] rounded-[var(--radius-lg)] border border-[var(--border-subtle)] p-8 text-center text-[var(--text-muted)]">
      <p>{t('profile.noMedia')}</p>
    </div>
  );
};

export default ProfileMediaTab;

ProfileMediaTab.propTypes = {
  posts: PropTypes.array,
};
