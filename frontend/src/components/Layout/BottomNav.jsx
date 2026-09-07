import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Compass, MessageCircle, User, Menu, Bookmark, Hash } from 'lucide-react';
import { useSelector } from 'react-redux';
import useCurrentUser from '../../hooks/useCurrentUser';
import { useLanguage } from '../../contexts/LanguageContext';

const BottomNav = () => {
  const { currentUser } = useCurrentUser();
  const { t } = useLanguage();
  const location = useLocation();
  const unreadTotalFromStore = useSelector((s) => s.messages?.unreadTotal || 0);
  const isDemoMode = import.meta.env.VITE_DEMO === '1';
  const demoUnreadRaw =
    import.meta.env.DEV || isDemoMode
      ? new URLSearchParams(location.search).get('demoUnread')
      : null;
  const demoUnread = demoUnreadRaw != null ? Number(demoUnreadRaw) : null;
  const unreadTotal = Number.isFinite(demoUnread)
    ? Math.max(0, Math.min(999, Math.trunc(demoUnread)))
    : isDemoMode
      ? 7
      : unreadTotalFromStore;
  const hasUnreadMessages = unreadTotal > 0;

  const isActive = (path) => location.pathname === path;

  if (!currentUser) return null;

  const navItems = [
    { label: t('navbar.home'), path: '/', icon: Home },
    { label: t('navbar.explore'), path: '/explore', icon: Compass },
    { label: t('navbar.messages'), path: '/messages', icon: MessageCircle },
    { label: t('navbar.favorites'), path: '/favorites', icon: Bookmark },
    { label: t('navbar.topics'), path: '/topics', icon: Hash },
    { label: t('navbar.profile'), path: `/profile/${currentUser.username}`, icon: User },
    // Menu item could open a drawer or navigate to a menu page. For now let's link to settings or just show the icon.
    // In a real app, this might open a sheet. I'll link to Settings for now.
    { label: t('navbar.menu'), path: '/settings', icon: Menu },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 px-3 pt-2 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] backdrop-blur-md pb-safe md:hidden sm:px-4">
      <ul className="mx-auto flex w-full max-w-[720px] items-stretch justify-between gap-1.5">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.path);
          const isMessages = item.path === '/messages';
          return (
            <li key={item.label} className="flex min-w-0 flex-1">
              <Link
                to={item.path}
                className={`flex w-full min-w-0 flex-col items-center justify-center gap-1 rounded-xl px-1 py-2.5 text-center transition-all duration-200 ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--text-on-accent)] shadow-sm'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-hover)] hover:text-[var(--text-primary)]'
                }`}
                aria-label={
                  isMessages && hasUnreadMessages ? `${item.label} (${unreadTotal})` : item.label
                }
              >
                {isMessages ? (
                  <span className="relative">
                    <Icon
                      size={20}
                      strokeWidth={active ? 2.5 : 2}
                      fill={hasUnreadMessages ? 'currentColor' : 'none'}
                      className={`transition-transform duration-200 ${active ? 'scale-105' : ''}`}
                    />
                    <span
                      aria-hidden={!hasUnreadMessages}
                      className={`absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[9px] font-bold text-white transition-transform transition-opacity duration-200 ease-out origin-center pointer-events-none ${
                        hasUnreadMessages ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                      }`}
                    >
                      {unreadTotal > 99 ? '99+' : unreadTotal}
                    </span>
                  </span>
                ) : (
                  <Icon
                    size={20}
                    strokeWidth={active ? 2.5 : 2}
                    className={`transition-transform duration-200 ${active ? 'scale-105' : ''}`}
                  />
                )}
                <span className="max-w-full truncate text-[10px] font-medium leading-none tracking-tight max-[380px]:hidden">
                  {item.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};

export default BottomNav;
