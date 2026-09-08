import React from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../contexts/LanguageContext';
import { buildUserBadges, buildBadgesFromInterests } from '../../utils/topicBadgeAdapter';

const SimilarPersonCard = ({ person }) => {
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { id, avatar, name, handle, bio, affinity } = person;
  let badges = buildUserBadges(person);
  if (!badges || badges.length === 0) {
    badges = buildBadgesFromInterests(person?.affinity?.sharedInterests || []);
  }

  const handleProfileClick = () => {
    navigate(`/profile/${handle.replace('@', '')}`);
  };

  const handleFollowClick = (e) => {
    e.stopPropagation();
    // Placeholder for follow logic
    console.log(`Follow ${handle}`);
  };

  return (
    <div
      data-testid={`similar-person-card-${id}`}
      className="group flex flex-col items-center w-full min-h-[280px] h-auto p-4 bg-white dark:bg-[var(--bg-surface)] border border-[rgba(0,0,0,0.06)] dark:border-[var(--border-subtle)] rounded-xl transition-all duration-200 ease-out hover:shadow-lg hover:scale-[1.02]"
    >
      {/* Top Section: Avatar & Info */}
      <div className="flex flex-col items-center w-full">
        {/* Avatar */}
        <div className="w-16 h-16 rounded-full overflow-hidden bg-[var(--bg-elevated)] border border-[var(--border-subtle)] mb-3">
          {avatar ? (
            <img src={avatar} alt={name} className="w-full h-full object-cover" />
          ) : (
            <div className="w-full h-full flex items-center justify-center text-xl font-bold text-[var(--text-secondary)] bg-[var(--bg-elevated)]">
              {name[0]?.toUpperCase() || '?'}
            </div>
          )}
        </div>

        {/* Name & Handle */}
        <h3 className="w-full px-2 text-center text-[16px] font-semibold leading-tight text-[var(--text-primary)] line-clamp-2">
          {name}
        </h3>
        <span className="mt-0.5 break-all text-center text-[14px] font-medium text-[var(--text-secondary)]">
          {handle}
        </span>
        {badges.length > 0 && (
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1">
            {badges.map((b) => (
              <span
                key={`${b.topic}-${b.level}`}
                className="inline-flex items-center justify-center w-5 h-5 rounded-full"
                style={{ backgroundColor: b.color, color: '#fff' }}
                title={b.title}
              >
                <b.Icon size={12} />
              </span>
            ))}
          </div>
        )}

        {/* Bio */}
        <p
          className="mt-2 w-full line-clamp-3 px-2 text-center text-[13px] leading-relaxed text-[var(--text-secondary)]/80"
          title={bio}
        >
          {bio}
        </p>
      </div>

      {/* Middle Section: Affinity Badge */}
      <div className="w-full mt-3 px-2">
        <div className="bg-[var(--primary)]/5 dark:bg-[var(--primary)]/10 rounded-lg py-2 px-3 text-center">
          <p className="line-clamp-2 text-[12px] font-medium leading-relaxed text-[var(--primary)]">
            {affinity.commonThreads > 0
              ? t('explore.affinity.commonThreads', { count: affinity.commonThreads })
              : `${t('explore.affinity.interests')}: ${affinity.sharedInterests
                  .slice(0, 2)
                  .map((i) => `#${i}`)
                  .join(', ')}`}
          </p>
        </div>
      </div>

      {/* Bottom Section: Buttons - Pushed to bottom */}
      <div className="w-full mt-auto space-y-2">
        <button
          onClick={handleProfileClick}
          className="w-full py-2 bg-[var(--accent)] hover:bg-[var(--accent)]/90 text-white text-[14px] font-medium rounded-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--accent)] focus:ring-offset-1"
        >
          {t('explore.action.visitProfile')}
        </button>

        <button
          data-testid={`similar-follow-button-${id}`}
          onClick={handleFollowClick}
          className="w-full py-1.5 bg-transparent border border-[var(--border-subtle)] hover:bg-[var(--bg-hover)] text-[var(--text-primary)] text-[13px] font-medium rounded-lg transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-[var(--border-subtle)]"
        >
          {t('profile.follow')}
        </button>
      </div>
    </div>
  );
};

SimilarPersonCard.propTypes = {
  person: PropTypes.shape({
    id: PropTypes.oneOfType([PropTypes.string, PropTypes.number]).isRequired,
    avatar: PropTypes.string,
    name: PropTypes.string.isRequired,
    handle: PropTypes.string.isRequired,
    bio: PropTypes.string,
    affinity: PropTypes.shape({
      commonThreads: PropTypes.number,
      sharedInterests: PropTypes.arrayOf(PropTypes.string),
    }).isRequired,
  }).isRequired,
};

export default SimilarPersonCard;
