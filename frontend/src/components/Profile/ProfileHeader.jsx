import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '../ToastProvider';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';
import { useFormatters } from '../../hooks/useFormatters';
import { buildUserBadges, buildBadgesFromPosts } from '../../utils/topicBadgeAdapter';

const ProfileHeader = ({
  profileUser,
  stats,
  isOwnProfile,
  isFollowing,
  followLoading,
  onFollow,
  onShowFollowers,
  onShowFollowing,
  onShowPosts,
  onEditProfile,
  onBlock,
  posts = [],
}) => {
  const { t } = useLanguage();
  const formatters = useFormatters();
  const { addToast } = useToast();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  let badges = buildUserBadges(profileUser);
  if (!badges || badges.length === 0) {
    badges = buildBadgesFromPosts(posts);
  }

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleShare = () => {
    navigator.clipboard.writeText(window.location.href);
    addToast(t('profile.linkCopied'), 'success');
  };

  const handleBlock = async () => {
    if (onBlock) {
      await onBlock(profileUser._id);
    } else {
      addToast(t('accountSecurity.comingSoon'), 'info');
    }
    setMenuOpen(false);
  };

  const handleReport = () => {
    console.log('report', profileUser._id);
    addToast(t('accountSecurity.comingSoon'), 'info');
    setMenuOpen(false);
  };

  return (
    <>
      {/* Cover Photo */}
      <div className="h-32 bg-[var(--bg-elevated)] relative overflow-hidden">
        {profileUser.coverImage ? (
          <img
            src={profileUser.coverImage}
            alt={t('profile.coverAlt')}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-r from-[var(--accent-soft)] to-[var(--bg-elevated)] h-32"></div>
        )}
      </div>

      <div className="px-6 pb-6 relative">
        {/* Avatar & Actions Row */}
        <div className="flex justify-between items-end -mt-12 mb-4">
          <div className="relative">
            <div className="h-24 w-24 rounded-full border-4 border-[var(--bg-surface)] bg-[var(--bg-surface)] overflow-hidden shadow-sm">
              {profileUser.profileImage ? (
                <img
                  src={profileUser.profileImage}
                  alt={profileUser.username}
                  className="h-full w-full object-cover"
                />
              ) : (
                <div className="h-full w-full flex items-center justify-center bg-[var(--bg-elevated)] text-[var(--text-secondary)] text-3xl font-bold uppercase">
                  {profileUser.username?.[0] || 'U'}
                </div>
              )}
            </div>
          </div>

          <div className="flex space-x-3 mb-1 items-center">
            {/* Actions */}
            {isOwnProfile ? (
              <>
                <button
                  onClick={handleShare}
                  className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] shadow-sm transition-colors flex items-center gap-2"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
                    />
                  </svg>
                  {t('feed.share')}
                </button>

                <button
                  onClick={onEditProfile}
                  className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] shadow-sm transition-colors flex items-center gap-2"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M11 5h2M4 7h16M4 11h16M4 15h16M4 19h16"
                    />
                  </svg>
                  {t('profile.editProfile')}
                </button>

                <Link
                  to="/settings"
                  className="px-4 py-2 bg-[var(--bg-elevated)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] shadow-sm transition-colors flex items-center gap-2"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                    />
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                    />
                  </svg>
                  {t('navbar.settings')}
                </Link>
              </>
            ) : (
              <>
                <Link
                  to={`/messages?user=${profileUser._id}`}
                  className="px-4 py-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] text-sm font-medium flex items-center gap-2 transition-colors"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-4 w-4"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                    />
                  </svg>
                  {t('profile.message')}
                </Link>
                <button
                  onClick={onFollow}
                  disabled={followLoading}
                  className={`px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold shadow-sm transition-colors ${
                    isFollowing
                      ? 'bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-hover)] border border-[var(--border-subtle)]'
                      : 'bg-[var(--accent)] text-white hover:bg-[var(--accent-hover)]'
                  }`}
                >
                  {followLoading
                    ? '...'
                    : isFollowing
                      ? t('profile.unfollow')
                      : t('profile.follow')}
                </button>

                {/* Menu Dropdown */}
                <div className="relative" ref={menuRef}>
                  <button
                    onClick={() => setMenuOpen(!menuOpen)}
                    className="p-2 h-full flex items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <span className="text-xl leading-none block font-bold pb-1">⋯</span>
                  </button>

                  {menuOpen && (
                    <div className="absolute right-0 mt-2 w-48 bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-[var(--radius-md)] shadow-[var(--shadow-card)] z-20 overflow-hidden">
                      <button
                        onClick={handleBlock}
                        className="w-full text-left px-4 py-3 text-sm text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors border-b border-[var(--border-subtle)]"
                      >
                        {t('profile.blockUser')}
                      </button>
                      <button
                        onClick={handleReport}
                        className="w-full text-left px-4 py-3 text-sm text-[var(--accent)] hover:bg-[var(--bg-hover)] transition-colors"
                      >
                        {t('profile.reportUser')}
                      </button>
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        </div>

        {/* User Info */}
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">
            {profileUser.name || profileUser.username}
          </h1>
          <p className="text-[var(--text-secondary)]">@{profileUser.username}</p>
          {profileUser.profession && (
            <p className="text-[var(--accent)] mt-1 font-medium">{profileUser.profession}</p>
          )}
        </div>

        {/* Bio */}
        {profileUser.bio && (
          <div className="mt-4 text-[var(--text-primary)] max-w-2xl">
            <p>{profileUser.bio}</p>
          </div>
        )}

        {/* Metadata */}
        {(profileUser.location || profileUser.website || profileUser.createdAt) && (
          <div className="mt-3 flex flex-col gap-3 text-sm text-[var(--text-secondary)]">
            <div className="flex items-center flex-wrap gap-4">
              {profileUser.location && (
                <div className="flex items-center gap-1">
                  <span>📍</span>
                  <span>{profileUser.location}</span>
                </div>
              )}

              {profileUser.website && (
                <div className="flex items-center gap-1">
                  <span>🔗</span>
                  <a
                    href={profileUser.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-[var(--accent)] hover:underline"
                  >
                    {profileUser.website.replace(/^https?:\/\//, '')}
                  </a>
                </div>
              )}

              {profileUser.createdAt && (
                <div className="flex items-center gap-1">
                  <span>📅</span>
                  <span className="capitalize">
                    {t('profile.joinedDate')}{' '}
                    {formatters.date(profileUser.createdAt, { month: 'long', year: 'numeric' })}
                  </span>
                </div>
              )}
            </div>

            {/* Topic Badges under joined span */}
            {badges.length > 0 && (
              <div className="flex flex-wrap gap-3">
                {badges.map((b) => (
                  <div
                    key={`${b.topic}-${b.level}`}
                    className="flex items-center gap-2 px-3 py-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)]"
                  >
                    <div
                      className="w-6 h-6 rounded-full flex items-center justify-center"
                      style={{ backgroundColor: b.color, color: '#fff' }}
                      title={b.title}
                    >
                      <b.Icon size={14} />
                    </div>
                    <span className="text-sm font-medium text-[var(--text-primary)]">
                      {b.label}
                    </span>
                    <span className="text-sm text-[var(--text-secondary)]">{b.threadName}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Stats */}
        <div className="mt-6 flex space-x-8 border-t border-[var(--border-subtle)] pt-4">
          <div
            onClick={onShowPosts}
            className="text-center cursor-pointer hover:bg-[var(--bg-hover)] rounded-[var(--radius-md)] p-2 transition-colors"
          >
            <span className="block text-xl font-bold text-[var(--text-primary)]">
              {formatters.compact(stats.postsCount)}
            </span>
            <span className="text-sm text-[var(--text-secondary)]">{t('profile.posts')}</span>
          </div>
          <div
            onClick={onShowFollowers}
            className="text-center cursor-pointer hover:bg-[var(--bg-hover)] rounded-[var(--radius-md)] p-2 transition-colors"
          >
            <span className="block text-xl font-bold text-[var(--text-primary)]">
              {formatters.compact(stats.followersCount)}
            </span>
            <span className="text-sm text-[var(--text-secondary)]">{t('profile.followers')}</span>
          </div>
          <div
            onClick={onShowFollowing}
            className="text-center cursor-pointer hover:bg-[var(--bg-hover)] rounded-[var(--radius-md)] p-2 transition-colors"
          >
            <span className="block text-xl font-bold text-[var(--text-primary)]">
              {formatters.compact(stats.followingCount)}
            </span>
            <span className="text-sm text-[var(--text-secondary)]">{t('profile.following')}</span>
          </div>
        </div>
      </div>
    </>
  );
};

export default ProfileHeader;

ProfileHeader.propTypes = {
  followLoading: PropTypes.any,
  isFollowing: PropTypes.bool,
  isOwnProfile: PropTypes.any,
  onBlock: PropTypes.func,
  onEditProfile: PropTypes.func,
  onFollow: PropTypes.func,
  onShowFollowers: PropTypes.func,
  onShowFollowing: PropTypes.func,
  onShowPosts: PropTypes.func,
  profileUser: PropTypes.object,
  stats: PropTypes.any,
};
