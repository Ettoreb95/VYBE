import React from 'react';
import useCurrentUser from '../../hooks/useCurrentUser';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const RightSidebar = ({ onlineUsers = [] }) => {
    const { currentUser } = useCurrentUser();
    const { t } = useLanguage();

    if (!currentUser) {
        return (
            <div className="space-y-6">
                <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-4 border border-[var(--border-subtle)]">
                    <h3 className="font-bold text-xl text-[var(--text-primary)] mb-2">{t('rightSidebar.newsTitle')}</h3>
                    <p className="text-sm text-[var(--text-secondary)] mb-4">{t('rightSidebar.newsSubtitle')}</p>
                    <div className="space-y-3">
                        <a href="/signup" className="block w-full text-center py-2 px-4 rounded-[var(--radius-full)] bg-[var(--accent)] text-[var(--text-on-accent)] font-bold hover:bg-[var(--accent-hover)] transition shadow-[var(--shadow-sm)]">
                            {t('auth.signup')}
                        </a>
                        <a href="/login" className="block w-full text-center py-2 px-4 rounded-[var(--radius-full)] border border-[var(--border-medium)] text-[var(--accent)] font-bold hover:bg-[var(--bg-hover)] transition">
                            {t('auth.login')}
                        </a>
                    </div>
                </div>
                
                <div className="text-xs text-[var(--text-muted)] px-2">
                    <p>© 2024 VYBE Inc.</p>
                    <div className="flex space-x-2 mt-1">
                        <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">{t('privacy.title')}</span>
                        <span>·</span>
                        <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">{t('common.terms')}</span>
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Online Users List - Simplified */}
            {onlineUsers.length > 0 && (
                <div className="space-y-3">
                    {onlineUsers.map((user) => (
                        <div key={user._id} className="flex items-center space-x-3 cursor-pointer hover:bg-[var(--bg-hover)] -mx-2 px-2 py-2 rounded-[var(--radius-md)] transition-colors group">
                            <div className="relative">
                                <div className="h-10 w-10 rounded-[var(--radius-full)] bg-[var(--bg-base)] overflow-hidden border border-[var(--border-subtle)]">
                                    {user.profilePicture ? (
                                        <img src={user.profilePicture} alt={user.username} className="h-full w-full object-cover" />
                                    ) : (
                                        <div className="h-full w-full flex items-center justify-center text-[var(--text-muted)] font-bold bg-[var(--bg-base)]">
                                            {user.username?.[0]?.toUpperCase()}
                                        </div>
                                    )}
                                </div>
                                <span className="absolute bottom-0 right-0 block h-3 w-3 rounded-full bg-[var(--success)] ring-2 ring-[var(--bg-surface)]"></span>
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-[var(--text-primary)] truncate group-hover:text-[var(--accent)] transition-colors">
                                    {user.username}
                                </p>
                                <p className="text-xs text-[var(--text-secondary)] truncate">
                                    {user.bio || t('common.available')}
                                </p>
                            </div>
                        </div>
                    ))}
                </div>
            )}
            
            <div className="text-xs text-[var(--text-muted)] px-2">
                <p>© 2024 VYBE Inc.</p>
                <div className="flex space-x-2 mt-1">
                    <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">{t('privacy.title')}</span>
                    <span>·</span>
                    <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">{t('common.terms')}</span>
                    <span>·</span>
                    <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">{t('common.cookies')}</span>
                </div>
            </div>
        </div>
    );
};

export default RightSidebar;

RightSidebar.propTypes = {
  onlineUsers: PropTypes.any,
};
