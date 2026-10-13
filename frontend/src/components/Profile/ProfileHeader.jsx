import React, { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import { useToast } from '../ToastProvider';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';
import { useFormatters } from '../../hooks/useFormatters';
import { buildUserBadges, buildBadgesFromPosts } from '../../utils/topicBadgeAdapter';
import { createReport } from '../../api/postApi';

const TOPIC_LABELS = {
  general: 'Generale',
  design: 'Design',
  visual: 'Visual',
  product: 'Prodotto',
  workflow: 'Workflow',
};

const normalizeBadgeTopic = (value) =>
  String(value || '')
    .trim()
    .toLowerCase()
    .replace(/^demo-thread-/, '');

const humanizeTopic = (value) => {
  const normalized = normalizeBadgeTopic(value);
  if (!normalized) return 'Tema';
  if (TOPIC_LABELS[normalized]) return TOPIC_LABELS[normalized];

  return normalized
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
};

const organizeBadges = (badges) => {
  const input = Array.isArray(badges) ? badges : [];
  const deduped = new Map();

  input.forEach((badge) => {
    const normalizedTopic = normalizeBadgeTopic(badge?.topic || badge?.threadName);
    if (!normalizedTopic) return;

    const current = deduped.get(normalizedTopic);
    if (!current || Number(badge?.level ?? 0) > Number(current?.level ?? 0)) {
      deduped.set(normalizedTopic, {
        ...badge,
        topic: normalizedTopic,
        threadName: humanizeTopic(badge?.threadName || badge?.topic),
        title: `${humanizeTopic(badge?.threadName || badge?.topic)} — ${badge?.label || 'Novizio'}`,
      });
    }
  });

  return Array.from(deduped.values()).sort((a, b) => {
    const levelDiff = Number(b?.level ?? 0) - Number(a?.level ?? 0);
    if (levelDiff !== 0) return levelDiff;
    return String(a?.threadName || '').localeCompare(String(b?.threadName || ''), 'it');
  });
};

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
  const [topicsOpen, setTopicsOpen] = useState(false);
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDescription, setReportDescription] = useState('');
  const [reportSubmitting, setReportSubmitting] = useState(false);
  const menuRef = useRef(null);
  let badges = buildUserBadges(profileUser);
  if (!badges || badges.length === 0) {
    badges = buildBadgesFromPosts(posts);
  }
  const organizedBadges = organizeBadges(badges);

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
    setReportReason('');
    setReportDescription('');
    setMenuOpen(false);
    setReportModalOpen(true);
  };

  const handleSubmitReport = async () => {
    if (!reportReason.trim() || !profileUser._id) return;
    setReportSubmitting(true);
    try {
      await createReport({
        targetType: 'user',
        targetId: profileUser._id,
        reason: reportReason,
        description: reportDescription.trim() || undefined,
      });
      addToast('Segnalazione inviata. Grazie per il tuo aiuto.', 'success');
      setReportModalOpen(false);
    } catch (err) {
      console.error('Error submitting report:', err);
      const msg = err?.response?.data?.message || 'Impossibile inviare la segnalazione';
      if (msg.toLowerCase().includes('already')) {
        addToast('Hai già segnalato questo profilo', 'info');
        setReportModalOpen(false);
      } else {
        addToast(msg, 'error');
      }
    } finally {
      setReportSubmitting(false);
    }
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
        <div className="flex flex-col items-center -mt-12 mb-4">
          <div className="relative">
            <div
              className={`h-24 w-24 rounded-full border-4 border-[var(--bg-surface)] overflow-hidden shadow-sm ${
                profileUser.profileImage ? 'bg-[var(--bg-surface)]' : 'bg-[var(--bg-elevated)]'
              }`}
            >
              {profileUser.profileImage ? (
                <img
                  src={profileUser.profileImage}
                  alt={profileUser.username}
                  className="h-full w-full object-cover"
                />
              ) : null}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap justify-center gap-4 items-center">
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
                  className="h-11 w-[132px] px-4 py-2 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] text-sm font-medium inline-flex items-center justify-center gap-2.5 transition-colors"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    className="h-[18px] w-[18px]"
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
                  className={`h-11 w-[132px] px-4 py-2 rounded-[var(--radius-md)] text-sm font-bold shadow-sm transition-colors ${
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
                    className="flex h-[44px] w-[44px] items-center justify-center rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)] transition-colors"
                  >
                    <span className="inline-flex h-5 w-5 items-center justify-center text-[26px] leading-none font-semibold">
                      ⋯
                    </span>
                  </button>

                  {menuOpen && (
                    <div
                      className="absolute right-0 mt-2 rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 shadow-[var(--shadow-card)] z-20"
                      style={{ width: '224px', minWidth: '224px' }}
                    >
                      <button
                        onClick={handleBlock}
                        className="flex min-h-[48px] w-full items-center justify-start rounded-[var(--radius-md)] px-4 py-3 text-left text-sm font-medium whitespace-nowrap text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]"
                      >
                        {t('profile.blockUser')}
                      </button>
                      <button
                        onClick={handleReport}
                        className="mt-1 flex min-h-[48px] w-full items-center justify-start rounded-[var(--radius-md)] px-4 py-3 text-left text-sm font-medium whitespace-nowrap text-[var(--accent)] transition-colors hover:bg-[var(--bg-hover)]"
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
        <div className="text-center">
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
          <div className="mt-4 max-w-2xl text-center text-[var(--text-primary)] mx-auto">
            <p>{profileUser.bio}</p>
          </div>
        )}

        {/* Metadata */}
        {(profileUser.location || profileUser.website || profileUser.createdAt) && (
          <div className="mt-3 flex flex-col items-center gap-3 text-sm text-[var(--text-secondary)]">
            <div className="flex items-center justify-center flex-wrap gap-4">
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

            {organizedBadges.length > 0 && (
              <div className="mt-1 w-full max-w-2xl rounded-[var(--radius-lg)] border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <button
                  type="button"
                  onClick={() => setTopicsOpen((prev) => !prev)}
                  aria-expanded={topicsOpen}
                  className="flex w-full items-center justify-between gap-3 rounded-[var(--radius-md)] text-left transition-colors hover:bg-[var(--bg-hover)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--accent)]/30"
                >
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[var(--text-secondary)]">
                      Argomenti
                    </p>
                    <p className="mt-1 text-sm text-[var(--text-secondary)]">
                      Le aree in cui pubblichi o interagisci di piu.
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <span className="rounded-full bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium text-[var(--text-secondary)]">
                      {organizedBadges.length}
                    </span>
                    <span
                      className={`flex h-8 w-8 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] transition-transform ${
                        topicsOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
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
                          d="m6 9 6 6 6-6"
                        />
                      </svg>
                    </span>
                  </div>
                </button>

                {topicsOpen && (
                  <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {organizedBadges.map((b) => (
                      <div
                        key={`${b.topic}-${b.level}`}
                        className="flex items-center justify-between gap-3 rounded-[var(--radius-md)] border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2.5"
                        title={b.title}
                      >
                        <div className="flex min-w-0 items-center gap-3">
                          <div
                            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full"
                            style={{ backgroundColor: b.color, color: '#fff' }}
                          >
                            <b.Icon size={15} />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-[var(--text-primary)]">
                              {b.threadName}
                            </p>
                            <p className="text-xs text-[var(--text-secondary)]">
                              Livello {b.label}
                            </p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Stats */}
        <div className="mt-6 grid w-full max-w-xl grid-cols-3 gap-3 border-t border-[var(--border-subtle)] pt-4 mx-auto">
          <div
            onClick={onShowPosts}
            className="flex min-h-[72px] cursor-pointer flex-col items-center justify-center rounded-[var(--radius-md)] p-2 text-center transition-colors hover:bg-[var(--bg-hover)]"
          >
            <span className="block text-xl font-bold text-[var(--text-primary)]">
              {formatters.compact(stats.postsCount)}
            </span>
            <span className="text-sm text-[var(--text-secondary)]">{t('profile.posts')}</span>
          </div>
          <div
            onClick={onShowFollowers}
            className="flex min-h-[72px] cursor-pointer flex-col items-center justify-center rounded-[var(--radius-md)] p-2 text-center transition-colors hover:bg-[var(--bg-hover)]"
          >
            <span className="block text-xl font-bold text-[var(--text-primary)]">
              {formatters.compact(stats.followersCount)}
            </span>
            <span className="text-sm text-[var(--text-secondary)]">{t('profile.followers')}</span>
          </div>
          <div
            onClick={onShowFollowing}
            className="flex min-h-[72px] cursor-pointer flex-col items-center justify-center rounded-[var(--radius-md)] p-2 text-center transition-colors hover:bg-[var(--bg-hover)]"
          >
            <span className="block text-xl font-bold text-[var(--text-primary)]">
              {formatters.compact(stats.followingCount)}
            </span>
            <span className="text-sm text-[var(--text-secondary)]">{t('profile.following')}</span>
          </div>
        </div>
      </div>

      {reportModalOpen && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-4 sm:items-center"
          onClick={() => !reportSubmitting && setReportModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[var(--border)] bg-[var(--bg-surface)] p-5 shadow-[var(--shadow-modal)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-[var(--text-primary)]">Segnala profilo</h2>
              <button
                type="button"
                onClick={() => !reportSubmitting && setReportModalOpen(false)}
                className="rounded-full p-1 text-[var(--text-muted)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                aria-label="Chiudi"
              >
                <X size={20} />
              </button>
            </div>
            <p className="mb-4 text-sm text-[var(--text-muted)]">
              Seleziona il motivo della segnalazione. Il nostro team la esaminerà.
            </p>
            <div className="mb-4 flex flex-col gap-2">
              {[
                { label: 'Spam', value: 'spam' },
                { label: 'Contenuto violento o di odio', value: 'hate_speech' },
                { label: 'Molestie o bullismo', value: 'harassment' },
                { label: 'Informazioni false', value: 'misinformation' },
                { label: 'Violenza', value: 'violence' },
                { label: 'Altro', value: 'other' },
              ].map(({ label, value }) => (
                <button
                  key={value}
                  type="button"
                  onClick={() => setReportReason(value)}
                  className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${
                    reportReason === value
                      ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <textarea
              value={reportDescription}
              onChange={(e) => setReportDescription(e.target.value)}
              placeholder="Dettagli aggiuntivi (opzionale)"
              rows={3}
              className="mb-4 w-full resize-none rounded-lg border border-[var(--border)] bg-[var(--bg-elevated)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportModalOpen(false)}
                disabled={reportSubmitting}
                className="rounded-lg px-4 py-2 text-sm font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] disabled:opacity-50"
              >
                Annulla
              </button>
              <button
                type="button"
                onClick={handleSubmitReport}
                disabled={!reportReason.trim() || reportSubmitting}
                className="rounded-lg bg-[var(--error)] px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {reportSubmitting ? 'Invio...' : 'Invia segnalazione'}
              </button>
            </div>
          </div>
        </div>
      )}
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
