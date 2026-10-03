import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Compass, MessageCircle, User, Menu, Bookmark, Hash } from 'lucide-react';
import { useSelector } from 'react-redux';
import useCurrentUser from '../../hooks/useCurrentUser';
import { useLanguage } from '../../contexts/LanguageContext';

const BottomNav = () => {
  const { currentUser } = useCurrentUser();
  const { t } = useLanguage();
  const location = useLocation();
  const [isMobileViewport, setIsMobileViewport] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth < 768;
  });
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
  const favoritesTotalFromStore = useSelector((s) => {
    const topicCount = Array.isArray(s.favorites?.topics) ? s.favorites.topics.length : 0;
    const bookmarkCount = Array.isArray(s.bookmarks?.items) ? s.bookmarks.items.length : 0;
    return topicCount + bookmarkCount;
  });
  const hasUnreadMessages = unreadTotal > 0;
  const hasFavorites = favoritesTotalFromStore > 0;

  const isActive = (matcher) => matcher(location.pathname);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return undefined;

    const mediaQuery = window.matchMedia('(max-width: 767px)');
    const syncViewport = (event) => {
      setIsMobileViewport(event.matches);
    };

    setIsMobileViewport(mediaQuery.matches);

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', syncViewport);
      return () => mediaQuery.removeEventListener('change', syncViewport);
    }

    mediaQuery.addListener(syncViewport);
    return () => mediaQuery.removeListener(syncViewport);
  }, []);

  if (!currentUser || !isMobileViewport) return null;

  const navItems = [
    {
      label: t('navbar.home'),
      path: '/',
      icon: Home,
      match: (path) => path === '/' || path.startsWith('/feed'),
    },
    {
      label: t('navbar.explore'),
      path: '/explore',
      icon: Compass,
      match: (path) => path.startsWith('/explore'),
    },
    {
      label: t('navbar.messages'),
      path: '/messages',
      icon: MessageCircle,
      match: (path) => path.startsWith('/messages'),
    },
    {
      label: t('navbar.favorites'),
      path: '/favorites',
      icon: Bookmark,
      match: (path) => path.startsWith('/favorites'),
    },
    {
      label: t('navbar.topics'),
      path: '/topics',
      icon: Hash,
      match: (path) => path.startsWith('/topics'),
    },
    {
      label: t('navbar.profile'),
      path: `/profile/${currentUser.username}`,
      icon: User,
      match: (path) => path.startsWith('/profile'),
    },
    {
      label: t('navbar.menu'),
      path: '/settings',
      icon: Menu,
      match: (path) => path.startsWith('/settings'),
    },
  ];

  return (
    <nav
      className="fixed left-1/2 z-40 w-[calc(100%-1rem)] max-w-[760px] -translate-x-1/2 sm:w-[calc(100%-1.5rem)]"
      style={{
        bottom: 'max(0.25rem, env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="glass-shell pb-safe px-2 py-1.5">
        <ul className="mx-auto flex w-full items-stretch justify-between gap-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.match);
            const isMessages = item.path === '/messages';
            const isFavorites = item.path === '/favorites';
            return (
              <li key={item.label} className="flex min-w-0 flex-1">
                <Link
                  to={item.path}
                  className={`group flex w-full min-w-0 flex-col items-center justify-center gap-1 rounded-[calc(var(--card-radius)-6px)] border px-1 py-2.5 text-center transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent-soft)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-base)] ${
                    active
                      ? 'border-[var(--glass-border)] bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:border-[var(--glass-border)] hover:bg-[var(--bg-elevated)]/75 hover:text-[var(--text-primary)]'
                  }`}
                  aria-label={
                    isMessages && hasUnreadMessages ? `${item.label} (${unreadTotal})` : item.label
                  }
                >
                  {isMessages ? (
                    <span
                      className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-200 ${
                        active
                          ? 'border-[var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] group-hover:border-[var(--glass-border)]'
                      }`}
                    >
                      <Icon
                        size={18}
                        strokeWidth={active ? 2.35 : 2.1}
                        fill={hasUnreadMessages ? 'currentColor' : 'none'}
                        className={`transition-transform duration-200 ${active ? 'scale-105' : ''}`}
                      />
                      <span
                        aria-hidden={!hasUnreadMessages}
                        className={`absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[var(--accent)] px-1 text-[9px] font-bold text-[var(--text-on-accent)] transition-transform transition-opacity duration-200 ease-out origin-center pointer-events-none ${
                          hasUnreadMessages ? 'scale-100 opacity-100' : 'scale-0 opacity-0'
                        }`}
                      >
                        {unreadTotal > 99 ? '99+' : unreadTotal}
                      </span>
                    </span>
                  ) : (
                    <span
                      className={`relative flex h-10 w-10 items-center justify-center rounded-full border transition-all duration-200 ${
                        active
                          ? 'border-[var(--accent-soft)] bg-[var(--accent-soft)] text-[var(--accent)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] group-hover:border-[var(--glass-border)]'
                      }`}
                    >
                      <Icon
                        size={18}
                        strokeWidth={active ? 2.35 : 2.1}
                        fill={isFavorites && hasFavorites ? 'currentColor' : 'none'}
                        className={`transition-transform duration-200 ${active ? 'scale-105' : ''}`}
                      />
                    </span>
                  )}
                  <span className="max-w-full truncate text-[10px] font-medium leading-none tracking-tight max-[430px]:hidden">
                    {item.label}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
};

export default BottomNav;
