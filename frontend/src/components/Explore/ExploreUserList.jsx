import React from 'react';
import PropTypes from 'prop-types';
import { Users, Loader } from 'lucide-react';
import ExploreUserCard from './ExploreUserCard';
import { useLanguage } from '../../contexts/LanguageContext';

const ExploreUserList = ({ 
    users = [], 
    isLoading, 
    hasMore, 
    isLoadMoreLoading, 
    onLoadMore, 
    onFollow, 
    onUnfollow, 
    followingIds = [] 
}) => {
    const { t } = useLanguage();

    // Skeleton Loader
    if (isLoading && users.length === 0) {
        return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {[...Array(4)].map((_, i) => (
                    <div 
                        key={i} 
                        className="h-32 animate-pulse rounded-xl bg-[var(--bg-surface)] border border-[var(--border-subtle)]"
                    />
                ))}
            </div>
        );
    }

    // Empty State
    if (!isLoading && users.length === 0) {
        return (
            <div className="flex flex-col items-center justify-center text-center py-12 px-4">
                <div className="w-16 h-16 text-[var(--text-secondary)] mb-4 opacity-50 flex items-center justify-center bg-[var(--bg-surface)] rounded-full border border-[var(--border-subtle)]">
                    <Users size={32} strokeWidth={1.5} />
                </div>
                <p className="text-[16px] text-[var(--text-secondary)] font-medium">
                    {t('explore.empty.noUsers')}
                </p>
            </div>
        );
    }

    return (
        <div className="flex flex-col gap-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {users.map((user) => (
                    <ExploreUserCard
                        key={user._id}
                        user={user}
                        isFollowing={followingIds.includes(user._id)}
                        onFollow={onFollow}
                        onUnfollow={onUnfollow}
                    />
                ))}
            </div>

            {hasMore && (
                <div className="flex justify-center pt-4 pb-8">
                    <button
                        onClick={onLoadMore}
                        disabled={isLoadMoreLoading}
                        className={`
                            flex items-center gap-2 px-6 py-2.5 rounded-full text-sm font-medium transition-all duration-200
                            ${isLoadMoreLoading 
                                ? 'bg-[var(--bg-surface)] text-[var(--text-secondary)] cursor-not-allowed border border-[var(--border-subtle)]' 
                                : 'bg-[var(--accent)] text-white hover:bg-[var(--accent)]/90 shadow-sm hover:shadow'
                            }
                        `}
                    >
                        {isLoadMoreLoading ? (
                            <>
                                <Loader size={16} className="animate-spin" />
                                <span>{t('common.loading')}</span>
                            </>
                        ) : (
                            <span>{t('explore.action.loadMore')}</span>
                        )}
                    </button>
                </div>
            )}
        </div>
    );
};

ExploreUserList.propTypes = {
    users: PropTypes.arrayOf(PropTypes.shape({
        _id: PropTypes.string.isRequired,
        username: PropTypes.string.isRequired,
        name: PropTypes.string,
        profileImage: PropTypes.string,
        bio: PropTypes.string,
        profession: PropTypes.string,
        followersCount: PropTypes.number
    })),
    isLoading: PropTypes.bool,
    hasMore: PropTypes.bool,
    isLoadMoreLoading: PropTypes.bool,
    onLoadMore: PropTypes.func,
    onFollow: PropTypes.func.isRequired,
    onUnfollow: PropTypes.func.isRequired,
    followingIds: PropTypes.arrayOf(PropTypes.string)
};

export default ExploreUserList;
