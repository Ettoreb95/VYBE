import React from 'react';
import useCurrentUser from '../../hooks/useCurrentUser';
import { useLanguage } from '../../contexts/LanguageContext';
import PropTypes from 'prop-types';

const RightSidebar = ({ onlineUsers = [] }) => {
  const { currentUser } = useCurrentUser();
  const { t } = useLanguage();
  const currentYear = new Date().getFullYear();

  if (!currentUser) {
    return (
      <div className="space-y-6">
        <div className="bg-[var(--bg-surface)] rounded-[var(--radius-lg)] shadow-[var(--shadow-card)] p-4 border border-[var(--border-subtle)]">
          <h3 className="font-bold text-xl text-[var(--text-primary)] mb-2">
            {t('rightSidebar.newsTitle')}
          </h3>
          <p className="text-sm text-[var(--text-secondary)] mb-4">
            {t('rightSidebar.newsSubtitle')}
          </p>
        </div>

        <div className="text-xs text-[var(--text-muted)] px-2">
          <p>{t('footer.copyright', { year: currentYear })}</p>
          <div className="flex space-x-2 mt-1">
            <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">
              {t('privacy.title')}
            </span>
            <span>·</span>
            <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">
              {t('common.terms')}
            </span>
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
            <div
              key={user._id}
              className="group -mx-2 flex cursor-pointer items-start gap-3 rounded-[var(--radius-md)] px-2 py-2 transition-colors hover:bg-[var(--bg-hover)]"
            >
              <div className="relative">
                <div className="h-10 w-10 rounded-[var(--radius-full)] bg-[var(--bg-base)] overflow-hidden border border-[var(--border-subtle)]">
                  {user.profilePicture ? (
                    <img
                      src={user.profilePicture}
                      alt={user.username}
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="h-full w-full flex items-center justify-center text-[var(--text-muted)] font-bold bg-[var(--bg-base)]">
                      {user.username?.[0]?.toUpperCase()}
                    </div>
                  )}
                </div>
                <span className="absolute bottom-0 right-0 block h-3 w-3 rounded-full bg-[var(--success)] ring-2 ring-[var(--bg-surface)]"></span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="line-clamp-2 text-sm font-semibold leading-tight text-[var(--text-primary)] transition-colors group-hover:text-[var(--accent)]">
                  {user.username}
                </p>
                <p className="line-clamp-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {user.bio || t('common.available')}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="text-xs text-[var(--text-muted)] px-2">
        <p>{t('footer.copyright', { year: currentYear })}</p>
        <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
          <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">
            {t('privacy.title')}
          </span>
          <span>·</span>
          <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">
            {t('common.terms')}
          </span>
          <span>·</span>
          <span className="hover:underline cursor-pointer hover:text-[var(--text-secondary)]">
            {t('common.cookies')}
          </span>
        </div>
      </div>
    </div>
  );
};

export default RightSidebar;

RightSidebar.propTypes = {
  onlineUsers: PropTypes.any,
};
