import React from 'react';
import PropTypes from 'prop-types';
import { useNavigate } from 'react-router-dom';
import { UserPlus, UserCheck } from 'lucide-react';
import { useLanguage } from '../../contexts/LanguageContext';

const ExploreUserCard = ({ user, isFollowing = false, onFollow, onUnfollow }) => {
    const navigate = useNavigate();
    const { t } = useLanguage();
    const { _id, username, name, profileImage, bio, profession, followersCount } = user;

    const handleCardClick = () => {
        navigate(`/profile/${username}`);
    };

    const handleFollowClick = (e) => {
        e.stopPropagation();
        if (isFollowing) {
            onUnfollow(_id);
        } else {
            onFollow(_id);
        }
    };

    const formatFollowers = (count) => {
        if (!count) return '0';
        if (count >= 1000000) return `${(count / 1000000).toFixed(1)}M`;
        if (count >= 1000) return `${(count / 1000).toFixed(1)}k`;
        return count.toString();
    };

    const initials = name ? name.charAt(0).toUpperCase() : username ? username.charAt(0).toUpperCase() : '?';

    return (
        <div 
            data-testid={`user-card-${_id}`}
            onClick={handleCardClick}
            className="flex flex-col w-full bg-[var(--bg-surface)] border border-[var(--border-subtle)] rounded-xl p-4 cursor-pointer transition-all duration-200 hover:shadow-md hover:border-[var(--accent)]/30 group"
        >
            <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                    {/* Avatar */}
                    <div className="w-12 h-12 rounded-full overflow-hidden bg-[var(--accent)]/20 border border-[var(--border-subtle)] flex-shrink-0 flex items-center justify-center">
                        {profileImage ? (
                            <img src={profileImage} alt={username} className="w-full h-full object-cover" />
                        ) : (
                            <span className="text-lg font-bold text-[var(--accent)]">
                                {initials}
                            </span>
                        )}
                    </div>
                    
                    {/* Name & Handle */}
                    <div className="flex flex-col min-w-0">
                        <h3 className="font-semibold text-[var(--text-primary)] truncate leading-tight">
                            {name || username}
                        </h3>
                        <span className="text-sm text-[var(--text-secondary)] truncate">
                            @{username}
                        </span>
                        {profession && (
                            <span className="text-xs text-[var(--text-muted)] mt-0.5 truncate">
                                {profession}
                            </span>
                        )}
                    </div>
                </div>
            </div>

            {/* Bio */}
            <p className="text-sm text-[var(--text-secondary)] line-clamp-2 mb-4 min-h-[2.5em] flex-grow">
                {bio || t('profile.noBio')}
            </p>

            {/* Footer: Followers & Action Button */}
            <div className="flex items-center justify-between mt-auto pt-3 border-t border-[var(--border-subtle)]">
                <div className="flex flex-col">
                    <span className="text-sm font-bold text-[var(--text-primary)]">
                        {formatFollowers(followersCount)}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                        {t('profile.followers')}
                    </span>
                </div>

                <button
                    data-testid={`follow-button-${_id}`}
                    onClick={handleFollowClick}
                    className={`
                        px-4 py-1.5 rounded-lg text-sm font-medium transition-all duration-200 flex items-center gap-1.5
                        ${isFollowing 
                            ? 'bg-transparent border border-[var(--border-subtle)] text-[var(--text-primary)] hover:bg-[var(--bg-base)]' 
                            : 'bg-[var(--accent)] text-white hover:bg-[var(--accent)]/90 shadow-sm hover:shadow'
                        }
                    `}
                >
                    {isFollowing ? (
                        <>
                            <UserCheck size={16} />
                            <span>{t('profile.followingAction')}</span>
                        </>
                    ) : (
                        <>
                            <UserPlus size={16} />
                            <span>{t('profile.followAction')}</span>
                        </>
                    )}
                </button>
            </div>
        </div>
    );
};

ExploreUserCard.propTypes = {
    user: PropTypes.shape({
        _id: PropTypes.string.isRequired,
        username: PropTypes.string.isRequired,
        name: PropTypes.string,
        profileImage: PropTypes.string,
        bio: PropTypes.string,
        profession: PropTypes.string,
        followersCount: PropTypes.number
    }).isRequired,
    isFollowing: PropTypes.bool,
    onFollow: PropTypes.func.isRequired,
    onUnfollow: PropTypes.func.isRequired
};

export default ExploreUserCard;
